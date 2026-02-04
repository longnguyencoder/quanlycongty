import os
from sqlalchemy import text
from sqlalchemy import create_engine
from dotenv import load_dotenv

load_dotenv()
database_url = os.getenv("DATABASE_URL")
if database_url and database_url.startswith("postgres://"):
    database_url = database_url.replace("postgres://", "postgresql://", 1)

engine = create_engine(database_url)

def check_enums():
    enums = ['userrole', 'laborerstatus', 'contractstatus', 'departmenttype', 'invoicestatus', 'auditaction', 'contracttype']
    with engine.connect() as conn:
        for enum in enums:
            print(f"\nValues for {enum}:")
            try:
                result = conn.execute(text(f"SELECT enumlabel FROM pg_enum JOIN pg_type ON pg_enum.enumtypid = pg_type.oid WHERE pg_type.typname = '{enum}';"))
                for row in result:
                    print(f"  - {row[0]}")
            except Exception as e:
                print(f"Error checking {enum}: {e}")

if __name__ == "__main__":
    check_enums()
