from sqlalchemy import text
from database import engine

def cleanup_contract_type():
    with engine.begin() as conn:
        print("Normalizing 'contract' table type...")
        conn.execute(text("UPDATE contract SET type = 'CUSTOMER' WHERE UPPER(type::TEXT) = 'CUSTOMER'"))
        conn.execute(text("UPDATE contract SET type = 'LABORER' WHERE UPPER(type::TEXT) = 'LABORER'"))
        print("Cleanup complete.")

if __name__ == "__main__":
    cleanup_contract_type()
