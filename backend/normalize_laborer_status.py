import os
from sqlalchemy import text, create_engine
from dotenv import load_dotenv

load_dotenv()
database_url = os.getenv("DATABASE_URL")
if database_url and database_url.startswith("postgres://"):
    database_url = database_url.replace("postgres://", "postgresql://", 1)

engine = create_engine(database_url)

def normalize_laborer_status():
    # 1. Add new uppercase labels to the enum type
    with engine.connect() as conn:
        print("Adding labels...")
        labels_to_add = ['SCHEDULED', 'LEAVE', 'UNKNOWN']
        for label in labels_to_add:
            try:
                # Use autocommit for ALTER TYPE
                conn.execution_options(isolation_level="AUTOCOMMIT").execute(text(f"ALTER TYPE laborerstatus ADD VALUE IF NOT EXISTS '{label}'"))
                print(f"Added label {label}")
            except Exception as e:
                print(f"Adding {label} (might exist): {e}")

    # 2. Update the data in a new transaction
    with engine.connect() as conn:
        print("Updating data...")
        try:
            conn.execute(text("UPDATE laborer SET status = UPPER(status::TEXT)::laborerstatus"))
            conn.commit()
            print("Normalization complete.")
        except Exception as e:
            print(f"Error updating data: {e}")

if __name__ == "__main__":
    normalize_laborer_status()
