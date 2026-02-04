from database import engine
from sqlalchemy import text

def migrate():
    print("Starting migration...")
    with engine.connect() as conn:
        try:
            conn.execute(text("ALTER TABLE laborer ADD COLUMN IF NOT EXISTS birth_date VARCHAR;"))
            print("Added birth_date")
        except Exception as e:
            print(f"Error adding birth_date: {e}")
            
        conn.commit()
    print("Migration completed successfully.")

if __name__ == "__main__":
    migrate()
