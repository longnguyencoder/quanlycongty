from typing import List, Optional
from datetime import datetime
import os
import shutil
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from sqlmodel import Session, select, or_, and_
from sqlalchemy.orm import selectinload
from database import get_session
from models import (
    OfficeEvent, OfficeEventBase, OfficeEventPublic, 
    User, UserRole, EventStatus, EventType, Notification
)
from auth import get_current_user

router = APIRouter(prefix="/office-events", tags=["office-events"])

UPLOAD_DIR = "static/office_events"
os.makedirs(UPLOAD_DIR, exist_ok=True)


# Employee Endpoints

class OfficeEventCreate(OfficeEventBase):
    invite_all: Optional[bool] = False
    invitee_ids: Optional[List[int]] = []

@router.post("/", response_model=OfficeEvent)
def create_event(
    event: OfficeEventCreate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Create a new office event (Flow 1: Request, Flow 2: Director Event)"""
    # Validate dates
    if event.end_date < event.start_date:
        raise HTTPException(status_code=400, detail="End date must be after start date")
    
    from models import EventParticipant

    # Determine status based on role
    # Super Admin -> APPROVED (Director Event)
    # User -> PENDING (Leave Request)
    initial_status = EventStatus.APPROVED if current_user.role == UserRole.SUPER_ADMIN else EventStatus.PENDING



    db_event = OfficeEvent(
        **event.dict(exclude={"invite_all", "invitee_ids"}),
        created_by=current_user.id,
        status=initial_status
    )
    
    if initial_status == EventStatus.APPROVED:
        db_event.approved_by = current_user.id
        db_event.approved_at = datetime.utcnow()
    
    session.add(db_event)
    session.commit()
    session.refresh(db_event)
    
    # Handle Participants / Invitations
    participants_to_add = []
    
    if current_user.role == UserRole.SUPER_ADMIN:
        # Flow 2: Director invites others
        target_user_ids = []
        
        if event.invite_all:
             # Fetch all active users
             all_users = session.exec(select(User)).all()
             target_user_ids = [u.id for u in all_users]
        elif event.invitee_ids:
             target_user_ids = event.invitee_ids
             # Always include creator if not in list
             if current_user.id not in target_user_ids:
                 target_user_ids.append(current_user.id)
        else:
             # Default: Just the creator
             target_user_ids = [current_user.id]

        for uid in target_user_ids:
            # Creator is automatically APPROVED (Accepted), others PENDING (Invited)
            p_status = EventStatus.APPROVED if uid == current_user.id else EventStatus.PENDING
            p = EventParticipant(
                event_id=db_event.id,
                user_id=uid,
                status=p_status
            )
            session.add(p)
            
            # Notify invited users (except creator)
            if uid != current_user.id:
                notif = Notification(
                    user_id=uid,
                    title="Mời tham gia sự kiện",
                    message=f"Bạn được mời tham gia: {db_event.title}",
                    type="info",
                    link="/calendar" # Link to calendar to respond
                )
                session.add(notif)
                
    else:
        # Flow 1: User requests leave
        # Add creator as participant
        p = EventParticipant(
            event_id=db_event.id,
            user_id=current_user.id,
            status=initial_status # Sync with event status
        )
        session.add(p)
        
        # Notify SUPER_ADMINs about new pending event
        admins = session.exec(
            select(User).where(User.role == UserRole.SUPER_ADMIN)
        ).all()
        
        for admin in admins:
            notification = Notification(
                user_id=admin.id,
                title="Sự kiện mới chờ duyệt",
                message=f"{current_user.full_name} đã tạo sự kiện '{event.title}'",
                type="info",
                link=f"/office-events"
            )
            session.add(notification)
    
    session.commit()
    session.refresh(db_event)
    return db_event


@router.get("/my-events")
def get_my_events(
    status: Optional[EventStatus] = None,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Get user's events (Own + SuperAdmin + Invitations)"""
    query = select(OfficeEvent)
    
    # Load relationships
    query = query.options(
        selectinload(OfficeEvent.creator),
        selectinload(OfficeEvent.approver),
        selectinload(OfficeEvent.participants)
    )
    
    # USER/ADMIN sees: 
    # 1. Own events (created_by == me)
    # 2. Events created by SUPER_ADMINs
    # 3. Events where I am a participant
    if current_user.role != UserRole.SUPER_ADMIN:
        super_admin_ids = session.exec(
            select(User.id).where(User.role == UserRole.SUPER_ADMIN)
        ).all()
        
        from models import EventParticipant
        
        query = query.outerjoin(EventParticipant).where(
            or_(
                OfficeEvent.created_by == current_user.id,
                OfficeEvent.created_by.in_(super_admin_ids),
                EventParticipant.user_id == current_user.id
            )
        ).distinct()
    
    if status:
        query = query.where(OfficeEvent.status == status)
    
    events = session.exec(query.order_by(OfficeEvent.created_at.desc())).all()
    
    # Convert to public format
    results = []
    for event in events:
        public_event = OfficeEventPublic.from_orm(event)
        public_event.creator_name = event.creator.full_name if event.creator else "N/A"
        public_event.approver_name = event.approver.full_name if event.approver else None
        
        # Add ONLY current user's participant status
        if event.participants:
            my_participant = next((p for p in event.participants if p.user_id == current_user.id), None)
            if my_participant:
                public_event.participant_info = [{
                    "user_id": my_participant.user_id,
                    "status": my_participant.status,
                    "notes": my_participant.notes
                }]
        
        results.append(public_event)
    
    return results


@router.put("/{event_id}", response_model=OfficeEvent)
def update_event(
    event_id: int,
    event_update: OfficeEventBase,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Update an event (only if PENDING and creator)"""
    db_event = session.get(OfficeEvent, event_id)
    if not db_event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    # Authorization check
    if current_user.role != UserRole.SUPER_ADMIN:
        # User/Admin can only update own events
        if db_event.created_by != current_user.id:
            raise HTTPException(status_code=403, detail="Not authorized")
        
        # User/Admin can only update PENDING events
        if db_event.status != EventStatus.PENDING:
            raise HTTPException(status_code=400, detail="Only pending events can be updated")
    
    # Validate dates
    if event_update.end_date < event_update.start_date:
        raise HTTPException(status_code=400, detail="End date must be after start date")
    
    # Update fields
    update_data = event_update.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_event, key, value)
    
    db_event.updated_at = datetime.utcnow()
    
    session.add(db_event)
    session.commit()
    session.refresh(db_event)
    
    return db_event


@router.delete("/{event_id}")
def cancel_event(
    event_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Cancel an event (mark as CANCELLED)"""
    db_event = session.get(OfficeEvent, event_id)
    if not db_event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    # Only creator or admin can cancel
    if db_event.created_by != current_user.id and current_user.role not in [UserRole.ADMIN, UserRole.SUPER_ADMIN]:
        raise HTTPException(status_code=403, detail="Not authorized")
        
    # Determine participants to notify
    # We need to fetch them before deleting
    from models import EventParticipant # Import here if needed or at top
    
    # Load participants
    # Note: If hard deleting, we lose the relationship, so fetch first
    participants = session.exec(
        select(EventParticipant).where(EventParticipant.event_id == event_id)
    ).all()
    
    # Notify Logic
    notification_title = f"Sự kiện đã bị hủy: {db_event.title}"
    notification_msg = f"Sự kiện '{db_event.title}' bản thân bạn đang tham gia hoặc được mời đã bị hủy."
    
    for p in participants:
        # Don't notify the person performing the action (current_user)
        if p.user_id != current_user.id:
            notif = Notification(
                user_id=p.user_id,
                title="Sự kiện bị hủy",
                message=notification_msg,
                type="warning",
                link="/calendar"
            )
            session.add(notif)
            
    # If Super Admin, perform HARD DELETE
    if current_user.role == UserRole.SUPER_ADMIN:
        session.delete(db_event)
        session.commit()
        return {"message": "Event deleted permanently and participants notified", "event_id": event_id}

    # If User/Admin (Owner), perform SOFT DELETE (Cancel)
    # User can only cancel PENDING events
    if db_event.created_by == current_user.id:
        if db_event.status != EventStatus.PENDING:
             raise HTTPException(status_code=400, detail="Cannot cancel processed event")
    
    db_event.status = EventStatus.CANCELLED
    db_event.updated_at = datetime.utcnow()
    
    session.add(db_event)
    session.commit()
    
    return {"message": "Event cancelled and participants notified", "event_id": event_id}


@router.post("/{event_id}/respond")
def respond_to_event(
    event_id: int,
    status: EventStatus,
    notes: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """User responds to an event invitation (ACCEPT/REJECT)"""
    from models import EventParticipant # Import here to avoid circular
    
    # Check if participant record exists
    participant = session.exec(
        select(EventParticipant).where(
            and_(
                EventParticipant.event_id == event_id,
                EventParticipant.user_id == current_user.id
            )
        )
    ).first()
    
    if not participant:
        raise HTTPException(status_code=404, detail="Participation record not found or you are not invited")
    
    if status not in [EventStatus.APPROVED, EventStatus.REJECTED]:
        raise HTTPException(status_code=400, detail="Invalid status response")
        
    participant.status = status
    participant.notes = notes
    participant.updated_at = datetime.utcnow()
    
    session.add(participant)
    session.commit()
    
    return {"message": "Response recorded", "status": status}


@router.post("/{event_id}/upload")
async def upload_event_file(
    event_id: int,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Upload attachment file for an event"""
    event = session.get(OfficeEvent, event_id)
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    # Only creator can upload
    if event.created_by != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    # Generate safe filename
    safe_filename = f"{event.id}_{int(datetime.now().timestamp())}_{file.filename}"
    file_path = os.path.join(UPLOAD_DIR, safe_filename)
    
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    
    event.attachment_url = f"/static/office_events/{safe_filename}"
    session.add(event)
    session.commit()
    session.refresh(event)
    
    return event


# Admin Endpoints

@router.get("/")
def get_all_events(
    status: Optional[EventStatus] = None,
    user_id: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Get all events (SUPER_ADMIN only)"""
    if current_user.role != UserRole.SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Super Admin only")
    
    query = select(OfficeEvent).options(
        selectinload(OfficeEvent.creator),
        selectinload(OfficeEvent.approver)
    )
    
    if status:
        query = query.where(OfficeEvent.status == status)
        
    if user_id:
        query = query.where(OfficeEvent.created_by == user_id)
    
    events = session.exec(query.order_by(OfficeEvent.created_at.desc())).all()
    
    # Convert to public format
    results = []
    for event in events:
        public_event = OfficeEventPublic.from_orm(event)
        public_event.creator_name = event.creator.full_name if event.creator else "N/A"
        public_event.approver_name = event.approver.full_name if event.approver else None
        
        # Add participants detail for Admin
        participants_data = []
        if event.participants:
            for p in event.participants:
                 if p.user:
                    participants_data.append({
                        "user_id": p.user_id,
                        "user_name": p.user.full_name,
                        "status": p.status,
                        "notes": p.notes
                    })
        public_event.participant_info = participants_data
        
        results.append(public_event)
    
    return results


@router.get("/pending")
def get_pending_events(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Get pending events (SUPER_ADMIN only)"""
    if current_user.role != UserRole.SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Super Admin only")
        
    events = session.exec(
        select(OfficeEvent).options(
            selectinload(OfficeEvent.creator)
        )
        .where(OfficeEvent.status == EventStatus.PENDING)
        .order_by(OfficeEvent.created_at.desc())
    ).all()
    
    # Convert to public format
    results = []
    for event in events:
        public_event = OfficeEventPublic.from_orm(event)
        public_event.creator_name = event.creator.full_name if event.creator else "N/A"
        results.append(public_event)
        
    return results


from pydantic import BaseModel

class EventActionRequest(BaseModel):
    admin_note: Optional[str] = None

@router.post("/{event_id}/approve")
def approve_event(
    event_id: int,
    request: EventActionRequest,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Approve an event (SUPER_ADMIN only)"""
    if current_user.role != UserRole.SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Super Admin only")
    
    event = session.get(OfficeEvent, event_id)
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    # Remove specific status check to allow re-approval
    # if event.status != EventStatus.PENDING:
    #     raise HTTPException(status_code=400, detail="Only pending events can be approved")
    
    event.status = EventStatus.APPROVED
    event.approved_by = current_user.id
    event.approved_at = datetime.utcnow()
    event.admin_note = request.admin_note
    event.updated_at = datetime.utcnow()
    
    session.add(event)
    
    # Create notification for event creator
    notification = Notification(
        user_id=event.created_by,
        title="Sự kiện đã được duyệt",
        message=f"Sự kiện '{event.title}' đã được duyệt",
        type="success",
        link=f"/office-events"
    )
    session.add(notification)
    
    session.commit()
    
    return {"message": "Event approved", "event_id": event.id}


@router.post("/{event_id}/reject")
def reject_event(
    event_id: int,
    request: EventActionRequest,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Reject an event (SUPER_ADMIN only)"""
    if current_user.role != UserRole.SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Super Admin only")

    
    event = session.get(OfficeEvent, event_id)
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    # Remove specific status check
    # if event.status not in [EventStatus.PENDING, EventStatus.APPROVED]:
    #     raise HTTPException(status_code=400, detail="Only pending or approved events can be rejected")
    
    event.status = EventStatus.REJECTED
    event.approved_by = current_user.id
    event.approved_at = datetime.utcnow()
    event.admin_note = request.admin_note
    event.updated_at = datetime.utcnow()
    
    session.add(event)
    
    # Create notification for event creator
    notification = Notification(
        user_id=event.created_by,
        title="Sự kiện đã bị từ chối",
        message=f"Sự kiện '{event.title}' đã bị từ chối. Lý do: {request.admin_note}",
        type="warning",
        link=f"/office-events"
    )
    session.add(notification)
    
    session.commit()
    
    return {"message": "Event rejected", "event_id": event.id}
