from typing import List, Optional
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends, HTTPException
from sqlmodel import Session, select
from database import get_session
from models import ChatRoom, ChatMember, ChatMessage, User, UserPublic
from auth import get_current_user
from utils.websocket_manager import manager

router = APIRouter(prefix="/chat", tags=["chat"])

# WebSocket endpoint for realtime messaging
@router.websocket("/ws/{user_id}")
async def websocket_endpoint(
    websocket: WebSocket,
    user_id: int
):
    # Note: In production, you should verify the user_id with a token
    await manager.connect(websocket, user_id)
    
    try:
        while True:
            # Receive message from client
            data = await websocket.receive_json()
            
            # Get database session (create new for each message)
            from database import engine
            with Session(engine) as session:
                # Save message to database
                message = ChatMessage(
                    room_id=data['room_id'],
                    user_id=user_id,
                    message=data['message']
                )
                session.add(message)
                session.commit()
                session.refresh(message)
                
                # Get user info for the message
                user = session.get(User, user_id)
                
                # Broadcast to room members
                await manager.broadcast_to_room({
                    "type": "message",
                    "id": message.id,
                    "room_id": message.room_id,
                    "user_id": user_id,
                    "user_name": user.full_name if user else f"User {user_id}",
                    "message": message.message,
                    "created_at": message.created_at.isoformat()
                }, data['room_id'], session)
                
    except WebSocketDisconnect:
        manager.disconnect(websocket, user_id)
    except Exception as e:
        print(f"WebSocket error: {e}")
        manager.disconnect(websocket, user_id)


# REST API endpoints

@router.get("/rooms")
def get_rooms(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Get all chat rooms for current user"""
    # Get rooms where user is a member
    members = session.exec(
        select(ChatMember).where(ChatMember.user_id == current_user.id)
    ).all()
    
    rooms_data = []
    for member in members:
        room = session.get(ChatRoom, member.room_id)
        if room:
            # Get other members
            other_members = session.exec(
                select(ChatMember)
                .where(ChatMember.room_id == room.id)
                .where(ChatMember.user_id != current_user.id)
            ).all()
            
            # Get last message
            last_message = session.exec(
                select(ChatMessage)
                .where(ChatMessage.room_id == room.id)
                .order_by(ChatMessage.created_at.desc())
                .limit(1)
            ).first()
            
            # Count unread messages
            unread_count = 0
            if member.last_read_at:
                unread_count = session.exec(
                    select(ChatMessage)
                    .where(ChatMessage.room_id == room.id)
                    .where(ChatMessage.created_at > member.last_read_at)
                    .where(ChatMessage.user_id != current_user.id)
                ).all()
                unread_count = len(unread_count)
            
            # Determine display name
            display_name = room.name
            if not display_name and not room.is_group:
                # Find the other member's name
                other_member = session.exec(
                    select(ChatMember)
                    .where(ChatMember.room_id == room.id)
                    .where(ChatMember.user_id != current_user.id)
                ).first()
                if other_member:
                    other_user = session.get(User, other_member.user_id)
                    if other_user:
                        display_name = other_user.full_name

            rooms_data.append({
                "id": room.id,
                "name": display_name,
                "is_group": room.is_group,
                "member_count": len(other_members) + 1,
                "last_message": last_message.message if last_message else None,
                "last_message_at": last_message.created_at if last_message else None,
                "unread_count": unread_count,
                "created_at": room.created_at
            })
    
    return rooms_data


from pydantic import BaseModel

class ChatRoomCreate(BaseModel):
    name: Optional[str] = None
    member_ids: List[int] = []

@router.post("/rooms")
def create_room(
    room_data: ChatRoomCreate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Create new chat room"""
    name = room_data.name
    member_ids = room_data.member_ids
    
    # Check if 1-1 chat already exists
    if len(member_ids) == 1 and not name:
        # Check for existing 1-1 room
        existing_rooms = session.exec(
            select(ChatRoom).where(ChatRoom.is_group == False)
        ).all()
        
        for room in existing_rooms:
            members = session.exec(
                select(ChatMember).where(ChatMember.room_id == room.id)
            ).all()
            member_user_ids = {m.user_id for m in members}
            if member_user_ids == {current_user.id, member_ids[0]}:
                return {"id": room.id, "message": "Room already exists"}
    
    # Create new room
    room = ChatRoom(
        name=name,
        is_group=len(member_ids) > 1,
        created_by=current_user.id
    )
    session.add(room)
    session.commit()
    session.refresh(room)
    
    # Add members
    all_member_ids = list(set(member_ids + [current_user.id]))
    for user_id in all_member_ids:
        member = ChatMember(room_id=room.id, user_id=user_id)
        session.add(member)
    
    session.commit()
    return {"id": room.id, "message": "Room created successfully"}


@router.get("/rooms/{room_id}/messages")
def get_messages(
    room_id: int,
    offset: int = 0,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Get messages for a room"""
    # Verify user is member of room
    member = session.exec(
        select(ChatMember)
        .where(ChatMember.room_id == room_id)
        .where(ChatMember.user_id == current_user.id)
    ).first()
    
    if not member:
        raise HTTPException(status_code=403, detail="Not a member of this room")
    
    # Get messages
    messages = session.exec(
        select(ChatMessage)
        .where(ChatMessage.room_id == room_id)
        .order_by(ChatMessage.created_at.desc())
        .offset(offset)
        .limit(limit)
    ).all()
    
    # Get user info for each message
    messages_with_users = []
    for msg in messages:
        user = session.get(User, msg.user_id)
        messages_with_users.append({
            "id": msg.id,
            "room_id": msg.room_id,
            "user_id": msg.user_id,
            "user_name": user.full_name if user else f"User {msg.user_id}",
            "message": msg.message,
            "created_at": msg.created_at,
            "edited_at": msg.edited_at
        })
    
    # Update last_read_at
    member.last_read_at = messages[0].created_at if messages else member.last_read_at
    session.add(member)
    session.commit()
    
    return list(reversed(messages_with_users))


@router.get("/users")
def get_users_for_chat(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Get all users for starting a chat"""
    users = session.exec(select(User)).all()
    return [
        {
            "id": u.id,
            "full_name": u.full_name,
            "email": u.email,
            "role": u.role,
            "is_online": manager.is_user_online(u.id)
        }
        for u in users if u.id != current_user.id
    ]


@router.get("/online-users")
def get_online_users():
    """Get list of currently online users"""
    return {"online_user_ids": manager.get_online_users()}
