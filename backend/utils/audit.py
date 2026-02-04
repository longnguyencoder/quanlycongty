"""
Audit logging utility for tracking all changes in the system.
"""
import json
from typing import Optional, Dict, Any
from datetime import datetime
from sqlmodel import Session
from models import AuditLog, AuditAction, User
from database import get_session

def log_audit(
    session: Session,
    user_id: int,
    action: AuditAction,
    entity_type: str,
    entity_id: Optional[int] = None,
    changes: Optional[Dict[str, Any]] = None,
    ip_address: Optional[str] = None,
    user_agent: Optional[str] = None
):
    """
    Log an audit event to the database.
    
    Args:
        session: Database session
        user_id: ID of the user performing the action
        action: Type of action (CREATE, UPDATE, DELETE, etc.)
        entity_type: Type of entity being modified (contract, customer, etc.)
        entity_id: ID of the entity being modified
        changes: Dictionary of changes (before/after values)
        ip_address: IP address of the user
        user_agent: User agent string
    """
    audit_log = AuditLog(
        user_id=user_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        changes=json.dumps(changes) if changes else None,
        ip_address=ip_address,
        user_agent=user_agent,
        created_at=datetime.utcnow()
    )
    
    session.add(audit_log)
    session.commit()
    
    return audit_log


def get_entity_changes(old_data: Dict, new_data: Dict) -> Dict[str, Any]:
    """
    Compare old and new data to extract changes.
    
    Returns:
        Dictionary with 'before' and 'after' values for changed fields
    """
    changes = {}
    
    for key in new_data.keys():
        old_value = old_data.get(key)
        new_value = new_data.get(key)
        
        if old_value != new_value:
            changes[key] = {
                "before": old_value,
                "after": new_value
            }
    
    return changes
