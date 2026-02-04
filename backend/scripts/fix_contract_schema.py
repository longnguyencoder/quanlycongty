from sqlmodel import create_engine, text
import os
from dotenv import load_dotenv

load_dotenv()
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///database.db")
connect_args = {"check_same_thread": False} if "sqlite" in DATABASE_URL else {}
# Use isolation_level="AUTOCOMMIT" to allow statements to run independently
engine = create_engine(DATABASE_URL, echo=True, connect_args=connect_args, isolation_level="AUTOCOMMIT")

def run_stmt(connection, stmt):
    try:
        connection.execute(text(stmt))
        print(f"Executed: {stmt}")
    except Exception as e:
        # Check if it's a "DuplicateColumn" or "DuplicateObject" error, which is fine
        if "already exists" in str(e):
             print(f"Skipped (Already exists): {stmt}")
        else:
             print(f"Error executing: {stmt} | Reason: {e}")

def migrate_db():
    print(f"Connecting to database: {DATABASE_URL}")
    with engine.connect() as connection:
        
        # 1. Add Code
        run_stmt(connection, "ALTER TABLE contract ADD COLUMN code VARCHAR;")
        
        # 2. Add Name
        run_stmt(connection, "ALTER TABLE contract ADD COLUMN name VARCHAR;")
        
        # 3. Add Type
        run_stmt(connection, "ALTER TABLE contract ADD COLUMN type VARCHAR DEFAULT 'customer';")
        
        # 4. Add File Path
        run_stmt(connection, "ALTER TABLE contract ADD COLUMN file_path VARCHAR;")
        
        # 5. Add Terms
        run_stmt(connection, "ALTER TABLE contract ADD COLUMN terms VARCHAR;")
        
        # 6. Add Created By
        run_stmt(connection, 'ALTER TABLE contract ADD COLUMN created_by INTEGER REFERENCES "user"(id);')
        
        # 7. Make laborer_id nullable
        run_stmt(connection, 'ALTER TABLE contract ALTER COLUMN laborer_id DROP NOT NULL;')
        
        # 8. Make customer_id nullable
        run_stmt(connection, 'ALTER TABLE contract ALTER COLUMN customer_id DROP NOT NULL;')
        
        # 9. Create Index for Code
        run_stmt(connection, 'CREATE UNIQUE INDEX ix_contract_code ON contract (code);')

        print("Migration process completed.")

if __name__ == "__main__":
    migrate_db()
