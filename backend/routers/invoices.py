from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel import Session, select, func, or_
from database import get_session
from sqlalchemy.orm import selectinload
from models import Invoice, InvoiceBase, InvoicePublic, InvoiceStatus, Contract, User, UserRole, ContractSubType, ContractDuration, ContractCategory
from auth import get_current_user
from .invoice_schemas import InvoiceUpdate

router = APIRouter(prefix="/invoices", tags=["invoices"])

@router.get("/")
def read_invoices(
    offset: int = 0,
    limit: int = Query(default=100, le=100),
    search: Optional[str] = Query(None),
    created_by: Optional[int] = Query(None),
    sub_type: Optional[ContractSubType] = Query(None),
    duration: Optional[ContractDuration] = Query(None),
    category: Optional[ContractCategory] = Query(None),
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    query = select(Invoice).join(Contract).options(selectinload(Invoice.creator))
    if current_user.role == UserRole.USER:
        query = query.where(Contract.created_by == current_user.id)
    
    # Admin-only filter by creator
    if created_by and (current_user.role == UserRole.SUPER_ADMIN or current_user.role == UserRole.ADMIN):
        query = query.where(Invoice.created_by == created_by)
    
    if sub_type:
        query = query.where(Contract.sub_type == sub_type)
        
    if duration:
        query = query.where(Contract.duration == duration)
        
    if category:
        query = query.where(Contract.category == category)
    
    # Search implementation
    if search:
        query = query.where(or_(
            Contract.code.ilike(f"%{search}%"),
            # Could join customer here to search by name if needed
        ))

    # Count total
    total = session.exec(select(func.count()).select_from(query.subquery())).one()
    
    invoices = session.exec(query.offset(offset).limit(limit)).all()
    
    results = []
    for inv in invoices:
        pub = InvoicePublic.from_orm(inv)
        if inv.creator:
            pub.creator_name = inv.creator.full_name
        results.append(pub)
        
    return {
        "items": results,
        "total": total,
        "offset": offset,
        "limit": limit
    }

@router.post("/", response_model=InvoicePublic)
def create_invoice(
    invoice: InvoiceBase,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    # Validate contract exists and ownership
    contract = session.get(Contract, invoice.contract_id)
    if not contract:
        raise HTTPException(status_code=404, detail="Contract not found")
    
    if current_user.role == UserRole.USER and contract.created_by != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized for this contract")
        
    db_invoice = Invoice.from_orm(invoice)
    db_invoice.created_by = current_user.id
    session.add(db_invoice)
    
    # Auto-create transaction if initially marked as paid
    if db_invoice.status == InvoiceStatus.PAID:
        from models import Transaction
        transaction = Transaction(
            contract_id=db_invoice.contract_id,
            invoice_id=db_invoice.id,
            customer_id=contract.customer_id,
            amount=db_invoice.amount,
            description=f"Thanh toán ngay khi tạo hóa đơn #{db_invoice.id}"
        )
        session.add(transaction)
        
    session.commit()
    session.refresh(db_invoice)
    
    # Return with creator name
    pub = InvoicePublic.from_orm(db_invoice)
    pub.creator_name = current_user.full_name
    return pub

@router.get("/{invoice_id}", response_model=InvoicePublic)
def read_invoice(
    invoice_id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    # Join with Contract to check ownership
    invoice = session.exec(
        select(Invoice).join(Contract).options(selectinload(Invoice.creator)).where(Invoice.id == invoice_id)
    ).first()
    
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
        
    # Check ownership for User
    invoice_contract = session.get(Contract, invoice.contract_id)
    if current_user.role == UserRole.USER and invoice_contract.created_by != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")
        
    pub = InvoicePublic.from_orm(invoice)
    if invoice.creator:
        pub.creator_name = invoice.creator.full_name
    return pub

@router.put("/{invoice_id}", response_model=InvoicePublic)
def update_invoice(
    invoice_id: int,
    update_data: InvoiceUpdate,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    invoice = session.get(Invoice, invoice_id)
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
        
    # Ownership Check: Only creator or SuperAdmin
    if current_user.role != UserRole.SUPER_ADMIN and invoice.created_by != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized: You can only update invoices you created")
        
    old_status = invoice.status
    
    if update_data.status is not None:
        invoice.status = update_data.status
        
    if update_data.amount is not None:
        invoice.amount = update_data.amount

    if update_data.issue_date is not None:
        invoice.issue_date = update_data.issue_date
        
    session.add(invoice)
    
    # Auto-create transaction if marked as paid now
    if invoice.status == InvoiceStatus.PAID and old_status != InvoiceStatus.PAID:
        from models import Transaction
        transaction = Transaction(
            contract_id=invoice.contract_id,
            invoice_id=invoice.id,
            customer_id=session.get(Contract, invoice.contract_id).customer_id,
            amount=invoice.amount,
            description=f"Thanh toán tự động cho hóa đơn #{invoice.id}"
        )
        session.add(transaction)
        
    session.commit()
    session.refresh(invoice)
    
    pub = InvoicePublic.from_orm(invoice)
    if invoice.creator:
        pub.creator_name = invoice.creator.full_name
    return pub

@router.delete("/{invoice_id}")
def delete_invoice(
    invoice_id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    invoice = session.get(Invoice, invoice_id)
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
        
    # Ownership Check: Only creator or SuperAdmin
    if current_user.role != UserRole.SUPER_ADMIN and invoice.created_by != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized: You can only delete invoices you created")
    
    session.delete(invoice)
    session.commit()
    return {"message": "Invoice deleted"}
