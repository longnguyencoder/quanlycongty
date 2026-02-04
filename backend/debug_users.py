from sqlalchemy import text
from database import engine

def check_users():
    with engine.connect() as conn:
        print("Checking all users...")
        result = conn.execute(text("SELECT id, email, role, department FROM \"user\""))
        for row in result:
            print(f"User ID={row[0]}, Email={row[1]}, Role={row[2]} ({type(row[2])}), Dept={row[3]} ({type(row[3])})")

if __name__ == "__main__":
    check_users()
