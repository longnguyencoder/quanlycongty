from sqlalchemy import text
from database import engine

def check_more_enums():
    with engine.connect() as conn:
        for enum_name in ["contracttype", "laborerstatus", "contractstatus"]:
            print(f"Checking {enum_name}...")
            try:
                result = conn.execute(text(f"SELECT enum_range(NULL::{enum_name})"))
                for row in result:
                    print(f"{enum_name}: {row[0]}")
            except Exception as e:
                print(f"Error checking {enum_name}: {e}")

if __name__ == "__main__":
    check_more_enums()
