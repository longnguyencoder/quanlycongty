from sqlmodel import Session, select
from database import engine
from models import Laborer, LaborerStatus, User, UserRole
import random

def seed_laborers():
    names = [
        "Nguyễn Thị Hoa", "Trần Văn Hùng", "Lê Thị Lan", "Phạm Văn Minh", 
        "Hoàng Thị Mai", "Đặng Văn Nam", "Bùi Thị Tuyết", "Đỗ Văn Thắng",
        "Ngô Thị Bích", "Lý Văn Hoàng", "Vũ Thị Thúy", "Phan Văn Đức",
        "Trịnh Thị Liên", "Đinh Văn Bình", "Lâm Thị Cúc", "Đào Văn Hải",
        "Trương Thị Hồng", "Hà Văn Sơn", "Cao Thị Diệp", "Tô Văn Long"
    ]
    
    cities = ["Hà Nội", "Hồ Chí Minh", "Đà Nẵng", "Hải Phòng", "Cần Thơ"]
    skills_pool = ["Nấu ăn", "Dọn dẹp", "Trông trẻ", "Chăm người già", "Giặt ủi", "Đi chợ"]
    categories_pool = ["Chăm bé", "Chăm người già", "Chăm bệnh", "Giúp việc nhà", "Làm theo giờ", "Phụ bếp", "Làm vườn", "Tạp vụ", "Nấu ăn"]
    genders = ["Nữ", "Nam"]
    
    # Placeholder images for a professional look
    image_pool = [
        "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&h=400&fit=crop",
        "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=400&h=400&fit=crop",
        "https://images.unsplash.com/photo-1554151228-14d9def656e4?w=400&h=400&fit=crop",
        "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400&h=400&fit=crop",
        "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=400&fit=crop",
        "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&h=400&fit=crop",
        "https://images.unsplash.com/photo-1542103749-8ef59b94f47e?w=400&h=400&fit=crop",
        "https://images.unsplash.com/photo-1552058544-f2b08422138a?w=400&h=400&fit=crop"
    ]

    with Session(engine) as session:
        # Get a manager to assign these laborers to (SuperAdmin or any User)
        manager = session.exec(select(User).where(User.email == "superadmin@example.com")).first()
        if not manager:
            print("Manager superadmin@example.com not found. Please run create_superadmin.py first.")
            return

        for name in names:
            laborer = Laborer(
                name=name,
                age=random.randint(25, 55),
                gender=random.choice(genders),
                phone=f"09{random.randint(10000000, 99999999)}",
                address=f"{random.choice(cities)}",
                skills=", ".join(random.sample(skills_pool, 3)),
                categories=", ".join(random.sample(categories_pool, random.randint(1, 3))),
                daily_rate=random.randint(300, 800) * 1000,
                status=LaborerStatus.AVAILABLE,
                experience=f"{random.randint(1, 15)} năm kinh nghiệm",
                image=random.choice(image_pool),
                description="Người làm chăm chỉ, nhiệt tình, có trách nhiệm cao trong công việc.",
                manager_id=manager.id
            )
            session.add(laborer)
        
        session.commit()
        print(f"Successfully seeded {len(names)} laborers.")

if __name__ == "__main__":
    seed_laborers()
