from database import engine
from sqlalchemy import text

def migrate():
    print("Starting migration...")
    with engine.connect() as conn:
        try:
            conn.execute(text("ALTER TABLE laborer ADD COLUMN IF NOT EXISTS id_card_number VARCHAR;"))
            print("Added id_card_number")
        except Exception as e:
            print(f"Error adding id_card_number: {e}")

        try:
            conn.execute(text("ALTER TABLE laborer ADD COLUMN IF NOT EXISTS id_card_date VARCHAR;"))
            print("Added id_card_date")
        except Exception as e:
            print(f"Error adding id_card_date: {e}")

        try:
            conn.execute(text("ALTER TABLE laborer ADD COLUMN IF NOT EXISTS id_card_place VARCHAR;"))
            print("Added id_card_place")
        except Exception as e:
            print(f"Error adding id_card_place: {e}")

        try:
            conn.execute(text("ALTER TABLE laborer ADD COLUMN IF NOT EXISTS hometown VARCHAR;"))
            print("Added hometown")
        except Exception as e:
            print(f"Error adding hometown: {e}")
            
        conn.commit()
    print("Migration completed successfully.")

if __name__ == "__main__":
    migrate()
