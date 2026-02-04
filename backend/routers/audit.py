from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel import Session, select
from database import get_session
from models import AuditLog, User, UserRole
from auth import get_current_user

router = APIRouter(prefix="/audit", tags=["audit"])

@router.get("/", response_model=List[AuditLog])
def get_audit_logs(
    offset: int = 0,
    limit: int = 100,
    entity_type: Optional[str] = None,
    entity_id: Optional[int] = None,
    user_id: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """
    Get audit logs. Admin only.
    """
    if current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        raise HTTPException(status_code=403, detail="Admin access required")
    
    query = select(AuditLog).order_by(AuditLog.created_at.desc())
    
    if entity_type:
        query = query.where(AuditLog.entity_type == entity_type)
    
    if entity_id:
        query = query.where(AuditLog.entity_id == entity_id)
    
    if user_id:
        query = query.where(AuditLog.user_id == user_id)
    
    logs = session.exec(query.offset(offset).limit(limit)).all()
    return logs


@router.get("/{entity_type}/{entity_id}", response_model=List[AuditLog])
def get_entity_audit_logs(
    entity_type: str,
    entity_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """
    Get audit logs for a specific entity.
    """
    query = select(AuditLog).where(
        AuditLog.entity_type == entity_type,
        AuditLog.entity_id == entity_id
    ).order_by(AuditLog.created_at.desc())
    
    logs = session.exec(query).all()
    return logs
