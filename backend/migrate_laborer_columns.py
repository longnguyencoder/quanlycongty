from sqlmodel import Session, create_engine, text
from database import engine

def migrate_laborer_columns():
    with Session(engine) as session:
        # Check if columns exist
        try:
            session.exec(text("SELECT status FROM laborer LIMIT 1"))
        except Exception:
            # Maybe status needs migration too if we want to change enum type
            pass

        # Add new columns
        # Using raw SQL to be safe regardless of ORM state
        
        # List of new columns and their types
        new_columns = [
            ("id_card_number", "VARCHAR"),
            ("id_card_date", "VARCHAR"),
            ("id_card_place", "VARCHAR"),
            ("hometown", "VARCHAR")
        ]

        for col_name, col_type in new_columns:
            try:
                # Attempt to select the column to see if it exists
                session.exec(text(f"SELECT {col_name} FROM laborer LIMIT 1"))
                print(f"Column '{col_name}' already exists.")
            except Exception:
                # If it fails, add it within a new transaction block (rollback current first)
                session.rollback()
                print(f"Adding column '{col_name}'...")
                try:
                    session.exec(text(f"ALTER TABLE laborer ADD COLUMN {col_name} {col_type}"))
                    session.commit()
                    print(f"Successfully added '{col_name}'")
                except Exception as e:
                    print(f"Failed to add '{col_name}': {e}")
                    session.rollback()

        print("Migration check complete.")

if __name__ == "__main__":
    migrate_laborer_columns()
