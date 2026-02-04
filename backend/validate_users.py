from sqlmodel import Session, select
from database import engine
from models import User
import pydantic

def validate_all_users():
    with Session(engine) as session:
        users = session.exec(select(User)).all()
        print(f"Checking {len(users)} users...")
        for user in users:
            try:
                # This will trigger pydantic validation
                # SQLModel objects are already validated if created via constructor,
                # but when loaded from DB, session.exec returns them.
                # Let's try to convert to dict and back or just check fields.
                print(f"Validating User {user.id} ({user.email})...")
                user_dict = user.dict()
                # If it's loaded from DB, it should be fine.
                # But let's check the enums specifically.
                print(f"  Role: {user.role}")
                print(f"  Dept: {user.department}")
            except Exception as e:
                print(f"  VALIDATION FAILED for user {user.id}: {e}")

if __name__ == "__main__":
    validate_all_users()
