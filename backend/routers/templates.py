from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlmodel import Session, select
from sqlalchemy.orm import selectinload
from database import get_session
from models import ContractTemplate, User, Contract, Laborer, Customer, ContractSubType, ContractDuration, ContractCategory
from auth import get_current_user
import os
import shutil
import re
from datetime import datetime
from docxtpl import DocxTemplate
from utils.dates import format_date_vn, get_date_parts

router = APIRouter(prefix="/templates", tags=["templates"])


# Get absolute path to backend directory
BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UPLOAD_DIR = os.path.join(BACKEND_DIR, "static", "templates")
CONTRACTS_DIR = os.path.join(BACKEND_DIR, "static", "contracts")

os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(CONTRACTS_DIR, exist_ok=True)

def sanitize_filename(name):
    """Simple cleanup for filenames"""
    # Replace spaces and common special chars
    s = str(name).strip().replace(' ', '_')
    # Remove non-alphanumeric except underscores and dashes
    return re.sub(r'[^\w\-]', '', s)


@router.get("/")
def get_templates(session: Session = Depends(get_session)):
    return session.exec(select(ContractTemplate)).all()

@router.post("/upload")
async def upload_template(
    file: UploadFile = File(...),
    name: str = Form(...),
    category: Optional[ContractCategory] = Form(None),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    # Ensure filename is safe
    safe_filename = f"{int(datetime.now().timestamp())}_{file.filename}"
    file_path = os.path.join(UPLOAD_DIR, safe_filename)
    
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    template = ContractTemplate(
        name=name,
        filename=safe_filename,
        category=category,
        uploaded_by=current_user.id
    )
    session.add(template)
    session.commit()
    session.refresh(template)
    return template

@router.delete("/{template_id}")
def delete_template(
    template_id: int,
    session: Session = Depends(get_session)
):
    template = session.get(ContractTemplate, template_id)
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
        
    # Remove file
    path = os.path.join(UPLOAD_DIR, template.filename)
    if os.path.exists(path):
        os.remove(path)
        
    session.delete(template)
    session.commit()
    session.delete(template)
    session.commit()
    return {"ok": True}

@router.put("/{template_id}")
async def update_template(
    template_id: int,
    name: str = Form(None),
    category: Optional[ContractCategory] = Form(None),
    file: UploadFile = File(None),
    session: Session = Depends(get_session)
):
    template = session.get(ContractTemplate, template_id)
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
        
    if name:
        template.name = name
    
    if category:
        template.category = category
        
    if file:
        # 1. Remove old file
        old_path = os.path.join(UPLOAD_DIR, template.filename)
        if os.path.exists(old_path):
            os.remove(old_path)
            
        # 2. Save new file
        safe_filename = f"{int(datetime.now().timestamp())}_{file.filename}"
        new_path = os.path.join(UPLOAD_DIR, safe_filename)
        
        with open(new_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
            
        template.filename = safe_filename
        
    session.add(template)
    session.commit()
    session.refresh(template)
    return template

@router.post("/{template_id}/generate/{contract_id}")
def generate_contract(
    template_id: int,
    contract_id: int,
    session: Session = Depends(get_session)
):
    template = session.get(ContractTemplate, template_id)
    contract = session.exec(
        select(Contract)
        .options(
            selectinload(Contract.customer).selectinload(Customer.manager),
            selectinload(Contract.laborer).selectinload(Laborer.manager)
        )
        .where(Contract.id == contract_id)
    ).first()
    
    if not template or not contract:
        raise HTTPException(status_code=404, detail="Not found")
        
    # Use contract_date if available for date placeholders, otherwise fallback to today
    doc_date = contract.contract_date or datetime.now()
    
    # Calculate duration in days
    from routers.contracts import get_duration_days, get_max_replacements
    duration_days = 0
    if contract.duration:
        duration_days = get_duration_days(contract.duration)

    # Calculate replacement sequence and remaining slots
    # Standardize max_replacements with fallback for older contracts
    effective_max_reps = contract.max_replacements or 0
    if effective_max_reps == 0 and contract.duration and contract.duration != ContractDuration.ONE_DAY:
        effective_max_reps = get_max_replacements(contract.duration)
        
    total_people = effective_max_reps + 1
    if contract.sub_type == ContractSubType.NEW:
        luot_doi_thu = 0
    else:
        luot_doi_thu = contract.replacement_count or 0
        
    so_nguoi_con_lai = total_people - (luot_doi_thu + 1)
    people_count = total_people

    formatted_value = "{:,.0f}".format(contract.value).replace(",", ".")

    # Extract date components safely stripping time
    ngay, thang, nam, nam_ngan = get_date_parts(doc_date)
    
    # Also provide specific signing date variables to avoid any ambiguity
    ngay_ky, thang_ky, nam_ky = "", "", ""
    if contract.contract_date:
        ngay_ky, thang_ky, nam_ky, _ = get_date_parts(contract.contract_date)
    else:
        ngay_ky, thang_ky, nam_ky = ngay, thang, nam
    
    # Original contract details (for replacement/retention)
    from routers.contracts import calculate_days_remaining
    ngay_goc, thang_goc, nam_goc, nam_gan_goc = "", "", "", ""
    thoi_han_goc = 0
    hieu_luc_con_lai = 0
    
    # Date parts for retention deadline
    ngay_han_bl, thang_han_bl, nam_han_bl = "", "", ""
    if contract.sub_type == ContractSubType.RETENTION and contract.retention_deadline:
        ngay_han_bl, thang_han_bl, nam_han_bl, _ = get_date_parts(contract.retention_deadline)
    
    if contract.parent_contract_id:
        parent = session.get(Contract, contract.parent_contract_id)
        if parent:
            ngay_goc, thang_goc, nam_goc, nam_gan_goc = get_date_parts(parent.contract_date)
            thoi_han_goc = get_duration_days(parent.duration) if parent.duration else 0
            hieu_luc_con_lai = calculate_days_remaining(parent.contract_date, parent.duration, now_date=doc_date)
    
    # Get manager info
    # Reload with relationships if needed (or assume they are preloaded from selectinload below)
    nv_phu_trach_khach_hang = ""
    sdt_nv_khach_hang = ""
    if contract.customer and contract.customer.manager:
        nv_phu_trach_khach_hang = contract.customer.manager.full_name
        sdt_nv_khach_hang = contract.customer.manager.phone
    
    nv_phu_trach_lao_dong = ""
    sdt_nv_lao_dong = ""
    if contract.laborer and contract.laborer.manager:
        nv_phu_trach_lao_dong = contract.laborer.manager.full_name
        sdt_nv_lao_dong = contract.laborer.manager.phone
        
    # Prepare Context with flattened structure for easier access in Docx
    context = {
        # Contract info
        "ma_hop_dong": contract.code,
        "so_ngay": duration_days,
        "ngay_ky_hop_dong": format_date_vn(contract.contract_date),
        
        # Date components
        "ngay": ngay,
        "thang": thang,
        "nam": nam,
        "nam_ngan": nam_ngan,
        "ngay_ky": ngay_ky,
        "thang_ky": thang_ky,
        "nam_ky": nam_ky,
        "luot_doi_thu": luot_doi_thu,
        "so_nguoi_con_lai": max(0, so_nguoi_con_lai),
        
        # Retention deadline parts
        "ngay_han_bl": ngay_han_bl,
        "thang_han_bl": thang_han_bl,
        "nam_han_bl": nam_han_bl,
        
        "so_nguoi_su_dung": people_count,
        "so_tien": formatted_value,
        "contract_value": formatted_value, # Keeping old field for compatibility
        
        "ngay_goc": ngay_goc,
        "thang_goc": thang_goc,
        "nam_goc": nam_goc,
        "nam_gan_goc": nam_gan_goc,
        "thoi_han_goc": thoi_han_goc,
        "hieu_luc_con_lai": hieu_luc_con_lai,
        
        
        # Customer info
        "ten_khach_hang": contract.customer.name if contract.customer else "",
        "sdt_khach_hang": contract.customer_phone or (contract.customer.phone if contract.customer else ""),
        "dia_chi_khach_hang": contract.customer.address if contract.customer else "",
        "nv_phu_trach_khach_hang": nv_phu_trach_khach_hang,
        "sdt_nv_khach_hang": sdt_nv_khach_hang,
        
        # Laborer info
        "ten_lao_dong": contract.laborer.name if contract.laborer else "",
        "ngay_sinh_lao_dong": format_date_vn(contract.laborer.birth_date) if contract.laborer else "",
        "so_cccd": contract.laborer.id_card_number if contract.laborer else "",
        "ngay_cap_cccd": format_date_vn(contract.laborer.id_card_date) if contract.laborer else "",
        "noi_cap_cccd": contract.laborer.id_card_place if contract.laborer else "",
        "sdt_lao_dong": contract.laborer_phone or (contract.laborer.phone if contract.laborer else ""),
        "sdt_nguoi_than": contract.laborer.relative_phone if contract.laborer else "",
        "nguyen_quan": contract.laborer.hometown if contract.laborer else "",
        "dia_chi_lao_dong": contract.laborer.address if contract.laborer else "",
        "nv_phu_trach_lao_dong": nv_phu_trach_lao_dong,
        "sdt_nv_lao_dong": sdt_nv_lao_dong,
    }
    
    try:
        # Load Template
        template_path = os.path.join(UPLOAD_DIR, template.filename)
        tpl = DocxTemplate(template_path)
        
        # Render
        tpl.render(context)
        
        # Save
        clean_customer_name = sanitize_filename(contract.customer.name) if contract.customer else "KH"
        output_filename = f"HD_{contract.code}_{clean_customer_name}_{int(datetime.now().timestamp())}.docx"
        output_path = os.path.join(CONTRACTS_DIR, output_filename)
        tpl.save(output_path)
        
        # Update Contract file_path if empty
        if not contract.file_path:
            contract.file_path = f"/static/contracts/{output_filename}"
            session.add(contract)
            session.commit()
            
        return {"url": f"/static/contracts/{output_filename}"}
        
    except Exception as e:
        print(f"Error generating contract: {e}")
        raise HTTPException(status_code=500, detail=str(e))
