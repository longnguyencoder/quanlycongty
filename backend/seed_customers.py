from sqlmodel import Session, create_engine, select
from models import Customer, User, UserRole
from database import DATABASE_URL
import os

# Create engine
engine = create_engine(DATABASE_URL)

def seed_customers():
    with Session(engine) as session:
        # Get a manager to assign the customers to
        manager = session.exec(select(User)).first()
        if not manager:
            print("No users found. Please run create_superadmin.py first.")
            return

        customers_data = [
            {"name": "Nguyễn Thị Lan", "phone": "0912345678", "address": "Quận 1, TP.HCM", "description": "Cần người giúp việc nhà lâu dài"},
            {"name": "Trần Văn Hùng", "phone": "0987654321", "address": "Quận 7, TP.HCM", "description": "Tìm người chăm sóc người già"},
            {"name": "Lê Thị Hồng", "phone": "0901234567", "address": "Quận Bình Thạnh, TP.HCM", "description": "Cần người nấu ăn gia đình"},
            {"name": "Phạm Minh Tuấn", "phone": "0933445566", "address": "Quận Tân Bình, TP.HCM", "description": "Cần thợ làm vườn định kỳ"},
            {"name": "Hoàng Anh Đức", "phone": "0944556677", "address": "Quận Cầu Giấy, Hà Nội", "description": "Tìm phụ bếp cho nhà hàng"},
            {"name": "Đặng Thu Hà", "phone": "0966778899", "address": "Quận Hoàn Kiếm, Hà Nội", "description": "Cần người chăm bé 6 tháng tuổi"},
            {"name": "Vũ Hải Đăng", "phone": "0977889900", "address": "Quận Hải Châu, Đà Nẵng", "description": "Cần tạp vụ văn phòng"},
            {"name": "Bùi Tuyết Mai", "phone": "0988990011", "address": "Quận Ninh Kiều, Cần Thơ", "description": "Tìm người chăm bệnh tại bệnh viện"},
            {"name": "Đỗ Gia Bảo", "phone": "0922334455", "address": "Quận Ngô Quyền, Hải Phòng", "description": "Cần người giúp việc theo giờ"},
            {"name": "Ngô Thanh Vân", "phone": "0911223344", "address": "Quận Thủ Đức, TP.HCM", "description": "Cần người dọn dẹp nhà sau xây dựng"}
        ]

        for data in customers_data:
            # Check if customer already exists (optional, let's just add)
            customer = Customer(
                name=data["name"],
                phone=data["phone"],
                address=data["address"],
                description=data["description"],
                user_id=manager.id
            )
            session.add(customer)
        
        session.commit()
        print(f"Successfully added 10 customers assigned to manager: {manager.email}")

if __name__ == "__main__":
    seed_customers()
