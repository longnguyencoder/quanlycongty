from sqlmodel import Session, select
from database import engine
from models import User, UserRole

def promote_user(email):
    with Session(engine) as session:
        user = session.exec(select(User).where(User.email == email)).first()
        if user:
            print(f"User found: {user.email}, Role: {user.role}")
            user.role = UserRole.SUPER_ADMIN
            session.add(user)
            session.commit()
            session.refresh(user)
            print(f"User promoted to: {user.role}")
        else:
            print(f"User {email} not found")

if __name__ == "__main__":
    promote_user("long0398481719@gmail.com")
