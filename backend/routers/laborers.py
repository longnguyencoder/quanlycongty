from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
import shutil
import os
import time
from sqlmodel import Session, select, func
from sqlalchemy.orm import joinedload, selectinload
from database import get_session
from models import Laborer, LaborerBase, LaborerStatus, User, UserRole, DepartmentType
from auth import get_current_user, get_current_user_optional
import pandas as pd
import io
import zipfile
from fastapi.responses import StreamingResponse
from sqlalchemy import or_

router = APIRouter(prefix="/laborers", tags=["laborers"])

@router.get("/")
def read_laborers(
    offset: int = 0,
    limit: int = 100,
    search: Optional[str] = None,
    min_age: Optional[int] = Query(None),
    max_age: Optional[int] = Query(None),
    gender: Optional[str] = Query(None),
    min_rate: Optional[float] = Query(None),
    max_rate: Optional[float] = Query(None),
    status: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    manager_id: Optional[int] = Query(None),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):

    # Start with a base query that will accumulate all filters except the final status filter
    base_filtered_query = select(Laborer).options(joinedload(Laborer.manager), joinedload(Laborer.photos))

    # --- PERMISSION CHECK ---
    if current_user.role in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        # Admins see all
        pass
    elif current_user.department == DepartmentType.LABORER:
        if current_user.role == UserRole.ADMIN: # Department Head
            # Sees all laborers (can filter by manager_id if passed in params)
            pass
        else: # Staff/User
            # Only sees their own laborers
            base_filtered_query = base_filtered_query.where(Laborer.manager_id == current_user.id)
    else:
        # Customer Dept or Guests -> NO ACCESS to details
        return {"items": [], "total": 0, "total_available": 0, "limit": limit, "offset": offset}

    # Apply manager_id filter if strictly requested (e.g. by Admin filtering a specific staff)
    if manager_id:
        base_filtered_query = base_filtered_query.where(Laborer.manager_id == manager_id)

    if category:
        base_filtered_query = base_filtered_query.where(Laborer.categories.contains(category))

    if search:
        search_filter = (
            Laborer.name.ilike(f"%{search}%") |
            Laborer.skills.ilike(f"%{search}%") |
            Laborer.address.ilike(f"%{search}%") |
            Laborer.phone.ilike(f"%{search}%")
        )
        base_filtered_query = base_filtered_query.where(search_filter)

    # Age filters deprecated - kept for backward compatibility but not functional
    # if min_age is not None:
    #     base_filtered_query = base_filtered_query.where(Laborer.age >= min_age)
    # if max_age is not None:
    #     base_filtered_query = base_filtered_query.where(Laborer.age <= max_age)
    if gender:
        base_filtered_query = base_filtered_query.where(Laborer.gender == gender)
    if min_rate is not None:
        base_filtered_query = base_filtered_query.where(Laborer.daily_rate >= min_rate)
    if max_rate is not None:
        base_filtered_query = base_filtered_query.where(Laborer.daily_rate <= max_rate)

    available_query = select(func.count()).select_from(base_filtered_query.where(Laborer.status == LaborerStatus.AVAILABLE.value))
    total_available = session.exec(available_query).one()

    query_for_results = base_filtered_query
    if status:
        query_for_results = query_for_results.where(Laborer.status == status)

    total_query = select(func.count()).select_from(query_for_results)
    total = session.exec(total_query).one()

    laborers = session.exec(query_for_results.order_by(Laborer.id.desc()).offset(offset).limit(limit)).unique().all()

    # Manually construct response with manager info and photos
    items_with_manager = []
    for laborer in laborers:
        laborer_dict = laborer.dict()
        laborer_dict['photos'] = [p.dict() for p in laborer.photos]
        if laborer.manager:
            laborer_dict['manager'] = {
                'id': laborer.manager.id,
                'email': laborer.manager.email,
                'full_name': laborer.manager.full_name,
                'phone': laborer.manager.phone,
                'address': laborer.manager.address,
                'role': laborer.manager.role
            }
        else:
            laborer_dict['manager'] = None
        items_with_manager.append(laborer_dict)

    return {
        "items": items_with_manager,
        "total": total,
        "total_available": total_available,
        "limit": limit,
        "offset": offset
    }

@router.post("/", response_model=Laborer)
def create_laborer(
    laborer: LaborerBase,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    # Permission Check
    if current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        if current_user.department != DepartmentType.LABORER:
             raise HTTPException(status_code=403, detail="Not authorized (Wrong Department)")
             
    db_laborer = Laborer.from_orm(laborer)
    if current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN] or not db_laborer.manager_id:
        db_laborer.manager_id = current_user.id
    session.add(db_laborer)
    session.commit()
    session.refresh(db_laborer)
    return db_laborer

@router.get("/export")
def export_laborers(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Export all laborers to Excel"""
    try:
        # Query all laborers
        query = select(Laborer).options(selectinload(Laborer.manager))
        
        # If not admin, only export owned laborers
        if current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
            query = query.where(Laborer.manager_id == current_user.id)
            
        laborers = session.exec(query).unique().all()
        
        # Prepare data for DataFrame
        data = []
        for l in laborers:
            # Clean up birth date (remove time if exists)
            bdate = str(l.birth_date) if l.birth_date else ""
            if " " in bdate:
                bdate = bdate.split(" ")[0]
                
            data.append({
                "ID": str(l.id),
                "Họ tên": str(l.name) if l.name else "",
                "Ngày sinh": bdate,
                "Giới tính": str(l.gender) if l.gender else "",
                "SĐT": str(l.phone) if l.phone else "",
                "Địa chỉ": str(l.address) if l.address else "",
                "Lĩnh vực": str(l.categories) if l.categories else "",
                "Kỹ năng": str(l.skills) if l.skills else "",
                "Kinh nghiệm": str(l.experience) if l.experience else "",
                "Lương ngày": float(l.daily_rate) if l.daily_rate else 0.0,
                "SĐT người thân": str(l.relative_phone) if l.relative_phone else "",
                "Mô tả": str(l.description) if l.description else "",
                "Số CCCD": str(l.id_card_number) if l.id_card_number else "",
                "Ngày cấp": str(l.id_card_date) if l.id_card_date else "",
                "Nơi cấp": str(l.id_card_place) if l.id_card_place else "",
                "Nguyên quán": str(l.hometown) if l.hometown else "",
                "Trạng thái": {
                    LaborerStatus.AVAILABLE: "Sẵn sàng",
                    LaborerStatus.WORKING: "Đang làm việc",
                    LaborerStatus.SCHEDULED: "Đã đặt lịch",
                    LaborerStatus.LEAVE: "Nghỉ việc",
                    LaborerStatus.UNKNOWN: "Không xác định"
                }.get(l.status, "Không xác định"),
                "Người phụ trách": l.manager.full_name if l.manager else "N/A"
            })
        
        if not data:
            # Return empty excel with headers if no data
            df = pd.DataFrame(columns=["ID", "Họ tên", "Ngày sinh", "Giới tính", "SĐT", "Địa chỉ", "Lĩnh vực", "Kỹ năng", "Kinh nghiệm", "Lương ngày", "Số CCCD", "Ngày cấp", "Nơi cấp", "Nguyên quán", "SĐT người thân", "Mô tả", "Trạng thái", "Người phụ trách"])
        else:
            df = pd.DataFrame(data)
        
        # Create Excel in memory
        output = io.BytesIO()
        with pd.ExcelWriter(output, engine='openpyxl') as writer:
            df.to_excel(writer, index=False, sheet_name='Danh sách lao động')
        
        output.seek(0)
        
        headers = {
            'Content-Disposition': 'attachment; filename="danh_sach_lao_dong.xlsx"',
            'Access-Control-Expose-Headers': 'Content-Disposition' # Important for some frontend libs
        }
        return StreamingResponse(output, headers=headers, media_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    except Exception as e:
        print(f"EXPORT ERROR: {str(e)}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Lỗi khi xuất dữ liệu: {str(e)}")

@router.get("/backup-images")
def backup_laborer_images(
    current_user: User = Depends(get_current_user)
):
    """Backup all laborer images into a ZIP archive"""
    if current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        raise HTTPException(status_code=403, detail="Bạn không có quyền thực hiện hành động này")
    
    try:
        static_dir = "static/images"
        if not os.path.exists(static_dir):
            raise HTTPException(status_code=404, detail="Thư mục hình ảnh không tồn tại")
            
        # Create ZIP in memory
        output = io.BytesIO()
        with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as zip_file:
            for root, dirs, files in os.walk(static_dir):
                for file in files:
                    file_path = os.path.join(root, file)
                    arcname = os.path.relpath(file_path, static_dir)
                    zip_file.write(file_path, arcname)
        
        output.seek(0)
        
        headers = {
            'Content-Disposition': 'attachment; filename="sao_luu_hinh_anh_lao_dong.zip"',
            'Access-Control-Expose-Headers': 'Content-Disposition'
        }
        return StreamingResponse(output, headers=headers, media_type='application/x-zip-compressed')
    except Exception as e:
        print(f"BACKUP IMAGES ERROR: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Lỗi khi sao lưu hình ảnh: {str(e)}")

@router.post("/import")
async def import_laborers(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    """Import laborers from Excel"""
    if current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        raise HTTPException(status_code=403, detail="Bạn không có quyền thực hiện hành động này")
    
    try:
        # Read Excel
        contents = await file.read()
        try:
            df = pd.read_excel(io.BytesIO(contents))
        except Exception as read_err:
            raise HTTPException(status_code=400, detail=f"Không thể đọc file Excel. Đảm bảo file đúng định dạng: {str(read_err)}")

        if df.empty:
            return {"message": "File Excel trống"}

        new_count = 0
        update_count = 0
        
        # Mapping Vietnamese columns to English fields
        column_mapping = {
            "ID": "skip", # Skip ID in mapped_data, handled separately for lookup
            "Họ tên": "name", "Tên": "name",
            "Ngày sinh": "birth_date",
            "Giới tính": "gender",
            "SĐT": "phone", "Số điện thoại": "phone",
            "Địa chỉ": "address",
            "Lĩnh vực": "categories",
            "Kỹ năng": "skills",
            "Kinh nghiệm": "experience",
            "Lương ngày": "daily_rate", "Lương": "daily_rate",
            "SĐT người thân": "relative_phone",
            "Mô tả": "description",
            "Trạng thái": "status",
            "Số CCCD": "id_card_number",
            "Ngày cấp": "id_card_date",
            "Nơi cấp": "id_card_place",
            "Nguyên quán": "hometown",
            "Người phụ trách": "manager_name"
        }

        for _, row in df.iterrows():
            row_dict = row.to_dict()
            mapped_data = {}
            
            # Use mapping to build model data
            for vi_col, en_field in column_mapping.items():
                # Find matching column (case-insensitive and strip spaces)
                found_col = next((c for c in row_dict.keys() if str(c).strip().lower() == vi_col.lower()), None)
                if found_col:
                    val = row_dict[found_col]
                    if not pd.isna(val):
                        # Data Type Conversions
                        if en_field == 'birth_date':
                            mapped_data[en_field] = str(val).strip()
                        elif en_field == 'daily_rate':
                            try: mapped_data[en_field] = float(val)
                            except: pass
                        elif en_field == 'phone':
                            # Handle Excel reading phone as float (e.g., 901234567.0)
                            phone_str = str(val).split('.')[0].strip()
                            if not phone_str.startswith('0') and len(phone_str) == 9:
                                phone_str = '0' + phone_str
                            mapped_data[en_field] = phone_str
                        elif en_field == 'status':
                            status_str = str(val).strip().lower()
                            if any(x in status_str for x in ['sẵn', 'available', 'trống']):
                                mapped_data[en_field] = LaborerStatus.AVAILABLE
                            elif any(x in status_str for x in ['đang làm', 'working', 'bận']):
                                mapped_data[en_field] = LaborerStatus.WORKING
                            elif any(x in status_str for x in ['lịch', 'scheduled']):
                                mapped_data[en_field] = LaborerStatus.SCHEDULED
                            elif any(x in status_str for x in ['nghỉ', 'leave', 'thôi']):
                                mapped_data[en_field] = LaborerStatus.LEAVE
                            else:
                                mapped_data[en_field] = LaborerStatus.UNKNOWN
                        elif en_field == 'id_card_number':
                            # Handle Excel suffix .0
                            mapped_data[en_field] = str(val).split('.')[0].strip()
                        elif en_field == 'manager_name':
                            # Lookup manager by name
                            m_name = str(val).strip()
                            if m_name and m_name != 'N/A':
                                # Try to find user with this full name
                                manager = session.exec(select(User).where(User.full_name == m_name)).first()
                                if manager:
                                    mapped_data['manager_id'] = manager.id
                        elif en_field == 'skip':
                            pass
                        else:
                            mapped_data[en_field] = str(val).strip()

            # Skip if no name
            if not mapped_data.get('name'):
                continue

            # Check if laborer exists by ID or Phone
            db_laborer = None
            
            # Handle ID column
            id_val = None
            for k, v in row_dict.items():
                if str(k).strip().upper() == "ID" and not pd.isna(v):
                    try:
                        id_val = int(float(v))
                    except:
                        id_val = None
                    break
            
            if id_val:
                db_laborer = session.get(Laborer, id_val)
            
            # Fallback: match by phone if provided and not already matched by ID
            phone_val = mapped_data.get('phone')
            if not db_laborer and phone_val:
                clean_phone = str(phone_val).strip()
                if clean_phone and clean_phone not in ["None", "nan", "0", ""]:
                    db_laborer = session.exec(select(Laborer).where(Laborer.phone == clean_phone)).first()

            if db_laborer:
                # Update existing record
                for k, v in mapped_data.items():
                    if v is not None:
                        setattr(db_laborer, k, v)
                session.add(db_laborer)
                update_count += 1
            else:
                # Create NEW record
                if "id" in mapped_data: del mapped_data["id"]
                
                # Double check phone uniqueness before creating new
                if phone_val:
                    existing = session.exec(select(Laborer).where(Laborer.phone == str(phone_val))).first()
                    if existing:
                        for k, v in mapped_data.items():
                            setattr(existing, k, v)
                        session.add(existing)
                        update_count += 1
                        continue

                new_laborer = Laborer(**mapped_data)
                new_laborer.manager_id = current_user.id
                session.add(new_laborer)
                new_count += 1

        session.commit()
        return {"message": f"Nhập thành công: {new_count} thêm mới, {update_count} cập nhật."}
    except Exception as e:
        session.rollback()
        import traceback
        error_detail = traceback.format_exc()
        print(f"IMPORT ERROR DETAIL:\n{error_detail}")
        raise HTTPException(status_code=500, detail=f"Lỗi khi nhập dữ liệu: {str(e)}. Xem logs server để biết chi tiết.")

@router.get("/options")
def get_laborer_options(
    search: Optional[str] = None,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """
    Get minimal laborer list for dropdowns (Available to all authenticated users)
    """
    # No permission block here - needed for Contract creation by Customer Dept
    # Join with User table to get Manager name
    query = select(Laborer.id, Laborer.name, Laborer.status, User.full_name.label("manager_name"))\
        .outerjoin(User, Laborer.manager_id == User.id)
    if search:
        query = query.where(Laborer.name.ilike(f"%{search}%"))
        
    results = session.exec(query.limit(1000)).all()
    return [{"id": r.id, "name": r.name, "status": r.status, "manager_name": r.manager_name} for r in results]

# Duplicate models import fix: 
from models import LaborerPhoto, LaborerWithManager

@router.post("/{laborer_id}/upload-photos")
async def upload_laborer_photos(
    laborer_id: int,
    files: List[UploadFile] = File(...),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    laborer = session.get(Laborer, laborer_id)
    if not laborer:
        raise HTTPException(status_code=404, detail="Laborer not found")
        
    if current_user.role != UserRole.SUPER_ADMIN and laborer.manager_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")
        
    os.makedirs("static/images", exist_ok=True)
    new_photos = []
    
    for file in files:
        file_extension = file.filename.split(".")[-1]
        filename = f"laborer_{laborer_id}_extra_{int(time.time()*1000)}_{os.urandom(4).hex()}.{file_extension}"
        file_path = f"static/images/{filename}"
        
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
            
        photo = LaborerPhoto(laborer_id=laborer_id, url=f"/static/images/{filename}")
        session.add(photo)
        new_photos.append(photo)
        
    session.commit()
    for p in new_photos:
        session.refresh(p)
    return new_photos

@router.delete("/photos/{photo_id}")
def delete_laborer_photo(
    photo_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    photo = session.get(LaborerPhoto, photo_id)
    if not photo:
        raise HTTPException(status_code=404, detail="Photo not found")
        
    laborer = session.get(Laborer, photo.laborer_id)
    if current_user.role != UserRole.SUPER_ADMIN and laborer.manager_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")

    # Optional: Delete file from disk
    try:
        if photo.url.startswith("/static/"):
            file_path = photo.url.lstrip("/")
            if os.path.exists(file_path):
                os.remove(file_path)
    except:
        pass

    session.delete(photo)
    session.commit()
    return {"ok": True}

@router.get("/{laborer_id}", response_model=LaborerWithManager)
def read_laborer(
    laborer_id: int,
    current_user: Optional[User] = Depends(get_current_user_optional),
    session: Session = Depends(get_session)
):
    laborer = session.exec(select(Laborer).options(joinedload(Laborer.manager), joinedload(Laborer.photos)).where(Laborer.id == laborer_id)).first()
    if not laborer:
        raise HTTPException(status_code=404, detail="Laborer not found")
    
    # If logged in, apply normal permission checks
    if current_user:
        if current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
            if current_user.department != DepartmentType.LABORER:
                 # Allowed if public or if department matches... 
                 # But wait, original logic was strict.
                 # If we want public access, we skip this check.
                 pass
            if current_user.role == UserRole.USER and laborer.manager_id != current_user.id:
                 # Users can only see their own?
                 # If we allow public access, then this restriction is moot for "viewing".
                 # But maybe we want to hide sensitive info if not owner?
                 # For now, following user request: "Guest can view". So logged in user should also be able to view.
                 pass
    
    # If not logged in (Guest), allow view.
    return laborer

# [Existing original endpoints stay below...]

@router.put("/{laborer_id}", response_model=Laborer)
def update_laborer(
    laborer_id: int,
    laborer_data: LaborerBase,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    laborer = session.get(Laborer, laborer_id)
    if not laborer:
        raise HTTPException(status_code=404, detail="Laborer not found")
        
    if current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        if current_user.department != DepartmentType.LABORER:
             raise HTTPException(status_code=403, detail="Not authorized (Wrong Department)")
             
        # If User, can only edit own
        if current_user.role == UserRole.USER and laborer.manager_id != current_user.id:
             raise HTTPException(status_code=403, detail="Not authorized to edit this laborer")
        # Admin of Laborer Dept can edit all in Dept
    
    laborer_dict = laborer_data.dict(exclude_unset=True)
    for key, value in laborer_dict.items():
        # Only admins can change ownership
        if key == 'manager_id' and current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
            continue
        setattr(laborer, key, value)
        
    session.add(laborer)
    session.commit()
    session.refresh(laborer)
    return laborer

@router.delete("/{laborer_id}")
def delete_laborer(
    laborer_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    laborer = session.get(Laborer, laborer_id)
    if not laborer:
        raise HTTPException(status_code=404, detail="Laborer not found")
        
    if current_user.role not in [UserRole.SUPER_ADMIN, UserRole.ADMIN]:
        if current_user.department != DepartmentType.LABORER:
             raise HTTPException(status_code=403, detail="Not authorized (Wrong Department)")
             
        if current_user.role == UserRole.USER and laborer.manager_id != current_user.id:
            raise HTTPException(status_code=403, detail="Not authorized to delete this laborer")

    session.delete(laborer)
    session.commit()
    return {"ok": True}

@router.post("/{laborer_id}/upload-image", response_model=Laborer)
async def upload_laborer_image(
    laborer_id: int,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    laborer = session.get(Laborer, laborer_id)
    if not laborer:
        raise HTTPException(status_code=404, detail="Laborer not found")
        
    if current_user.role != UserRole.SUPER_ADMIN and laborer.manager_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")
        
    os.makedirs("static/images", exist_ok=True)
    file_extension = file.filename.split(".")[-1]
    filename = f"laborer_{laborer_id}_{int(time.time())}.{file_extension}"
    file_path = f"static/images/{filename}"
    
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    laborer.image = f"/static/images/{filename}"
    session.add(laborer)
    session.commit()
    session.refresh(laborer)
    return laborer

@router.put("/{laborer_id}/assign", response_model=Laborer)
def assign_laborer(
    laborer_id: int,
    user_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session)
):
    if current_user.role != UserRole.SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Only SuperAdmin can assign laborers")
        
    laborer = session.get(Laborer, laborer_id)
    if not laborer:
        raise HTTPException(status_code=404, detail="Laborer not found")
        
    target_user = session.get(User, user_id)
    if not target_user:
        raise HTTPException(status_code=404, detail="Target user not found")
        
    laborer.manager_id = user_id
    session.add(laborer)
    session.commit()
    session.refresh(laborer)
    return laborer
