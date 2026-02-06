from typing import Optional, List
from datetime import datetime
from sqlmodel import Field, SQLModel, Relationship, String
from enum import Enum

class UserRole(str, Enum):
    SUPER_ADMIN = "SUPER_ADMIN"
    ADMIN = "ADMIN"
    USER = "USER"

class LaborerStatus(str, Enum):
    AVAILABLE = "AVAILABLE"
    WORKING = "WORKING"
    SCHEDULED = "SCHEDULED"
    LEAVE = "LEAVE"
    UNKNOWN = "UNKNOWN"

class ContractStatus(str, Enum):
    ACTIVE = "ACTIVE"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"

class ContractSubType(str, Enum):
    NEW = "NEW"                    # Hợp đồng mới
    REPLACEMENT = "REPLACEMENT"    # Hợp đồng đổi
    RETENTION = "RETENTION"        # Hợp đồng bảo lưu

class ContractCategory(str, Enum):
    THREE_PARTY = "THREE_PARTY"          # Hợp đồng 3 bên
    BILINGUAL = "BILINGUAL"              # Hợp đồng song ngữ
    REGULAR = "REGULAR"                  # Hợp đồng thường xuyên
    TWO_PARTY = "TWO_PARTY"              # Hợp đồng 2 bên

class ContractDuration(str, Enum):
    ONE_DAY = "ONE_DAY"                      # 1 ngày - 0 lần đổi
    THIRTY_DAYS = "THIRTY_DAYS"              # 30 ngày - 3 lần đổi
    FORTY_FIVE_DAYS = "FORTY_FIVE_DAYS"      # 45 ngày - 4 lần đổi
    NINETY_DAYS = "NINETY_DAYS"              # 90 ngày - 5 lần đổi

class DepartmentType(str, Enum):
    LABORER = "LABORER"
    CUSTOMER = "CUSTOMER"

class UserBase(SQLModel):
    email: str = Field(unique=True, index=True)
    full_name: str
    phone: str
    address: Optional[str] = None
    role: UserRole = Field(default=UserRole.USER)
    department: Optional[DepartmentType] = Field(default=None)

class User(UserBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    hashed_password: str
    
    laborers: List["Laborer"] = Relationship(back_populates="manager")

# Public user model without password
class UserPublic(SQLModel):
    id: int
    email: str
    full_name: str
    phone: str
    address: Optional[str] = None
    role: UserRole
    department: Optional[DepartmentType] = None

class LaborerBase(SQLModel):
    name: str
    birth_date: Optional[str] = None # New field replacing age
    age: Optional[int] = None # Deprecated but kept for compatibility
    phone: Optional[str] = None
    address: Optional[str] = None
    gender: Optional[str] = None
    
    # New Fields for Contract
    id_card_number: Optional[str] = None
    id_card_date: Optional[str] = None # String for simplicity, or Date
    id_card_place: Optional[str] = None
    hometown: Optional[str] = None
    
    skills: Optional[str] = None
    daily_rate: float = Field(default=0.0)
    image: Optional[str] = None
    experience: Optional[str] = None
    status: LaborerStatus = Field(default=LaborerStatus.AVAILABLE)
    relative_phone: Optional[str] = None
    description: Optional[str] = None
    categories: Optional[str] = None # Comma-separated categories
    manager_id: Optional[int] = Field(default=None, foreign_key="user.id")

class Laborer(LaborerBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    
    manager: Optional[User] = Relationship(back_populates="laborers", sa_relationship_kwargs={"lazy": "selectin"})
    contracts: List["Contract"] = Relationship(back_populates="laborer")
    photos: List["LaborerPhoto"] = Relationship(back_populates="laborer", sa_relationship_kwargs={"cascade": "all, delete-orphan", "lazy": "selectin"})

class LaborerPhoto(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    laborer_id: int = Field(foreign_key="laborer.id")
    url: str
    created_at: datetime = Field(default_factory=datetime.utcnow)
    
    laborer: Laborer = Relationship(back_populates="photos")

# Response model with manager info and photos
class LaborerWithManager(LaborerBase):
    id: int
    manager: Optional[UserPublic] = None
    photos: List[LaborerPhoto] = []

class CustomerBase(SQLModel):
    name: str
    phone: str
    address: str
    description: Optional[str] = None
    history: Optional[str] = None # Or JSON field if needed
    user_id: Optional[int] = Field(default=None, foreign_key="user.id") # Moved to base

class Customer(CustomerBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    
    manager: Optional[User] = Relationship(sa_relationship_kwargs={"lazy": "selectin"}) # Added relationship to User
    contracts: List["Contract"] = Relationship(back_populates="customer")

# Response model with manager info
class CustomerWithManager(CustomerBase):
    id: int
    manager: Optional[UserPublic] = None

class InvoiceStatus(str, Enum):
    UNPAID = "UNPAID"
    PAID = "PAID"
    CANCELLED = "CANCELLED"

class ContractType(str, Enum):
    CUSTOMER = "CUSTOMER"
    LABORER = "LABORER"

class ContractBase(SQLModel):
    code: str = Field(index=True, unique=True)
    name: str
    type: ContractType = Field(default=ContractType.CUSTOMER)
    
    laborer_id: Optional[int] = Field(default=None, foreign_key="laborer.id")
    customer_id: Optional[int] = Field(default=None, foreign_key="customer.id")
    created_by: Optional[int] = Field(default=None, foreign_key="user.id")
    
    start_date: datetime
    end_date: Optional[datetime] = None
    value: float
    terms: Optional[str] = None
    file_path: Optional[str] = None
    status: ContractStatus = Field(default=ContractStatus.ACTIVE)
    contract_date: Optional[datetime] = None  # Ngày ký hợp đồng (user input)
    created_at: datetime = Field(default_factory=datetime.utcnow)  # Ngày tạo trong hệ thống
    
    # New fields for contract management system
    sub_type: ContractSubType = Field(default=ContractSubType.NEW)
    category: Optional[ContractCategory] = None
    duration: Optional[ContractDuration] = None
    
    # For replacement/retention contracts
    parent_contract_id: Optional[int] = Field(default=None, foreign_key="contract.id")
    
    # Replacement tracking
    max_replacements: int = Field(default=0)  # Số lần đổi tối đa
    replacement_count: int = Field(default=0)  # Số lần đã đổi
    
    # Retention tracking
    retention_deadline: Optional[datetime] = None  # Hạn cuối bảo lưu (ngày bảo lưu + 30 ngày)
    
    # Denormalized phone fields for quick access
    customer_phone: Optional[str] = None
    laborer_phone: Optional[str] = None
    
    # Detailed contract info for Word templates
    job_description: Optional[str] = None
    working_time: Optional[str] = None
    salary: Optional[str] = None

class ContractPublic(ContractBase):
    id: int
    total_paid: float = 0.0
    remaining_balance: float = 0.0
    laborer_name: Optional[str] = None
    customer_name: Optional[str] = None
    creator_name: Optional[str] = None
    days_remaining: Optional[int] = None  # Số ngày còn hiệu lực
    replacements_remaining: Optional[int] = None  # Số lần đổi còn lại

class Contract(ContractBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    
    laborer: Optional[Laborer] = Relationship(back_populates="contracts")
    customer: Optional[Customer] = Relationship(back_populates="contracts")
    invoices: List["Invoice"] = Relationship(back_populates="contract")
    transactions: List["Transaction"] = Relationship(back_populates="contract")
    creator: Optional[User] = Relationship()

class InvoiceBase(SQLModel):
    contract_id: int = Field(foreign_key="contract.id")
    amount: float
    issue_date: datetime = Field(default_factory=datetime.utcnow)
    status: InvoiceStatus = Field(default=InvoiceStatus.UNPAID)
    created_by: Optional[int] = Field(default=None, foreign_key="user.id")

class InvoicePublic(InvoiceBase):
    id: int
    creator_name: Optional[str] = None

class Invoice(InvoiceBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    
    contract: Contract = Relationship(back_populates="invoices")
    transactions: List["Transaction"] = Relationship(back_populates="invoice")
    creator: Optional[User] = Relationship()

class TransactionBase(SQLModel):
    contract_id: Optional[int] = Field(default=None, foreign_key="contract.id")
    invoice_id: Optional[int] = Field(default=None, foreign_key="invoice.id")
    # We can link custom to transaction easily via contract, but explicit link might be useful
    customer_id: int = Field(foreign_key="customer.id")
    amount: float
    transaction_date: datetime = Field(default_factory=datetime.utcnow)
    description: Optional[str] = None

class Transaction(TransactionBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    
    contract: Optional[Contract] = Relationship(back_populates="transactions")
    invoice: Optional[Invoice] = Relationship(back_populates="transactions")

class PasswordReset(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    email: str = Field(index=True)
    otp: str
    expires_at: datetime
    used: bool = Field(default=False)

class AuditAction(str, Enum):
    CREATE = "CREATE"
    UPDATE = "UPDATE"
    DELETE = "DELETE"
    LOGIN = "LOGIN"
    LOGOUT = "LOGOUT"

class AuditLog(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id")
    action: AuditAction
    entity_type: str  # "contract", "customer", "laborer", "user", etc.
    entity_id: Optional[int] = None
    changes: Optional[str] = None  # JSON string of changes
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)

class ChatRoom(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: Optional[str] = None  # Null for 1-1 chats
    is_group: bool = Field(default=False)
    created_by: int = Field(foreign_key="user.id")
    created_at: datetime = Field(default_factory=datetime.utcnow)

class ChatMember(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    room_id: int = Field(foreign_key="chatroom.id")
    user_id: int = Field(foreign_key="user.id")
    joined_at: datetime = Field(default_factory=datetime.utcnow)
    last_read_at: Optional[datetime] = None

class ChatMessage(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    room_id: int = Field(foreign_key="chatroom.id")
    user_id: int = Field(foreign_key="user.id")
    message: str
    file_url: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    edited_at: Optional[datetime] = None

class Category(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str = Field(unique=True, index=True)
    description: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)

class Notification(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    title: str
    message: str
    type: str = Field(default="info") # info, warning, error, success
    is_read: bool = Field(default=False)
    link: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)


class ContractTemplate(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str
    filename: str
    category: Optional[ContractCategory] = Field(default=None)
    uploaded_by: int = Field(foreign_key="user.id")
    created_at: datetime = Field(default_factory=datetime.utcnow)


# Office Event Management
class EventType(str, Enum):
    LEAVE = "LEAVE"                    # Nghỉ phép
    SICK_LEAVE = "SICK_LEAVE"          # Nghỉ ốm  
    BUSINESS_TRIP = "BUSINESS_TRIP"    # Công tác
    REMOTE_WORK = "REMOTE_WORK"        # Làm từ xa
    TRAINING = "TRAINING"              # Đào tạo
    PARTY = "PARTY"                    # Tiệc / Liên hoan
    MEETING = "MEETING"                # Họp
    OTHER = "OTHER"                    # Khác

class EventStatus(str, Enum):
    PENDING = "PENDING"      # Chờ duyệt
    APPROVED = "APPROVED"    # Đã duyệt
    REJECTED = "REJECTED"    # Từ chối
    CANCELLED = "CANCELLED"  # Đã hủy

class OfficeEventBase(SQLModel):
    title: str
    event_type: EventType
    description: Optional[str] = None
    start_date: datetime
    end_date: datetime
    attachment_url: Optional[str] = None

class EventParticipant(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    event_id: int = Field(foreign_key="officeevent.id")
    user_id: int = Field(foreign_key="user.id")
    status: EventStatus = Field(default=EventStatus.PENDING)
    notes: Optional[str] = None
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    
    user: Optional[User] = Relationship(sa_relationship_kwargs={"lazy": "selectin"})
    event: Optional["OfficeEvent"] = Relationship(back_populates="participants")

class OfficeEvent(OfficeEventBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    created_by: int = Field(foreign_key="user.id")
    approved_by: Optional[int] = Field(default=None, foreign_key="user.id")
    status: EventStatus = Field(default=EventStatus.PENDING)
    admin_note: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: Optional[datetime] = None
    approved_at: Optional[datetime] = None
    
    creator: Optional[User] = Relationship(sa_relationship_kwargs={"foreign_keys": "[OfficeEvent.created_by]", "lazy": "selectin"})
    approver: Optional[User] = Relationship(sa_relationship_kwargs={"foreign_keys": "[OfficeEvent.approved_by]", "lazy": "selectin"})
    participants: List["EventParticipant"] = Relationship(back_populates="event", sa_relationship_kwargs={"lazy": "selectin", "cascade": "all, delete-orphan"})

class OfficeEventPublic(OfficeEventBase):
    id: int
    status: EventStatus
    created_by: int
    creator_name: Optional[str] = None
    approved_by: Optional[int] = None
    approver_name: Optional[str] = None
    admin_note: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    approved_at: Optional[datetime] = None
    participant_info: Optional[List[dict]] = None


