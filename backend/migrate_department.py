from sqlmodel import Session, text
from database import engine

def migrate():
    with Session(engine) as session:
        try:
            # Check if column exists first to avoid error? SQLite doesn't support IF NOT EXISTS for column easily in all versions, 
            # but try/catch is fine.
            session.exec(text('ALTER TABLE "user" ADD COLUMN department VARCHAR'))
            session.commit()
            print("Migration successful: Added department column to user table.")
        except Exception as e:
            print(f"Migration failed (or column already exists): {e}")

if __name__ == "__main__":
    migrate()
