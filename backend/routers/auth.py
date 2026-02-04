from datetime import timedelta
from typing import Annotated, List
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from jose import JWTError, jwt
from sqlmodel import Session, select
from database import get_session
from models import User, UserRole, UserBase, UserPublic
from auth import (
    ACCESS_TOKEN_EXPIRE_MINUTES,
    create_access_token,
    create_refresh_token,
    get_current_user,
    get_password_hash,
    verify_password,
    SECRET_KEY, ALGORITHM
)

from pydantic import BaseModel

class LoginRequest(BaseModel):
    email: str
    password: str

class UserCreate(UserBase):
    password: str

router = APIRouter(tags=["auth"])

@router.post("/login")
def login(
    login_data: LoginRequest,
    session: Session = Depends(get_session)
):
    user = session.exec(select(User).where(User.email == login_data.email)).first()
    if not user or not verify_password(login_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user.email, "role": user.role}, expires_delta=access_token_expires
    )
    refresh_token = create_refresh_token(
        data={"sub": user.email, "role": user.role}
    )
    return {"access_token": access_token, "refresh_token": refresh_token, "token_type": "bearer"}

@router.post("/refresh")
def refresh_token(
    refresh_token: str,
    session: Session = Depends(get_session)
):
    try:
        payload = jwt.decode(refresh_token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        token_type: str = payload.get("type")
        
        if username is None or token_type != "refresh":
            raise HTTPException(status_code=401, detail="Invalid refresh token")
            
        user = session.exec(select(User).where(User.email == username)).first()
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
            
        access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
        access_token = create_access_token(
            data={"sub": user.email, "role": user.role}, expires_delta=access_token_expires
        )
        return {"access_token": access_token, "token_type": "bearer"}
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")

# Keep /token for swagger Oauth2 compatibility if needed, but updated to use email as username form field
@router.post("/token")
async def login_for_access_token(
    form_data: Annotated[OAuth2PasswordRequestForm, Depends()],
    session: Session = Depends(get_session)
):
    # OAuth2 spec uses 'username' field, so we map it to email
    user = session.exec(select(User).where(User.email == form_data.username)).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user.email, "role": user.role}, expires_delta=access_token_expires
    )
    print(f"DEBUG: Generated Access Token: {access_token}")
    return {"access_token": access_token, "token_type": "bearer"}

@router.post("/users/", response_model=UserPublic)
def create_user(user: UserCreate, session: Session = Depends(get_session)):
    db_user = session.exec(select(User).where(User.email == user.email)).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    hashed_password = get_password_hash(user.password)
    # Exclude password from UserBase dict to avoid keyword error if model strictness changes, 
    # though here User inherits UserBase so we need to map carefully.
    # User model has email, full_name, etc from UserBase + hashed_password.
    # We can use user.dict(exclude={'password'})
    user_data = user.dict(exclude={"password"})
    new_user = User(**user_data, hashed_password=hashed_password)
    
    session.add(new_user)
    session.commit()
    session.refresh(new_user)
    return new_user

@router.get("/users/me/", response_model=UserPublic)
async def read_users_me(current_user: Annotated[User, Depends(get_current_user)]):
    return current_user

@router.put("/users/me/", response_model=UserPublic)
def update_user_me(
    user_data: UserBase,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    # Allow user to update their own info (Full Name, Phone, Address)
    # Allow user to update their own info (Full Name, Phone, Address)
    current_user.full_name = user_data.full_name
    current_user.phone = user_data.phone
    current_user.address = user_data.address
    
    # Email update strictly for SUPER_ADMIN
    if user_data.email != current_user.email:
        if current_user.role != UserRole.SUPER_ADMIN:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN, 
                detail="Chỉ Super Admin mới có quyền thay đổi email"
            )
        
        # Check for duplicates
        existing_user = session.exec(select(User).where(User.email == user_data.email)).first()
        if existing_user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST, 
                detail="Email đã được sử dụng bởi tài khoản khác"
            )
        
        current_user.email = user_data.email
    
    session.add(current_user)
    session.commit()
    session.refresh(current_user)
    return current_user

# --- Admin User Management ---

@router.get("/users/", response_model=List[UserPublic])
def read_users(
    skip: int = 0,
    limit: int = 100,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)  
):
    if current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    query = select(User)
    
    # SuperAdmin sees all users
    if current_user.role == UserRole.SUPER_ADMIN:
        pass
    # Admin sees only users from their department
    elif current_user.role == UserRole.ADMIN:
        query = query.where(User.department == current_user.department)
        
    return session.exec(query.offset(skip).limit(limit)).all()

@router.delete("/users/{user_id}")
def delete_user(
    user_id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    if current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        raise HTTPException(status_code=403, detail="Not authorized")
        
    user = session.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    # Admin can only delete Users
    if current_user.role == UserRole.ADMIN and user.role != UserRole.USER:
        raise HTTPException(status_code=403, detail="Admins can only delete Users")
        
    # Reassign or Delete Dependencies
    
    # 1. Laborers: Reassign to current admin
    # Need imports. Assuming they are available or we add them. 
    # Use raw SQL or models if imported. To avoid circular imports, maybe careful.
    # Actually models are all in models.py so we can import.
    
    from models import Laborer, Customer, Contract, ChatRoom, ChatMember, ChatMessage, Notification, AuditLog, ContractTemplate
    
    # Reassign Laborers (manager_id)
    laborers = session.exec(select(Laborer).where(Laborer.manager_id == user_id)).all()
    for l in laborers:
        l.manager_id = current_user.id
        session.add(l)
        
    # Reassign Customers (user_id)
    customers = session.exec(select(Customer).where(Customer.user_id == user_id)).all()
    for c in customers:
        c.user_id = current_user.id
        session.add(c)
        
    # Reassign Contracts (created_by)
    contracts = session.exec(select(Contract).where(Contract.created_by == user_id)).all()
    for c in contracts:
        c.created_by = current_user.id
        session.add(c)
        
    # Reassign Contract Templates
    templates = session.exec(select(ContractTemplate).where(ContractTemplate.uploaded_by == user_id)).all()
    for t in templates:
        t.uploaded_by = current_user.id
        session.add(t)
        
    # Chat System - Hard Delete for now to clean up
    # Delete Messages
    session.exec(select(ChatMessage).where(ChatMessage.user_id == user_id)) # Select only? No need delete stmt
    # SQLModel delete with where?
    # session.exec(delete(ChatMessage).where...)? SQLModel doesn't expose delete easily in exec.
    # We iterate.
    msgs = session.exec(select(ChatMessage).where(ChatMessage.user_id == user_id)).all()
    for m in msgs: session.delete(m)
    
    members = session.exec(select(ChatMember).where(ChatMember.user_id == user_id)).all()
    for m in members: session.delete(m)
    
    rooms = session.exec(select(ChatRoom).where(ChatRoom.created_by == user_id)).all()
    # Deleting room might cascade to messages/members too if configured, but let's manual delete to be safe
    for r in rooms: 
        # Delete members of this room
        r_members = session.exec(select(ChatMember).where(ChatMember.room_id == r.id)).all()
        for rm in r_members: session.delete(rm)
        # Delete messages of this room
        r_msgs = session.exec(select(ChatMessage).where(ChatMessage.room_id == r.id)).all()
        for rm in r_msgs: session.delete(rm)
        session.delete(r)

    # Notifications
    notifs = session.exec(select(Notification).where(Notification.user_id == user_id)).all()
    for n in notifs: session.delete(n)
    
    # Audit Logs: Reassign to preserve history
    audits = session.exec(select(AuditLog).where(AuditLog.user_id == user_id)).all()
    for a in audits:
        a.user_id = current_user.id
        session.add(a)

    session.commit() # Commit reassignment/cleanup first

    # Now delete user
    session.delete(user)
    session.commit()
    return {"ok": True}

# --- Forgot Password & OTP ---
import random
from models import PasswordReset
from utils.email import send_otp_email
from datetime import datetime

class ForgotPasswordRequest(BaseModel):
    email: str

class VerifyOtpRequest(BaseModel):
    email: str
    otp: str

class ResetPasswordRequest(BaseModel):
    email: str
    otp: str
    new_password: str

@router.post("/forgot-password")
async def forgot_password(
    request: ForgotPasswordRequest,
    session: Session = Depends(get_session)
):
    user = session.exec(select(User).where(User.email == request.email)).first()
    if not user:
        # Do not reveal if user exists
        return {"message": "If the email is registered, an OTP has been sent."}
    
    # Generate OTP
    otp = str(random.randint(100000, 999999))
    expires_at = datetime.utcnow() + timedelta(minutes=10)
    
    # Save to DB
    reset_entry = PasswordReset(email=request.email, otp=otp, expires_at=expires_at)
    session.add(reset_entry)
    session.commit()
    
    # Send Email
    await send_otp_email(request.email, otp)
    
    return {"message": "OTP sent to email."}

@router.post("/verify-otp")
def verify_otp(
    request: VerifyOtpRequest,
    session: Session = Depends(get_session)
):
    entry = session.exec(
        select(PasswordReset)
        .where(PasswordReset.email == request.email)
        .where(PasswordReset.otp == request.otp)
        .where(PasswordReset.used == False)
        .order_by(PasswordReset.id.desc())
    ).first()
    
    if not entry:
        raise HTTPException(status_code=400, detail="Invalid OTP")
        
    if datetime.utcnow() > entry.expires_at:
        raise HTTPException(status_code=400, detail="OTP expired")
        
    return {"message": "OTP verified"}

@router.post("/reset-password")
def reset_password(
    request: ResetPasswordRequest,
    session: Session = Depends(get_session)
):
    # Verify OTP again
    entry = session.exec(
        select(PasswordReset)
        .where(PasswordReset.email == request.email)
        .where(PasswordReset.otp == request.otp)
        .where(PasswordReset.used == False)
        .order_by(PasswordReset.id.desc())
    ).first()
    
    if not entry or datetime.utcnow() > entry.expires_at:
         raise HTTPException(status_code=400, detail="Invalid or expired OTP")
         
    # Update User Password
    user = session.exec(select(User).where(User.email == request.email)).first()
    if not user:
         raise HTTPException(status_code=404, detail="User not found")
         
    user.hashed_password = get_password_hash(request.new_password)
    entry.used = True
    
    session.add(user)
    session.add(entry)
    session.commit()
    
    return {"message": "Password reset successfully"}
