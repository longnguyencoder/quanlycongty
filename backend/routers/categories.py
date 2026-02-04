from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from database import get_session
from models import Category, User, UserRole, AuditAction
from auth import get_current_user
from utils.audit import log_audit

router = APIRouter(prefix="/categories", tags=["categories"])

@router.get("/", response_model=List[Category])
def read_categories(
    offset: int = 0,
    limit: int = 100,
    session: Session = Depends(get_session)
):
    """Retrieve all categories"""
    categories = session.exec(select(Category).offset(offset).limit(limit)).all()
    return categories

@router.post("/", response_model=Category)
def create_category(
    category: Category,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Create a new category (Admin only)"""
    if current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        raise HTTPException(status_code=403, detail="Not authorized to create categories")
    
    # Check if exists
    existing = session.exec(select(Category).where(Category.name == category.name)).first()
    if existing:
        raise HTTPException(status_code=400, detail="Category already exists")
    
    # Ensure ID is not sent
    category.id = None
    session.add(category)
    session.commit()
    session.refresh(category)
    
    # Log audit
    log_audit(
        session=session,
        user_id=current_user.id,
        action=AuditAction.CREATE,
        entity_type="category",
        entity_id=category.id,
        changes={"name": category.name}
    )
    
    return category

@router.put("/{category_id}", response_model=Category)
def update_category(
    category_id: int,
    category_data: Category,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Update a category (Admin only)"""
    if current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        raise HTTPException(status_code=403, detail="Not authorized to update categories")
    
    db_category = session.get(Category, category_id)
    if not db_category:
        raise HTTPException(status_code=404, detail="Category not found")
    
    # Update fields
    old_name = db_category.name
    db_category.name = category_data.name
    db_category.description = category_data.description
    
    session.add(db_category)
    session.commit()
    session.refresh(db_category)
    
    # Log audit
    log_audit(
        session=session,
        user_id=current_user.id,
        action=AuditAction.UPDATE,
        entity_type="category",
        entity_id=db_category.id,
        changes={"old_name": old_name, "new_name": db_category.name}
    )
    
    return db_category

@router.delete("/{category_id}")
def delete_category(
    category_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Delete a category (Admin only)"""
    if current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        raise HTTPException(status_code=403, detail="Not authorized to delete categories")
    
    db_category = session.get(Category, category_id)
    if not db_category:
        raise HTTPException(status_code=404, detail="Category not found")
    
    category_name = db_category.name
    session.delete(db_category)
    session.commit()
    
    # Log audit
    log_audit(
        session=session,
        user_id=current_user.id,
        action=AuditAction.DELETE,
        entity_type="category",
        entity_id=category_id,
        changes={"name": category_name}
    )
    
    return {"ok": True}
