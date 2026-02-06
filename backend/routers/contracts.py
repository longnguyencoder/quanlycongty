from typing import List, Optional
from datetime import datetime
import os
import shutil
import io
import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from fastapi.responses import StreamingResponse, FileResponse
from sqlmodel import Session, select, func, or_
from sqlalchemy.orm import selectinload, joinedload
from database import get_session
from models import Contract, ContractBase, ContractPublic, User, UserRole, Laborer, Customer, LaborerStatus, ContractStatus, ContractType, ContractSubType, ContractCategory, ContractDuration, AuditAction, Transaction, Invoice
from auth import get_current_user
from utils.audit import log_audit
from utils.dates import format_date_vn, get_date_parts
from docxtpl import DocxTemplate

router = APIRouter(prefix="/contracts", tags=["contracts"])

# Directory constants
BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEMPLATES_DIR = os.path.join(BACKEND_DIR, "static", "templates")
CONTRACTS_DIR = os.path.join(BACKEND_DIR, "static", "contracts")
UPLOAD_DIR = os.path.join(BACKEND_DIR, "static", "contracts")
os.makedirs(UPLOAD_DIR, exist_ok=True)

# Helper functions for contract management
def get_max_replacements(duration: ContractDuration) -> int:
    """Trả về số lần đổi tối đa theo thời hạn (Số người = Số lần đổi + 1)"""
    mapping = {
        ContractDuration.ONE_DAY: 0,           # 1 người
        ContractDuration.THIRTY_DAYS: 2,       # 3 người (người gốc + 2 lần đổi)
        ContractDuration.FORTY_FIVE_DAYS: 3,   # 4 người (người gốc + 3 lần đổi)
        ContractDuration.NINETY_DAYS: 4        # 5 người (người gốc + 4 lần đổi)
    }
    return mapping.get(duration, 0)

def get_duration_days(duration: ContractDuration) -> int:
    """Trả về số ngày của thời hạn"""
    mapping = {
        ContractDuration.ONE_DAY: 1,
        ContractDuration.THIRTY_DAYS: 30,
        ContractDuration.FORTY_FIVE_DAYS: 45,
        ContractDuration.NINETY_DAYS: 90
    }
    return mapping.get(duration, 0)

def calculate_days_remaining(contract_date: datetime, duration: ContractDuration, now_date: Optional[datetime] = None) -> int:
    """Tính số ngày còn hiệu lực so với một mốc thời gian (mặc định là hiện tại)"""
    if not contract_date or not duration:
        return 0
    if now_date is None:
        now_date = datetime.now()
        
    duration_days = get_duration_days(duration)
    elapsed = (now_date - contract_date).days
    return max(0, duration_days - elapsed)



@router.get("/available-for-replacement")
def get_available_for_replacement(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Lấy danh sách hợp đồng có thể đổi hoặc bảo lưu"""
    query = select(Contract).options(
        selectinload(Contract.customer),
        selectinload(Contract.laborer)
    ).where(
        Contract.status == ContractStatus.ACTIVE,
        Contract.duration != None,
        Contract.duration != ContractDuration.ONE_DAY
    )
    
    # Permission check
    if current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        query = query.where(Contract.created_by == current_user.id)
    
    contracts = session.exec(query).all()
    
    # Filter by days remaining and replacement count
    available = []
    for c in contracts:
        days_remaining = calculate_days_remaining(c.contract_date, c.duration)
        # Proactive fix: if max_replacements is missing or 0 but it's a 30/45/90 day contract, calculate it
        max_reps = c.max_replacements or 0
        rep_count = c.replacement_count or 0
        
        if max_reps == 0 and c.duration and c.duration != ContractDuration.ONE_DAY:
            max_reps = get_max_replacements(c.duration)
            
        replacements_remaining = max_reps - rep_count
        
        if days_remaining > 0:
            available.append({
                "id": c.id,
                "code": c.code,
                "name": c.name,
                "type": c.type,
                "category": c.category,
                "duration": c.duration,
                "contract_date": c.contract_date,
                "customer_id": c.customer_id,
                "laborer_id": c.laborer_id,
                "customer_name": c.customer.name if c.customer else None,
                "laborer_name": c.laborer.name if c.laborer else None,
                "customer_phone": c.customer_phone,
                "laborer_phone": c.laborer_phone,
                "days_remaining": days_remaining,
                "replacements_remaining": replacements_remaining,
                "max_replacements": max_reps,
                "replacement_count": rep_count,
                "can_replace": replacements_remaining > 0
            })
    
    return available

@router.post("/{parent_id}/replacement", response_model=Contract)
def create_replacement_contract(
    parent_id: int,
    contract: ContractBase,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Tạo hợp đồng đổi từ hợp đồng gốc"""
    parent = session.get(Contract, parent_id)
    if not parent:
        raise HTTPException(status_code=404, detail="Hợp đồng gốc không tồn tại")
    
    # Check for duplicate contract code
    existing_contract = session.exec(
        select(Contract).where(Contract.code == contract.code)
    ).first()
    if existing_contract:
        raise HTTPException(
            status_code=400, 
            detail=f"Mã hợp đồng '{contract.code}' đã tồn tại. Vui lòng sử dụng mã khác."
        )
    
    # Validation: Check replacement count
    if parent.replacement_count >= parent.max_replacements:
        raise HTTPException(
            status_code=400, 
            detail=f"Hợp đồng đã hết số lần đổi ({parent.max_replacements} lần)"
        )
    
    # Validation: Check days remaining
    days_remaining = calculate_days_remaining(parent.contract_date, parent.duration)
    if days_remaining <= 0:
        raise HTTPException(
            status_code=400, 
            detail="Hợp đồng đã hết thời hạn hiệu lực"
        )
    
    # Create new replacement contract
    db_contract = Contract.from_orm(contract)
    db_contract.sub_type = ContractSubType.REPLACEMENT
    db_contract.parent_contract_id = parent_id
    # Prioritize provided contract_date (manual input) over original parent date
    db_contract.contract_date = db_contract.contract_date or parent.contract_date
    db_contract.duration = parent.duration
    db_contract.category = parent.category
    db_contract.type = parent.type
    db_contract.customer_id = parent.customer_id
    db_contract.max_replacements = parent.max_replacements
    # Use provided replacement_count if available (manual override), otherwise default to parent count + 1
    if contract.replacement_count and contract.replacement_count > 0:
        if contract.replacement_count > parent.max_replacements:
            raise HTTPException(
                status_code=400, 
                detail=f"Số thứ tự lượt đổi ({contract.replacement_count}) không thể vượt quá giới hạn ({parent.max_replacements})"
            )
        db_contract.replacement_count = contract.replacement_count
    else:
        db_contract.replacement_count = parent.replacement_count + 1
        
    db_contract.created_by = current_user.id
    
    # Populate phone fields
    if db_contract.customer_id:
        customer = session.get(Customer, db_contract.customer_id)
        if customer:
            db_contract.customer_phone = customer.phone
    
    if db_contract.laborer_id:
        laborer = session.get(Laborer, db_contract.laborer_id)
        if laborer:
            db_contract.laborer_phone = laborer.phone
            # Update laborer status
            laborer.status = LaborerStatus.WORKING
            session.add(laborer)
    
    # Update parent contract
    # Update parent contract to reflect the current sequence if higher
    parent.replacement_count = max(parent.replacement_count, db_contract.replacement_count)
    # Mark parent as completed since it's being replaced
    parent.status = ContractStatus.COMPLETED
    
    # RESET OLD LABORER STATUS
    if parent.laborer_id:
        old_laborer = session.get(Laborer, parent.laborer_id)
        if old_laborer:
            old_laborer.status = LaborerStatus.AVAILABLE
            session.add(old_laborer)
    
    session.add(db_contract)
    session.add(parent)
    session.commit()
    session.refresh(db_contract)
    
    # Log audit
    log_audit(
        session=session,
        user_id=current_user.id,
        action=AuditAction.CREATE,
        entity_type="contract",
        entity_id=db_contract.id,
        changes={
            "contract_code": db_contract.code, 
            "type": "REPLACEMENT", 
            "parent_id": parent_id
        }
    )
    
    return db_contract

@router.post("/{parent_id}/retention", response_model=Contract)
def create_retention_contract(
    parent_id: int,
    contract: ContractBase,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Tạo hợp đồng bảo lưu từ hợp đồng gốc"""
    from datetime import timedelta
    
    parent = session.get(Contract, parent_id)
    if not parent:
        raise HTTPException(status_code=404, detail="Hợp đồng gốc không tồn tại")
    
    # Check for duplicate contract code
    existing_contract = session.exec(
        select(Contract).where(Contract.code == contract.code)
    ).first()
    if existing_contract:
        raise HTTPException(
            status_code=400, 
            detail=f"Mã hợp đồng '{contract.code}' đã tồn tại. Vui lòng sử dụng mã khác."
        )
    
    # Create new retention contract
    db_contract = Contract.from_orm(contract)
    db_contract.sub_type = ContractSubType.RETENTION
    db_contract.parent_contract_id = parent_id
    db_contract.contract_date = db_contract.contract_date or parent.contract_date  # Ưu tiên ngày ký mới nếu có, không thì lấy ngày gốc
    
    # Calculate retention deadline (30 days from signing date)
    db_contract.retention_deadline = db_contract.contract_date + timedelta(days=30)
    db_contract.duration = parent.duration
    db_contract.category = parent.category
    db_contract.type = parent.type
    db_contract.customer_id = parent.customer_id
    db_contract.created_by = current_user.id
    
    # Populate phone fields
    if db_contract.customer_id:
        customer = session.get(Customer, db_contract.customer_id)
        if customer:
            db_contract.customer_phone = customer.phone
    
    # RESET LABORER STATUS (Contract is paused/retained)
    if db_contract.laborer_id:
        laborer = session.get(Laborer, db_contract.laborer_id)
        if laborer:
            laborer.status = LaborerStatus.AVAILABLE
            session.add(laborer)
    
    # Mark parent as completed (it's being retained/paused)
    parent.status = ContractStatus.COMPLETED
    session.add(parent)
    
    session.add(db_contract)
    session.commit()
    session.refresh(db_contract)
    
    # Log audit
    log_audit(
        session=session,
        user_id=current_user.id,
        action=AuditAction.CREATE,
        entity_type="contract",
        entity_id=db_contract.id,
        changes={
            "contract_code": db_contract.code, 
            "type": "RETENTION", 
            "parent_id": parent_id,
            "retention_deadline": db_contract.retention_deadline.isoformat() if db_contract.retention_deadline else None
        }
    )
    
    return db_contract

@router.get("/calendar")

def get_calendar_events(
    start: datetime = Query(...),
    end: datetime = Query(...),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Get contracts as events for a date range"""
    query = select(Contract).where(Contract.status == ContractStatus.ACTIVE)
    
    # Simple overlap check: (StartA <= EndB) and (EndA >= StartB)
    contracts = session.exec(query).all()
    
    events = []
    for c in contracts:
        # Check if contract overlaps with requested range
        c_start = c.start_date
        c_end = c.end_date or datetime.max
        
        if c_start <= end and c_end >= start:
            events.append({
                "id": c.id,
                "title": f"{c.name} ({c.code})",
                "start": c.start_date.isoformat(),
                "end": c.end_date.isoformat() if c.end_date else None,
                "type": c.type,
                "status": c.status,
                "laborer_name": c.laborer.name if c.laborer else "N/A",
                "customer_name": c.customer.name if c.customer else "N/A"
            })
            
    return events

@router.get("/export")
def export_contracts(
    type: Optional[ContractType] = Query(None),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Export contracts to Excel"""
    try:
        query = select(Contract).options(
            selectinload(Contract.customer),
            selectinload(Contract.laborer),
            selectinload(Contract.creator)
        )
        
        if type:
            query = query.where(Contract.type == type)
            
        # Permission check: non-admins only see theirs
        if current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
            query = query.where(Contract.created_by == current_user.id)
            
        contracts = session.exec(query).all()
        
        data = []
        for c in contracts:
            data.append({
                "ID": c.id,
                "Mã HĐ": c.code,
                "Tên HĐ": c.name,
                "Loại": "Khách hàng" if c.type == ContractType.CUSTOMER else "Lao động",
                "Đối tác": c.customer.name if c.customer else (c.laborer.name if c.laborer else "N/A"),
                "Ngày ký": c.contract_date.strftime('%Y-%m-%d') if c.contract_date else "",
                "Bắt đầu": c.start_date.strftime('%Y-%m-%d') if c.start_date else "",
                "Kết thúc": c.end_date.strftime('%Y-%m-%d') if c.end_date else "",
                "Giá trị": c.value,
                "Trạng thái": "Đang chạy" if c.status == ContractStatus.ACTIVE else ("Hoàn thành" if c.status == ContractStatus.COMPLETED else "Đã hủy"),
                "Điều khoản": c.terms or "",
                "Người phụ trách": c.creator.full_name if c.creator else "N/A"
            })
            
        df = pd.DataFrame(data)
        
        output = io.BytesIO()
        with pd.ExcelWriter(output, engine='openpyxl') as writer:
            df.to_excel(writer, index=False, sheet_name='Hợp đồng')
            
        output.seek(0)
        
        filename = f"danh_sach_hop_dong_{datetime.now().strftime('%Y%m%d%H%M%S')}.xlsx"
        headers = {
            'Content-Disposition': f'attachment; filename="{filename}"',
            'Access-Control-Expose-Headers': 'Content-Disposition'
        }
        return StreamingResponse(output, headers=headers, media_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    except Exception as e:
        print(f"EXPORT CONTRACTS ERROR: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Lỗi khi xuất dữ liệu: {str(e)}")

@router.post("/import")
async def import_contracts(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Import contracts from Excel"""
    if current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        raise HTTPException(status_code=403, detail="Bạn không có quyền thực hiện hành động này")
        
    try:
        contents = await file.read()
        df = pd.read_excel(io.BytesIO(contents))
        
        # Required columns mapping
        # Mã HĐ, Tên HĐ, Loại (Khách hàng/Lao động), Giá trị, Bắt đầu...
        
        success_count = 0
        for _, row in df.iterrows():
            code = str(row.get('Mã HĐ', '')).split('.')[0].strip()
            if not code or code == 'nan':
                continue
                
            # Find existing
            existing = session.exec(select(Contract).where(Contract.code == code)).first()
            
            # Basic data from row
            start_date_val = row.get('Bắt đầu')
            if pd.isna(start_date_val):
                start_date = datetime.now()
            else:
                start_date = pd.to_datetime(start_date_val).to_pydatetime()
                
            end_date_val = row.get('Kết thúc')
            end_date = None if pd.isna(end_date_val) else pd.to_datetime(end_date_val).to_pydatetime()
            
            contract_date_val = row.get('Ngày ký')
            contract_date = None if pd.isna(contract_date_val) else pd.to_datetime(contract_date_val).to_pydatetime()
            
            if existing:
                # Update
                existing.name = str(row.get('Tên HĐ', existing.name))
                existing.value = float(row.get('Giá trị', existing.value))
                existing.start_date = start_date
                existing.end_date = end_date
                existing.contract_date = contract_date
                existing.terms = str(row.get('Điều khoản', existing.terms))
                
                status_str = str(row.get('Trạng thái', '')).lower()
                if status_str:
                    if 'chạy' in status_str or 'hoạt' in status_str:
                        existing.status = ContractStatus.ACTIVE
                    elif 'hoàn' in status_str:
                        existing.status = ContractStatus.COMPLETED
                    elif 'hủy' in status_str:
                        existing.status = ContractStatus.CANCELLED
                        
                session.add(existing)
            else:
                # Create
                # Note: This is simpler than full contract creation as it doesn't handle customer/laborer ID resolution easily via Excel names
                # For a full implementation, we'd need to lookup customer/laborer by name or ID
                # We'll skip complex resolution for now or assume IDs are provided in a hidden column or separate column
                
                type_str = str(row.get('Loại', 'Khách hàng'))
                c_type = ContractType.CUSTOMER if "Khách" in type_str else ContractType.LABORER
                
                status_str = str(row.get('Trạng thái', 'Đang chạy')).lower()
                c_status = ContractStatus.ACTIVE
                if 'hoàn' in status_str:
                    c_status = ContractStatus.COMPLETED
                elif 'hủy' in status_str:
                    c_status = ContractStatus.CANCELLED
                
                new_contract = Contract(
                    code=code,
                    name=str(row.get('Tên HĐ', 'Hợp đồng mới')),
                    type=c_type,
                    status=c_status,
                    value=float(row.get('Giá trị', 0)),
                    start_date=start_date,
                    end_date=end_date,
                    contract_date=contract_date,
                    terms=str(row.get('Điều khoản', '')),
                    created_by=current_user.id
                )
                session.add(new_contract)
            
            success_count += 1
            
        session.commit()
        return {"message": f"Đã nhập thành công {success_count} hợp đồng"}
    except Exception as e:
        print(f"IMPORT CONTRACTS ERROR: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Lỗi khi nhập dữ liệu: {str(e)}")


@router.get("/")
def read_contracts(
    offset: int = 0,
    limit: int = 100,
    search: Optional[str] = Query(None),
    type: Optional[ContractType] = Query(None),
    customer_id: Optional[int] = Query(None),
    laborer_id: Optional[int] = Query(None),
    created_by: Optional[int] = Query(None),
    sub_type: Optional[ContractSubType] = Query(None),
    duration: Optional[ContractDuration] = Query(None),
    category: Optional[ContractCategory] = Query(None),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    query = select(Contract).options(
        selectinload(Contract.laborer),
        selectinload(Contract.customer),
        selectinload(Contract.creator),
        selectinload(Contract.transactions)
    )
    
    if type:
        query = query.where(Contract.type == type)
    
    if customer_id:
        query = query.where(Contract.customer_id == customer_id)
    
    if laborer_id:
        query = query.where(Contract.laborer_id == laborer_id)
    
    if sub_type:
        query = query.where(Contract.sub_type == sub_type)
        
    if duration:
        query = query.where(Contract.duration == duration)
        
    if category:
        query = query.where(Contract.category == category)
    
    # Admin-only filter by creator
    if created_by and (current_user.role == UserRole.SUPER_ADMIN or current_user.role == UserRole.ADMIN):
        query = query.where(Contract.created_by == created_by)
    
    if current_user.role == UserRole.SUPER_ADMIN or current_user.role == UserRole.ADMIN:
        pass
    else:
        # If searching for a specific laborer or customer, allow seeing their contracts
        # Otherwise, restrict to contracts created by the user
        if not (laborer_id or customer_id):
            query = query.where(Contract.created_by == current_user.id)
            
    # Search implementation
    if search:
        query = query.where(or_(
            Contract.name.ilike(f"%{search}%"),
            Contract.code.ilike(f"%{search}%")
        ))
        
    # Count total
    total = session.exec(select(func.count()).select_from(query.subquery())).one()
        
    contracts = session.exec(query.offset(offset).limit(limit)).all()
    
    # Calculate totals for each contract using preloaded transactions
    results = []
    for contract in contracts:
        # Use preloaded transactions instead of separate query
        total_paid = sum(t.amount for t in contract.transactions)
        
        # Create public version
        public_contract = ContractPublic.from_orm(contract)
        public_contract.total_paid = total_paid
        public_contract.remaining_balance = max(0, contract.value - total_paid)
        
        # Populate names
        if contract.laborer:
            public_contract.laborer_name = contract.laborer.name
        if contract.customer:
            public_contract.customer_name = contract.customer.name
        if contract.creator:
            public_contract.creator_name = contract.creator.full_name
        
        # Calculate days remaining and replacements remaining
        if contract.duration and contract.contract_date:
            public_contract.days_remaining = calculate_days_remaining(contract.contract_date, contract.duration)
        
        # Proactive fix: if max_replacements is missing or 0 but it's a 30/45/90 day contract, calculate it
        max_reps = contract.max_replacements or 0
        rep_count = contract.replacement_count or 0
        if max_reps == 0 and contract.duration and contract.duration != ContractDuration.ONE_DAY:
            max_reps = get_max_replacements(contract.duration)
            
        public_contract.max_replacements = max_reps
        public_contract.replacement_count = rep_count
        
        if max_reps > 0:
            public_contract.replacements_remaining = max_reps - rep_count
        
        results.append(public_contract)
        
    return {
        "items": results,
        "total": total,
        "offset": offset,
        "limit": limit
    }

@router.get("/{contract_id}", response_model=ContractPublic)
def read_contract(
    contract_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    query = select(Contract).options(
        selectinload(Contract.laborer),
        selectinload(Contract.customer),
        selectinload(Contract.creator),
        selectinload(Contract.transactions)
    ).where(Contract.id == contract_id)
    
    contract = session.exec(query).first()
    if not contract:
        raise HTTPException(status_code=404, detail="Contract not found")
        
    # Permission check: Admin or Creator
    if current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN] and contract.created_by != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to see this contract")
        
    # Calculate totals
    total_paid = sum(t.amount for t in contract.transactions)
    
    # Create public version
    public_contract = ContractPublic.from_orm(contract)
    public_contract.total_paid = total_paid
    public_contract.remaining_balance = max(0, contract.value - total_paid)
    
    # Populate names
    if contract.laborer:
        public_contract.laborer_name = contract.laborer.name
    if contract.customer:
        public_contract.customer_name = contract.customer.name
    if contract.creator:
        public_contract.creator_name = contract.creator.full_name
    
    # Calculate days remaining and replacements remaining
    if contract.duration and contract.contract_date:
        public_contract.days_remaining = calculate_days_remaining(contract.contract_date, contract.duration)
    
    # Proactive fix: if max_replacements is missing or 0 but it's a 30/45/90 day contract, calculate it
    max_reps = contract.max_replacements or 0
    rep_count = contract.replacement_count or 0
    if max_reps == 0 and contract.duration and contract.duration != ContractDuration.ONE_DAY:
        max_reps = get_max_replacements(contract.duration)
        
    public_contract.max_replacements = max_reps
    public_contract.replacement_count = rep_count
    
    if max_reps > 0:
        public_contract.replacements_remaining = max_reps - rep_count
        
    return public_contract

@router.post("/", response_model=Contract)
def create_contract(
    contract: ContractBase,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    # Check for duplicate contract code
    existing_contract = session.exec(
        select(Contract).where(Contract.code == contract.code)
    ).first()
    if existing_contract:
        raise HTTPException(
            status_code=400, 
            detail=f"Mã hợp đồng '{contract.code}' đã tồn tại. Vui lòng sử dụng mã khác."
        )
    
    # Validation based on Type
    if contract.value < 0:
        raise HTTPException(status_code=400, detail="Contract value cannot be negative")

    if contract.type == ContractType.LABORER:
        if not contract.laborer_id:
             raise HTTPException(status_code=400, detail="Laborer Contract requires a Laborer ID")
        laborer = session.get(Laborer, contract.laborer_id)
        if not laborer:
            raise HTTPException(status_code=404, detail="Laborer not found")
            
        # Permission check removed to allow any user to create contract with any laborer
        # if current_user.role == UserRole.USER and laborer.manager_id != current_user.id:
        #      raise HTTPException(status_code=403, detail="Not authorized to use this laborer")
             
        # Update Laborer status
        laborer.status = LaborerStatus.WORKING
        session.add(laborer)
        
    elif contract.type == ContractType.CUSTOMER:
        if not contract.customer_id:
             raise HTTPException(status_code=400, detail="Customer Contract requires a Customer ID")
        customer = session.get(Customer, contract.customer_id)
        if not customer:
            raise HTTPException(status_code=404, detail="Customer not found")
            
        # Permission check (optional strictness)
        if current_user.role == UserRole.USER and customer.user_id and customer.user_id != current_user.id:
             pass # Allow sharing or implement strict check if needed
             
        # Update Customer history
        doc_date = contract.contract_date or datetime.now()
        history_entry = f"[{doc_date.strftime('%Y-%m-%d')}] Signed Customer Contract: {contract.name} ({contract.code}); "
        customer.history = (customer.history or "") + history_entry
        session.add(customer)
        
        # Check if optional Laborer is assigned
        if contract.laborer_id:
            laborer = session.get(Laborer, contract.laborer_id)
            if not laborer:
                raise HTTPException(status_code=404, detail="Assigned Laborer not found")
            # Allow assigning laborer even if already working (can handle multiple customer contracts)
            laborer.status = LaborerStatus.WORKING
            session.add(laborer)

    # Create database contract instance
    db_contract = Contract.from_orm(contract)
    db_contract.created_by = current_user.id
    
    # Set contract_date to today if not provided
    if not db_contract.contract_date:
        db_contract.contract_date = datetime.now()
    
    # Handle new contract management fields
    if db_contract.sub_type == ContractSubType.NEW and db_contract.duration:
        # Set max_replacements based on duration
        db_contract.max_replacements = get_max_replacements(db_contract.duration)
    
    # Populate denormalized phone fields for quick access
    if db_contract.customer_id:
        customer = session.get(Customer, db_contract.customer_id)
        if customer:
            db_contract.customer_phone = customer.phone
    
    if db_contract.laborer_id:
        laborer = session.get(Laborer, db_contract.laborer_id)
        if laborer:
            db_contract.laborer_phone = laborer.phone
    
    session.add(db_contract)
    session.commit()
    session.refresh(db_contract)
    
    # Log audit
    log_audit(
        session=session,
        user_id=current_user.id,
        action=AuditAction.CREATE,
        entity_type="contract",
        entity_id=db_contract.id,
        changes={"contract_code": db_contract.code, "type": db_contract.type, "sub_type": db_contract.sub_type}
    )
    
    return db_contract

@router.post("/{contract_id}/upload")
async def upload_contract_file(
    contract_id: int,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    contract = session.get(Contract, contract_id)
    if not contract:
        raise HTTPException(status_code=404, detail="Contract not found")
        
    # Generate safe filename
    # e.g. 123_filename.pdf
    safe_filename = f"{contract.id}_{int(datetime.now().timestamp())}_{file.filename}"
    file_path = os.path.join(UPLOAD_DIR, safe_filename)
    
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    # Update DB
    # Store relative path for frontend access: "/static/contracts/..."
    # The mount is at /static
    item_url = f"/static/contracts/{safe_filename}"
    # Better to store relative path or full URL. Let's store relative to be safe?
    # Actually frontend usually needs full URL or needs to know base.
    # Let's store full URL for simplicity in this proto.
    
    contract.file_path = item_url
    session.add(contract)
    session.commit()
    session.refresh(contract)
    
    return contract

@router.get("/{contract_id}/export-data")
def get_contract_export_data(
    contract_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Lấy dữ liệu hợp đồng để xuất ra Word template"""
    contract = session.exec(
        select(Contract)
        .options(
            selectinload(Contract.customer).selectinload(Customer.manager),  # Load customer's manager
            selectinload(Contract.laborer).selectinload(Laborer.manager)  # Load laborer's manager
        )
        .where(Contract.id == contract_id)
    ).first()
    
    if not contract:
        raise HTTPException(status_code=404, detail="Hợp đồng không tồn tại")
    
    # Permission check
    if current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        if contract.created_by != current_user.id:
            raise HTTPException(status_code=403, detail="Bạn không có quyền xem hợp đồng này")
    
    # Calculate duration in days
    duration_days = 0
    if contract.duration:
        duration_days = get_duration_days(contract.duration)
    
    # Calculate replacement count (Số người = Số lần đổi + 1)
    # Aggressively recalculate based on duration for NEW contracts to override any old DB data
    if contract.sub_type == ContractSubType.NEW and contract.duration:
        people_count = get_max_replacements(contract.duration) + 1
    else:
        people_count = (contract.max_replacements or 0) + 1
    
    # Currency formatting: 3.000.000
    formatted_value = "{:,.0f}".format(contract.value).replace(",", ".")
    
    print(f"DEBUG EXPORT: code={contract.code}, duration={contract.duration}, people={people_count}, value={formatted_value}")
    
    # Extract date components safely stripping time
    ngay, thang, nam, nam_ngan = get_date_parts(contract.contract_date)
    
    # Get manager info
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
    
    # Prepare export data
    export_data = {
        # Contract info
        "ma_hop_dong": contract.code,
        "so_ngay": duration_days,  # 30, 45, 90
        "ngay_ky_hop_dong": format_date_vn(contract.contract_date),
        
        # Date components (riêng lẻ)
        "ngay": ngay,
        "thang": thang,
        "nam": nam,
        "nam_ngan": nam_ngan,  # VD: 26 (từ 2026)
        
        "so_nguoi_su_dung": people_count,
        "so_tien": formatted_value,
        
        # Customer info
        "ten_khach_hang": contract.customer.name if contract.customer else "",
        "sdt_khach_hang": contract.customer_phone or (contract.customer.phone if contract.customer else ""),
        "dia_chi_khach_hang": contract.customer.address if contract.customer else "",
        
        # Customer manager info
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
        
        # Laborer manager info
        "nv_phu_trach_lao_dong": nv_phu_trach_lao_dong,
        "sdt_nv_lao_dong": sdt_nv_lao_dong,
    }
    
    return export_data

@router.get("/{contract_id}/generate-word")
def generate_word_contract(
    contract_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Tạo file Word hợp đồng với dữ liệu đã điền sẵn"""
    # Get contract data
    contract = session.exec(
        select(Contract)
        .options(
            selectinload(Contract.customer).selectinload(Customer.manager),
            selectinload(Contract.laborer).selectinload(Laborer.manager)
        )
        .where(Contract.id == contract_id)
    ).first()
    
    if not contract:
        raise HTTPException(status_code=404, detail="Hợp đồng không tồn tại")
    
    # Permission check
    if current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        if contract.created_by != current_user.id:
            raise HTTPException(status_code=403, detail="Bạn không có quyền xem hợp đồng này")
    
    # Calculate duration in days
    duration_days = 0
    if contract.duration:
        duration_days = get_duration_days(contract.duration)
    
    # Get current date parts for "ngày ... tháng ... năm ..." at the top
    # Use contract_date if provided, otherwise today
    current_date = contract.contract_date or datetime.now()
    # Explicitly ensure we are using the user-selected date if it exists
    ngay, thang, nam, nam_ngan = get_date_parts(current_date)
    
    # Also provide specific signing date variables to avoid any ambiguity in templates
    ngay_ky, thang_ky, nam_ky = "", "", ""
    if contract.contract_date:
        ngay_ky, thang_ky, nam_ky, _ = get_date_parts(contract.contract_date)
    else:
        ngay_ky, thang_ky, nam_ky = ngay, thang, nam
    
    # Original contract details (for replacement/retention)
    ngay_goc, thang_goc, nam_goc, nam_gan_goc = "", "", "", ""
    thoi_han_goc = 0
    hieu_luc_con_lai = 0
    so_nguoi_con_lai = 0
    
    if contract.parent_contract_id:
        parent = session.get(Contract, contract.parent_contract_id)
        if parent:
            ngay_goc, thang_goc, nam_goc, nam_gan_goc = get_date_parts(parent.contract_date)
            thoi_han_goc = get_duration_days(parent.duration) if parent.duration else 0
            # Tính hiệu lực còn lại TẠI THỜI ĐIỂM KÝ HĐ MỚI
            hieu_luc_con_lai = calculate_days_remaining(parent.contract_date, parent.duration, now_date=current_date)
    # Calculate replacement sequence and remaining slots
    total_people = (contract.max_replacements or 0) + 1
    if contract.sub_type == ContractSubType.NEW:
        luot_doi_thu = 0
    else:
        # For REPLACEMENT contracts, replacement_count IS the sequence number (1, 2, ...)
        # If it was saved as 0 previously, we can try to infer it from the code suffix or similar, 
        # but going forward it will be parent.replacement_count + 1
        luot_doi_thu = contract.replacement_count or 0
        
    so_nguoi_con_lai = total_people - (luot_doi_thu + 1)
    people_count = total_people  # Total allowed uses

    formatted_value = "{:,.0f}".format(contract.value).replace(",", ".")
    
    # Get manager info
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
    
    # Prepare context for Word template
    context = {
        "ma_hop_dong": contract.code,
        "so_ngay": duration_days,
        "ngay_ky_hop_dong": format_date_vn(contract.contract_date),
        "ngay": ngay,
        "thang": thang,
        "nam": nam,
        "nam_ngan": nam_ngan,
        "ngay_ky": ngay_ky,
        "thang_ky": thang_ky,
        "nam_ky": nam_ky,
        "so_nguoi_su_dung": people_count,
        "luot_doi_thu": luot_doi_thu,
        "so_nguoi_con_lai": max(0, so_nguoi_con_lai),
        "so_tien": formatted_value,
        "ten_khach_hang": contract.customer.name if contract.customer else "",
        "sdt_khach_hang": contract.customer_phone or (contract.customer.phone if contract.customer else ""),
        "dia_chi_khach_hang": contract.customer.address if contract.customer else "",
        "nv_phu_trach_khach_hang": nv_phu_trach_khach_hang,
        "sdt_nv_khach_hang": sdt_nv_khach_hang,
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
        "ngay_goc": ngay_goc,
        "thang_goc": thang_goc,
        "nam_goc": nam_goc,
        "nam_gan_goc": nam_gan_goc,
        "thoi_han_goc": thoi_han_goc,
        "hieu_luc_con_lai": hieu_luc_con_lai,
    }
    
    try:
        # Find the latest template file
        template_files = [f for f in os.listdir(TEMPLATES_DIR) if f.endswith('.docx')]
        if not template_files:
            raise HTTPException(status_code=404, detail="Không tìm thấy mẫu hợp đồng. Vui lòng upload mẫu vào /static/templates/")
        
        # Use the latest template
        template_files.sort(reverse=True)
        template_filename = template_files[0]
        template_path = os.path.join(TEMPLATES_DIR, template_filename)
        
        # Load and render template
        doc = DocxTemplate(template_path)
        doc.render(context)
        
        # Save output
        output_filename = f"HD_{contract.code}_{int(datetime.now().timestamp())}.docx"
        output_path = os.path.join(CONTRACTS_DIR, output_filename)
        doc.save(output_path)
        
        # Update contract file_path
        contract.file_path = f"/static/contracts/{output_filename}"
        session.add(contract)
        session.commit()
        
        # Return file
        return FileResponse(
            path=output_path,
            filename=output_filename,
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        )
        
    except Exception as e:
        print(f"Error generating Word contract: {e}")
        raise HTTPException(status_code=500, detail=f"Lỗi khi tạo hợp đồng: {str(e)}")

@router.get("/{contract_id}-invoice")
def generate_invoice(
    contract_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    contract = session.get(Contract, contract_id)
    if not contract:
        raise HTTPException(status_code=404, detail="Contract not found")
        
    # If customer contract
    if contract.customer_id:
        customer = session.get(Customer, contract.customer_id)
        customer_name = customer.name if customer else "Unknown"
        customer_address = customer.address if customer else ""
    else:
        # If laborer contract, maybe company is paying laborer?
        customer_name = "Company (Internal)"
        customer_address = "Office"
    
    return {
        "invoice_id": f"INV-{contract.code}",
        "date": datetime.now(),
        "from": "Maid Service Company",
        "to": customer_name,
        "customer_address": customer_address,
        "items": [
            {
                "description": f"Contract: {contract.name}",
                "amount": contract.value
            }
        ],
        "total": contract.value
    }

@router.post("/{contract_id}/complete")
def complete_contract(
    contract_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    contract = session.get(Contract, contract_id)
    if not contract:
        raise HTTPException(status_code=404, detail="Contract not found")
    
    # Ownership Check: Only creator or SuperAdmin
    if current_user.role != UserRole.SUPER_ADMIN and contract.created_by != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized: You can only complete contracts you created")
    
    # Logic to complete
    contract.status = ContractStatus.COMPLETED
    contract.end_date = datetime.now()
    session.add(contract)
    
    # If Laborer contract, free the laborer
    if contract.type == ContractType.LABORER and contract.laborer_id:
        laborer = session.get(Laborer, contract.laborer_id)
        if laborer:
            laborer.status = LaborerStatus.AVAILABLE
            session.add(laborer)
            
    session.commit()
    return {"message": "Contract completed", "contract_id": contract.id}

@router.post("/{contract_id}/cancel")
def cancel_contract(
    contract_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    contract = session.get(Contract, contract_id)
    if not contract:
        raise HTTPException(status_code=404, detail="Contract not found")
        
    # Ownership Check: Only creator or SuperAdmin
    if current_user.role != UserRole.SUPER_ADMIN and contract.created_by != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized: You can only cancel contracts you created")
        
    contract.status = ContractStatus.CANCELLED
    contract.end_date = datetime.now()
    session.add(contract)
    
    # If Laborer contract, free the laborer
    if contract.type == ContractType.LABORER and contract.laborer_id:
        laborer = session.get(Laborer, contract.laborer_id)
        if laborer:
            laborer.status = LaborerStatus.AVAILABLE
            session.add(laborer)
    
    session.commit()
    return {"message": "Contract cancelled", "contract_id": contract.id}

@router.put("/{contract_id}", response_model=Contract)
def update_contract(
    contract_id: int,
    contract_update: ContractBase,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    db_contract = session.get(Contract, contract_id)
    if not db_contract:
        raise HTTPException(status_code=404, detail="Contract not found")
        
    # Ownership Check: Only creator or SuperAdmin
    if current_user.role != UserRole.SUPER_ADMIN and db_contract.created_by != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized: You can only update contracts you created")
        
    old_laborer_id = db_contract.laborer_id
    new_laborer_id = contract_update.laborer_id
    
    # Update fields
    update_data = contract_update.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_contract, key, value)
        
    # Recalculate max_replacements if duration changed (for NEW contracts)
    if db_contract.sub_type == ContractSubType.NEW:
        db_contract.max_replacements = get_max_replacements(db_contract.duration)
        
    # Manage Laborer Status Transitions
    if old_laborer_id != new_laborer_id:
        # 1. Release old laborer
        if old_laborer_id:
            old_laborer = session.get(Laborer, old_laborer_id)
            if old_laborer:
                old_laborer.status = LaborerStatus.AVAILABLE
                session.add(old_laborer)
        
        # 2. Occupy new laborer
        if new_laborer_id:
            new_laborer = session.get(Laborer, new_laborer_id)
            if new_laborer:
                # Optional: check if new laborer is available, 
                # but for update we might want to be more lenient or strict.
                # Here we just set them to WORKING.
                new_laborer.status = LaborerStatus.WORKING
                session.add(new_laborer)
        
    session.add(db_contract)
    session.commit()
    session.refresh(db_contract)
    return db_contract

@router.delete("/{contract_id}")
def delete_contract(
    contract_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    contract = session.get(Contract, contract_id)
    if not contract:
        raise HTTPException(status_code=404, detail="Contract not found")
        
    # Ownership Check: Only creator or SuperAdmin
    if current_user.role != UserRole.SUPER_ADMIN and contract.created_by != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized: You can only delete contracts you created")
        
    # --- Cleanup Related Transactions ---
    session.exec(
        select(Transaction).where(Transaction.contract_id == contract_id)
    ).all()  # Load them maybe? Better to delete directly
    
    # Using sqlalchemy delete for efficiency
    from sqlalchemy import delete
    session.execute(delete(Transaction).where(Transaction.contract_id == contract_id))
    session.execute(delete(Invoice).where(Invoice.contract_id == contract_id))
    # ------------------------------------

    # --- Cleanup Customer History ---
    if contract.type == ContractType.CUSTOMER and contract.customer_id:
        customer = session.get(Customer, contract.customer_id)
        if customer and customer.history:
            # The entry format was: f"[{doc_date.strftime('%Y-%m-%d')}] Signed Customer Contract: {contract.name} ({contract.code}); "
            # Look for history lines containing the contract code
            history_lines = customer.history.split("; ")
            # Filter out the line that mentions this contract code
            new_history_lines = [line for line in history_lines if f"({contract.code})" not in line and line.strip()]
            
            # Reconstruct history string
            if new_history_lines:
                customer.history = "; ".join(new_history_lines) + "; "
            else:
                customer.history = ""
                
            session.add(customer)
    # -------------------------------
    
    session.delete(contract)
    session.commit()
    return {"ok": True}

def reconcile_contracts(session: Session):
    """
    Tự động hoàn thành các hợp đồng đã hết hạn và giải phóng nhân viên.
    Chỉ áp dụng cho các hợp đồng đang ở trạng thái ACTIVE.
    """
    now = datetime.now()
    # Tìm các hợp đồng ACTIVE có end_date đã qua
    query = select(Contract).where(
        Contract.status == ContractStatus.ACTIVE,
        Contract.end_date != None,
        Contract.end_date < now
    )
    
    expired_contracts = session.exec(query).all()
    count = 0
    for contract in expired_contracts:
        contract.status = ContractStatus.COMPLETED
        # Giải phóng người lao động nếu có
        if contract.laborer_id:
            laborer = session.get(Laborer, contract.laborer_id)
            if laborer:
                laborer.status = LaborerStatus.AVAILABLE
                session.add(laborer)
        session.add(contract)
        count += 1
    
    if count > 0:
        session.commit()
    return count
