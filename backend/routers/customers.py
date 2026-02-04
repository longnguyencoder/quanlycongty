from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from fastapi.responses import StreamingResponse
from sqlmodel import Session, select, func
from sqlalchemy.orm import joinedload, selectinload
import pandas as pd
import io
import time
import os
from database import get_session
from models import Customer, CustomerBase, User, UserRole, DepartmentType, Contract, Transaction
from auth import get_current_user, get_current_user_optional

router = APIRouter(prefix="/customers", tags=["customers"])

@router.get("/")
def read_customers(
    offset: int = 0,
    limit: int = 100,
    search: Optional[str] = None,
    manager_id: Optional[int] = Query(None),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    # Base query with eager loading of manager
    query = select(Customer).options(joinedload(Customer.manager))
    
    # Ownership filtering
    if current_user.role in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        pass
    elif current_user.department == DepartmentType.CUSTOMER:
        if current_user.role == UserRole.ADMIN:
             pass # Dept Head sees all
        else:
             # Staff sees only theirs
             query = query.where(Customer.user_id == current_user.id)
    else:
        # Laborer Dept or Guest -> No Access
        return {"items": [], "total": 0, "offset": offset, "limit": limit}

    # Admin filter by specific manager
    if manager_id:
        query = query.where(Customer.user_id == manager_id)
    
    # Search filtering
    if search:
        search_filter = (
            Customer.name.ilike(f"%{search}%") | 
            Customer.phone.ilike(f"%{search}%") | 
            Customer.address.ilike(f"%{search}%")
        )
        query = query.where(search_filter)

    # Count matching records (efficiently)
    count_query = select(func.count()).select_from(query.subquery())
    total = session.exec(count_query).one()

    # Apply sorting and pagination
    customers = session.exec(query.order_by(Customer.id.desc()).offset(offset).limit(limit)).all()
    
    # Manually construct response with manager info
    items_with_manager = []
    for customer in customers:
        customer_dict = customer.dict()
        if customer.manager:
            customer_dict['manager'] = {
                'id': customer.manager.id,
                'email': customer.manager.email,
                'full_name': customer.manager.full_name,
                'phone': customer.manager.phone,
                'address': customer.manager.address,
                'role': customer.manager.role
            }
        else:
            customer_dict['manager'] = None
        items_with_manager.append(customer_dict)
    
    return {
        "items": items_with_manager,
        "total": total,
        "offset": offset,
        "limit": limit
    }

@router.post("/", response_model=Customer)
def create_customer(
    customer: CustomerBase,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    db_customer = Customer.from_orm(customer)
    
    # Permission Check
    if current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        if current_user.department != DepartmentType.CUSTOMER:
             raise HTTPException(status_code=403, detail="Not authorized (Wrong Department)")
             
    # If admin provides user_id, use it. Otherwise, use current_user.id
    if current_user.role in [UserRole.SUPER_ADMIN, UserRole.ADMIN] and customer.user_id:
        db_customer.user_id = customer.user_id
    else:
        db_customer.user_id = current_user.id
        
    session.add(db_customer)
    session.commit()
    session.refresh(db_customer)
    session.refresh(db_customer)
    return db_customer

@router.get("/options")
def get_customer_options(
    search: Optional[str] = None,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """
    Get minimal customer list for dropdowns (Available to all authenticated users)
    """
    # Join with User model for manager info
    query = select(Customer.id, Customer.name, Customer.phone, User.full_name.label("manager_name"))\
        .outerjoin(User, Customer.user_id == User.id)
        
    if search:
        query = query.where(Customer.name.ilike(f"%{search}%") | Customer.phone.ilike(f"%{search}%"))
        
    results = session.exec(query.limit(1000)).all()
    # Return list of dicts
    return [{"id": r.id, "name": r.name, "phone": r.phone, "manager_name": r.manager_name} for r in results]

@router.get("/export")
def export_customers(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Export all customers to Excel"""
    try:
        # Query based on permissions (same as read_customers)
        query = select(Customer).options(selectinload(Customer.manager))
        
        if current_user.role in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
            pass
        elif current_user.department == DepartmentType.CUSTOMER:
            query = query.where(Customer.user_id == current_user.id)
        else:
            raise HTTPException(status_code=403, detail="Không có quyền xuất dữ liệu")
            
        customers = session.exec(query).unique().all()
        
        # Prepare data
        data = []
        for c in customers:
            data.append({
                "ID": str(c.id),
                "Tên khách hàng": str(c.name) if c.name else "",
                "Số điện thoại": str(c.phone) if c.phone else "",
                "Địa chỉ": str(c.address) if c.address else "",
                "Nhu cầu & Ghi chú": str(c.description) if c.description else "",
                "Lịch sử tương tác": str(c.history) if c.history else "",
                "Người phụ trách": c.manager.full_name if c.manager else "N/A"
            })
            
        if not data:
            df = pd.DataFrame(columns=["ID", "Tên khách hàng", "Số điện thoại", "Địa chỉ", "Nhu cầu & Ghi chú", "Lịch sử tương tác", "Người phụ trách"])
        else:
            df = pd.DataFrame(data)
            
        output = io.BytesIO()
        with pd.ExcelWriter(output, engine='openpyxl') as writer:
            df.to_excel(writer, index=False, sheet_name='Danh sách khách hàng')
        
        output.seek(0)
        
        headers = {
            'Content-Disposition': 'attachment; filename="danh_sach_khach_hang.xlsx"',
            'Access-Control-Expose-Headers': 'Content-Disposition'
        }
        return StreamingResponse(output, headers=headers, media_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    except Exception as e:
        import traceback
        print(f"EXPORT ERROR: {traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Lỗi khi xuất dữ liệu: {str(e)}")

@router.post("/import")
async def import_customers(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Import customers from Excel"""
    if current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        raise HTTPException(status_code=403, detail="Bạn không có quyền thực hiện hành động này")
        
    try:
        contents = await file.read()
        df = pd.read_excel(io.BytesIO(contents))
        
        if df.empty:
            return {"message": "File Excel trống"}
            
        new_count = 0
        update_count = 0
        
        column_mapping = {
            "ID": "id",
            "Tên khách hàng": "name", "Tên": "name", "Khách hàng": "name",
            "Số điện thoại": "phone", "SĐT": "phone",
            "Địa chỉ": "address",
            "Nhu cầu & Ghi chú": "description", "Ghi chú": "description", "Mô tả": "description",
            "Lịch sử tương tác": "history", "Lịch sử": "history"
        }
        
        for _, row in df.iterrows():
            row_dict = row.to_dict()
            mapped_data = {}
            
            for vi_col, en_field in column_mapping.items():
                found_col = next((c for c in row_dict.keys() if str(c).strip().lower() == vi_col.lower()), None)
                if found_col:
                    val = row_dict[found_col]
                    if not pd.isna(val):
                        if en_field == 'phone':
                            phone_str = str(val).split('.')[0].strip()
                            if not phone_str.startswith('0') and len(phone_str) == 9:
                                phone_str = '0' + phone_str
                            mapped_data[en_field] = phone_str
                        else:
                            mapped_data[en_field] = str(val).strip()
            
            if not mapped_data.get('name'):
                continue
                
            db_customer = None
            id_val = None
            for k, v in row_dict.items():
                if str(k).strip().upper() == "ID" and not pd.isna(v):
                    try: id_val = int(float(v))
                    except: pass
                    break
            
            if id_val:
                db_customer = session.get(Customer, id_val)
                
            phone_val = mapped_data.get('phone')
            if not db_customer and phone_val:
                db_customer = session.exec(select(Customer).where(Customer.phone == phone_val)).first()
                
            if db_customer:
                for k, v in mapped_data.items():
                    setattr(db_customer, k, v)
                session.add(db_customer)
                update_count += 1
            else:
                if "id" in mapped_data: del mapped_data["id"]
                new_cust = Customer(**mapped_data)
                new_cust.user_id = current_user.id
                session.add(new_cust)
                new_count += 1
                
        session.commit()
        return {"message": f"Nhập thành công: {new_count} thêm mới, {update_count} cập nhật."}
    except Exception as e:
        session.rollback()
        import traceback
        print(f"IMPORT ERROR DETAIL:\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Lỗi khi nhập dữ liệu: {str(e)}")

@router.get("/{customer_id}", response_model=Customer)
def read_customer(
    customer_id: int,
    current_user: Optional[User] = Depends(get_current_user_optional),
    session: Session = Depends(get_session)
):
    customer = session.exec(select(Customer).where(Customer.id == customer_id).options(joinedload(Customer.manager))).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
        
    # Public access allowed.
    # We rely on frontend/other logic to hide sensitive info if user is not logged in or authorized.
    
    return customer

@router.put("/{customer_id}", response_model=Customer)
def update_customer(
    customer_id: int,
    customer_data: CustomerBase,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    customer = session.get(Customer, customer_id)
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
        
    if current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        if current_user.department != DepartmentType.CUSTOMER:
             raise HTTPException(status_code=403, detail="Not authorized (Wrong Department)")
        if current_user.role == UserRole.USER and customer.user_id != current_user.id:
             raise HTTPException(status_code=403, detail="Not authorized")
    
    customer_dict = customer_data.dict(exclude_unset=True)
    for key, value in customer_dict.items():
        # Only admins can change ownership
        if key == 'user_id' and current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
            continue
        setattr(customer, key, value)
        
    session.add(customer)
    session.commit()
    session.refresh(customer)
    return customer
    
@router.delete("/{customer_id}")
def delete_customer(
    customer_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    customer = session.get(Customer, customer_id)
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
        
    if current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        if current_user.department != DepartmentType.CUSTOMER:
             raise HTTPException(status_code=403, detail="Not authorized (Wrong Department)")
    if current_user.role == UserRole.USER and customer.user_id != current_user.id:
             raise HTTPException(status_code=403, detail="Not authorized")
        
    # Dependency check: Contracts
    contract_count = session.exec(select(func.count()).select_from(Contract).where(Contract.customer_id == customer_id)).one()
    if contract_count > 0:
        raise HTTPException(
            status_code=400, 
            detail=f"Không thể xóa khách hàng vì hiện đang có {contract_count} hợp đồng liên quan. Vui lòng xóa hợp đồng trước."
        )
        
    # Dependency check: Transactions
    txn_count = session.exec(select(func.count()).select_from(Transaction).where(Transaction.customer_id == customer_id)).one()
    if txn_count > 0:
        raise HTTPException(
            status_code=400, 
            detail=f"Không thể xóa khách hàng vì hiện đang có {txn_count} giao dịch tài chính liên quan. Vui lòng xóa giao dịch trước."
        )
        
    session.delete(customer)
    session.commit()
    return {"ok": True}

