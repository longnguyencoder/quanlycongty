from sqlalchemy import create_engine, text
from database import DATABASE_URL

def add_enum_values():
    engine = create_engine(DATABASE_URL)
    with engine.connect() as conn:
        conn.execution_options(isolation_level="AUTOCOMMIT")
        print("Adding PARTY and MEETING to eventtype enum...")
        try:
            conn.execute(text("ALTER TYPE eventtype ADD VALUE 'PARTY'"))
            print("Added PARTY")
        except Exception as e:
            print(f"Error adding PARTY (might exist): {e}")

        try:
            conn.execute(text("ALTER TYPE eventtype ADD VALUE 'MEETING'"))
            print("Added MEETING")
        except Exception as e:
            print(f"Error adding MEETING (might exist): {e}")
            
if __name__ == "__main__":
    add_enum_values()
