from sqlmodel import Session, select
from database import engine
from models import User

def check_users():
    with Session(engine) as session:
        users = session.exec(select(User)).all()
        print("--- All Users ---")
        for u in users:
            print(f"ID: {u.id}, Email: {u.email}, Name: {u.full_name}, Role: {u.role}, Department: {u.department}")

if __name__ == "__main__":
    check_users()
