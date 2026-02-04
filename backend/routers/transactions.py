from typing import List
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel import Session, select
from database import get_session
from models import Transaction, TransactionBase, User, UserRole, Contract, Invoice, InvoiceStatus
from auth import get_current_user

router = APIRouter(prefix="/transactions", tags=["transactions"])

@router.get("/", response_model=List[Transaction])
def read_transactions(
    customer_id: int = None,
    offset: int = 0,
    limit: int = Query(default=100, le=100),
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    query = select(Transaction)
    if current_user.role == UserRole.USER:
        # User only sees transactions related to their contracts
        query = query.join(Contract).where(Contract.created_by == current_user.id)
    
    if customer_id:
        query = query.where(Transaction.customer_id == customer_id)
        
    transactions = session.exec(query.offset(offset).limit(limit)).all()
    return transactions

@router.post("/", response_model=Transaction)
def create_transaction(
    transaction: TransactionBase,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    # Check dependencies (Contract, Invoice) if provided
    if transaction.contract_id:
        contract = session.get(Contract, transaction.contract_id)
        if not contract:
            raise HTTPException(status_code=404, detail="Contract not found")
            
    if transaction.invoice_id:
        invoice = session.get(Invoice, transaction.invoice_id)
        if not invoice:
            raise HTTPException(status_code=404, detail="Invoice not found")
        # Auto update invoice status if fully paid logic could go here
        
    db_txn = Transaction.from_orm(transaction)
    session.add(db_txn)
    session.commit()
    session.refresh(db_txn)
    return db_txn

@router.delete("/{transaction_id}")
def delete_transaction(
    transaction_id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    if current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        raise HTTPException(status_code=403, detail="Not authorized")
        
    transaction = session.get(Transaction, transaction_id)
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")
        
    session.delete(transaction)
    session.commit()
    return {"ok": True}
