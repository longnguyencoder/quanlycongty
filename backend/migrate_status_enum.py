from sqlmodel import Session, text
from database import engine

def fix_enum():
    with Session(engine) as session:
        print("Migrating Enums...")
        # Attempt to add values. If type doesn't exist, it will raise generic error which we catch.
        # If value exists, it raises duplicate error.
        
        # We need commit after each attempt or strict isolation handling?
        # SQLA Session wraps in transaction.
        # ALTER TYPE ADD VALUE usually cannot run in transaction block in some versions, but let's try.
        
        commands = [
            "ALTER TYPE laborerstatus ADD VALUE 'scheduled'",
            "ALTER TYPE laborerstatus ADD VALUE 'unknown'"
        ]
        
        for cmd in commands:
            try:
                # We use a fresh transaction for each command attempt
                session.exec(text(cmd))
                session.commit()
                print(f"Executed: {cmd}")
            except Exception as e:
                session.rollback()
                print(f"Skipped/Error {cmd}: {e}")

if __name__ == "__main__":
    fix_enum()
