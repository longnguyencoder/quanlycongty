from sqlmodel import Session, select
from database import engine
from models import User

def check_user(email):
    with Session(engine) as session:
        user = session.exec(select(User).where(User.email == email)).first()
        if user:
            print(f"User: {user.email}")
            print(f"Role: {user.role}")
            print(f"Department: {user.department}")
        else:
            print(f"User {email} not found")

if __name__ == "__main__":
    check_user("long0398481719@gmail.com")
