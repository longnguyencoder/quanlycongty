from sqlmodel import create_engine, text
import os
from dotenv import load_dotenv

load_dotenv()
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///database.db")
connect_args = {"check_same_thread": False} if "sqlite" in DATABASE_URL else {}
engine = create_engine(DATABASE_URL, echo=True, connect_args=connect_args, isolation_level="AUTOCOMMIT")

def migrate_db():
    print(f"Connecting to database: {DATABASE_URL}")
    with engine.connect() as connection:
        try:
            # Create PasswordReset table
            # Simple CREATE TABLE IF NOT EXISTS
            stmt = """
            CREATE TABLE IF NOT EXISTS passwordreset (
                id SERIAL PRIMARY KEY,
                email VARCHAR NOT NULL,
                otp VARCHAR NOT NULL,
                expires_at TIMESTAMP WITHOUT TIME ZONE NOT NULL,
                used BOOLEAN DEFAULT FALSE
            );
            """
            connection.execute(text(stmt))
            print("Created table: passwordreset")
            
            # Index on email
            try:
                connection.execute(text("CREATE INDEX ix_passwordreset_email ON passwordreset (email);"))
                print("Created index: ix_passwordreset_email")
            except Exception as e:
                print(f"Index creation skipped (likely exists): {e}")

            print("Migration successful!")
            
        except Exception as e:
            print(f"An error occurred: {e}")

if __name__ == "__main__":
    migrate_db()
