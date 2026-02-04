from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlmodel import Session, select
from database import get_session
from models import ContractTemplate, User, Contract, Laborer, Customer
from auth import get_current_user
import os
import shutil
from datetime import datetime
from docxtpl import DocxTemplate

router = APIRouter(prefix="/templates", tags=["templates"])


# Get absolute path to backend directory
BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UPLOAD_DIR = os.path.join(BACKEND_DIR, "static", "templates")
CONTRACTS_DIR = os.path.join(BACKEND_DIR, "static", "contracts")

os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(CONTRACTS_DIR, exist_ok=True)


@router.get("/")
def get_templates(session: Session = Depends(get_session)):
    return session.exec(select(ContractTemplate)).all()

@router.post("/upload")
async def upload_template(
    file: UploadFile = File(...),
    name: str = Form(...),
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
    file: UploadFile = File(None),
    session: Session = Depends(get_session)
):
    template = session.get(ContractTemplate, template_id)
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
        
    if name:
        template.name = name
        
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
    contract = session.get(Contract, contract_id)
    
    if not template or not contract:
        raise HTTPException(status_code=404, detail="Not found")
        
    # Use contract_date if available for date placeholders, otherwise fallback to today
    doc_date = contract.contract_date or datetime.now()
    
    # Prepare Context with flattened structure for easier access in Docx
    context = {
        "contract": contract,
        "laborer": contract.laborer,
        "customer": contract.customer,
        "today": doc_date.strftime("%d/%m/%Y"),
        "day": doc_date.strftime("%d"),
        "month": doc_date.strftime("%m"),
        "year": doc_date.strftime("%Y"),
        "contract_date": doc_date.strftime("%d/%m/%Y"),
        
        # Flattened Helper Variables (Commonly used)
        "contract_code": contract.code,
        "contract_name": contract.name,
        "contract_value": "{:,.0f}".format(contract.value).replace(",", "."),
        "contract_start": contract.start_date.strftime("%d/%m/%Y"),
        "contract_end": contract.end_date.strftime("%d/%m/%Y") if contract.end_date else "...",
        
        "laborer_name": contract.laborer.name.upper() if contract.laborer else "...",
        "laborer_bod": contract.laborer.birth_date if contract.laborer and contract.laborer.birth_date else "...",
        "laborer_gender": contract.laborer.gender if contract.laborer else "...",
        "laborer_phone": contract.laborer.phone if contract.laborer else "...",
        "laborer_address": contract.laborer.address if contract.laborer else "...",
        "laborer_birth_date": contract.laborer.birth_date if contract.laborer and contract.laborer.birth_date else "...",
        
        "laborer_relative_phone": contract.laborer.relative_phone if contract.laborer and contract.laborer.relative_phone else "...",
        
        "laborer_id_card": contract.laborer.id_card_number if contract.laborer and contract.laborer.id_card_number else "....................", 
        "laborer_id_card_date": contract.laborer.id_card_date if contract.laborer and contract.laborer.id_card_date else "...",
        "laborer_id_card_place": contract.laborer.id_card_place if contract.laborer and contract.laborer.id_card_place else "...",
        "laborer_hometown": contract.laborer.hometown if contract.laborer and contract.laborer.hometown else "...",
        
        "customer_name": contract.customer.name.upper() if contract.customer else "...",
        "customer_phone": contract.customer.phone if contract.customer else "...",
        "customer_address": contract.customer.address if contract.customer else "...",
    }
    
    try:
        # Load Template
        template_path = os.path.join(UPLOAD_DIR, template.filename)
        tpl = DocxTemplate(template_path)
        
        # Render
        tpl.render(context)
        
        # Save
        output_filename = f"HD_{contract.code}_{int(datetime.now().timestamp())}.docx"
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
