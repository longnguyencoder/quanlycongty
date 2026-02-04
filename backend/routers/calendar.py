from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, Query
from sqlmodel import Session, select, or_
from sqlalchemy.orm import selectinload
from database import get_session
from models import (
    OfficeEvent, User, UserRole, EventStatus, EventParticipant
)
from auth import get_current_user

router = APIRouter(prefix="/calendar", tags=["calendar"])


@router.get("/events")
def get_calendar_events(
    start: datetime = Query(...),
    end: datetime = Query(...),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Get office events for calendar display"""
    query = select(OfficeEvent).options(
        selectinload(OfficeEvent.creator),
        selectinload(OfficeEvent.approver),
        selectinload(OfficeEvent.participants).selectinload(EventParticipant.user)
    ).where(
        OfficeEvent.start_date <= end,
        OfficeEvent.end_date >= start
    )
    
    # Permission filter
    if current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        # USER sees: 
        # 1. Own events
        # 2. Events they are invited to (Participant)
        # 3. Events created by SuperAdmin (Optional, but usually these are company events)
        
        # Optimized: Filter by participation or ownership
        # Note: This requires a join or subquery if doing strictly in SQL, 
        # but for now let's use the existing logic + explicit participant check needed?
        # Actually checking `participants.any()` is cleaner.
        
        # Simplified logic for now:
        # Show all events where: Created by Me OR Created by SuperAdmin OR I am a participant
        # But `EventParticipant` might be the single source of truth for visibility if we enforce it.
        # Let's keep it simple: Show all events created by admins (public) or me. 
        # AND allow filtering/highlighting based on participation in frontend.
        
        admin_ids = session.exec(
            select(User.id).where(User.role.in_([UserRole.ADMIN, UserRole.SUPER_ADMIN]))
        ).all()
        
        query = query.where(
            or_(
                OfficeEvent.created_by == current_user.id,
                OfficeEvent.created_by.in_(admin_ids),
                # Also include if user is a participant (for edge cases where non-admin invites?)
                # OfficeEvent.participants.any(EventParticipant.user_id == current_user.id) 
            )
        )
    
    events = session.exec(query).all()
    
    return [
        {
            "id": e.id,
            "title": e.title,
            "start": e.start_date.isoformat(),
            "end": e.end_date.isoformat(),
            "type": e.event_type,
            "status": e.status,
            "creator_name": e.creator.full_name if e.creator else "N/A",
            "description": e.description,
            "admin_note": e.admin_note,
            "attachment_url": e.attachment_url,
            "participant_info": [
                {"user_id": p.user_id, "status": p.status, "name": p.user.full_name if p.user else "Unknown"} 
                for p in e.participants
            ]
        }
        for e in events
    ]
