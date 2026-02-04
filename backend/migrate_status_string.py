from sqlmodel import Session, text
from database import engine

def migrate_status_to_string():
    with Session(engine) as session:
        print("Converting 'status' column from Enum to VARCHAR...")
        try:
            # Drop the default if it exists, to allow type change
            # (Sometimes defaults depend on the type)
            try:
                session.exec(text("ALTER TABLE laborer ALTER COLUMN status DROP DEFAULT"))
            except Exception as e:
                print(f"Notice: Could not drop default (might not exist): {e}")

            # Alter the column type using casting
            session.exec(text("ALTER TABLE laborer ALTER COLUMN status TYPE VARCHAR USING status::text"))
            
            # Optionally set a default back if needed, but strictly speaking we handle defaults in app code usually for optional fields.
            # But status has a default in model. Let's leave DB default empty for now or set it to 'available'.
            session.exec(text("ALTER TABLE laborer ALTER COLUMN status SET DEFAULT 'available'"))

            session.commit()
            print("Successfully converted 'status' column to VARCHAR.")
        except Exception as e:
            session.rollback()
            print(f"Migration failed: {e}")
            import traceback
            traceback.print_exc()

if __name__ == "__main__":
    migrate_status_to_string()
