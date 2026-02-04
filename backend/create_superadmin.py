from sqlmodel import Session, select
from database import engine
from models import User, UserRole
from auth import get_password_hash

def create_superadmin():
    with Session(engine) as session:
        # Check if exists
        email = "superadmin@example.com"
        existing_user = session.exec(select(User).where(User.email == email)).first()
        
        if existing_user:
            print(f"User {email} already exists.")
            # Update to super_admin just in case
            existing_user.role = UserRole.SUPER_ADMIN
            existing_user.hashed_password = get_password_hash("admin123") # Reset password
            session.add(existing_user)
            session.commit()
            print("Updated existing user to SuperAdmin with password 'admin123'")
            return

        new_user = User(
            email=email,
            full_name="Super Admin",
            phone="0999999999",
            address="System HQ",
            role=UserRole.SUPER_ADMIN,
            hashed_password=get_password_hash("admin123")
        )
        session.add(new_user)
        session.commit()
        print(f"SuperAdmin created successfully: {email} / admin123")

if __name__ == "__main__":
    create_superadmin()
