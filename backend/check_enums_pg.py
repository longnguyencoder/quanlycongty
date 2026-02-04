from sqlalchemy import text
from database import engine

def check_enums():
    with engine.connect() as conn:
        print("Checking contractstatus enum values...")
        result = conn.execute(text("SELECT enum_range(NULL::contractstatus)"))
        for row in result:
            print(f"contractstatus: {row[0]}")
            
        print("\nChecking auditaction enum values...")
        try:
            result = conn.execute(text("SELECT enum_range(NULL::auditaction)"))
            for row in result:
                print(f"auditaction: {row[0]}")
        except:
            print("auditaction is NOT an enum type in DB")

        print("\nChecking invoicestatus enum values...")
        try:
            result = conn.execute(text("SELECT enum_range(NULL::invoicestatus)"))
            for row in result:
                print(f"invoicestatus: {row[0]}")
        except:
            print("invoicestatus is NOT an enum type in DB")

        print("\nChecking departmenttype enum values...")
        try:
            result = conn.execute(text("SELECT enum_range(NULL::departmenttype)"))
            for row in result:
                print(f"departmenttype: {row[0]}")
        except:
            print("departmenttype is NOT an enum type in DB")

        print("\nChecking 'contract' table schema...")
        result = conn.execute(text("""
            SELECT column_name, udt_name 
            FROM information_schema.columns 
            WHERE table_name = 'contract' AND column_name = 'status'
        """))
        for row in result:
            print(f"contract.status: column_name={row[0]}, type={row[1]}")
            
        print("\nChecking sample values from 'contract'...")
        result = conn.execute(text("SELECT id, status FROM contract LIMIT 5"))
        for row in result:
            print(f"Contract ID={row[0]}, Status={row[1]} (type: {type(row[1])})")

        print("\nChecking 'user' table schema...")
        result = conn.execute(text("""
            SELECT column_name, udt_name 
            FROM information_schema.columns 
            WHERE table_name = 'user' AND column_name = 'role'
        """))
        for row in result:
            print(f"user.role: column_name={row[0]}, type={row[1]}")
            
        print("\nChecking sample values from 'user'...")
        result = conn.execute(text("SELECT id, email, role FROM \"user\" LIMIT 5"))
        for row in result:
            print(f"User ID={row[0]}, Email={row[1]}, Role={row[2]} (type: {type(row[2])})")

if __name__ == "__main__":
    check_enums()
