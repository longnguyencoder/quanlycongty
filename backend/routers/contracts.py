from typing import List, Optional
from datetime import datetime
import os
import shutil
import io
import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from fastapi.responses import StreamingResponse
from sqlmodel import Session, select, func, or_
from sqlalchemy.orm import selectinload, joinedload
from database import get_session
from models import Contract, ContractBase, ContractPublic, User, UserRole, Laborer, Customer, LaborerStatus, ContractStatus, ContractType, AuditAction, Transaction, Invoice
from auth import get_current_user
from utils.audit import log_audit

router = APIRouter(prefix="/contracts", tags=["contracts"])


# Get absolute path to backend directory
BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UPLOAD_DIR = os.path.join(BACKEND_DIR, "static", "contracts")
os.makedirs(UPLOAD_DIR, exist_ok=True)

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
        
        results.append(public_contract)
        
    return {
        "items": results,
        "total": total,
        "offset": offset,
        "limit": limit
    }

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
        changes={"contract_code": db_contract.code, "type": db_contract.type}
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
