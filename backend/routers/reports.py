from fastapi import APIRouter, Depends
from sqlmodel import Session, select, func
from database import get_session
from models import User, UserRole, Laborer, LaborerStatus, Contract, ContractStatus, Invoice, InvoiceStatus
from auth import get_current_user

router = APIRouter(prefix="/reports", tags=["reports"])

@router.get("/dashboard")
def get_dashboard_stats(
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    # Base queries
    worker_query = select(func.count(Laborer.id))
    contract_query = select(func.count(Contract.id))
    revenue_query = select(func.sum(Invoice.amount)).where(Invoice.status == InvoiceStatus.PAID)
    
    if current_user.role == UserRole.USER:
        # Filter workers managed by user
        worker_query = worker_query.where(Laborer.manager_id == current_user.id)
        # Filter contracts created by user
        contract_query = contract_query.where(Contract.created_by == current_user.id)
        # Filter revenue from user's contracts
        revenue_query = revenue_query.join(Contract).where(Contract.created_by == current_user.id)

    # Total Workers
    total_workers = session.exec(worker_query).one()
    active_workers = session.exec(worker_query.where(Laborer.status == LaborerStatus.WORKING)).one()
    
    # Contracts
    active_contracts = session.exec(contract_query.where(Contract.status == ContractStatus.ACTIVE)).one()
    
    # Revenue (Paid Invoices)
    revenue = session.exec(revenue_query).one() or 0
    
    return {
        "total_workers": total_workers,
        "active_workers": active_workers,
        "active_contracts": active_contracts,
        "revenue": revenue
    }
