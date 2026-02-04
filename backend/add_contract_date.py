import psycopg2
import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")

def migrate():
    try:
        conn = psycopg2.connect(DATABASE_URL)
        cur = conn.cursor()
        
        # Add contract_date column if not exists
        cur.execute("""
            ALTER TABLE contract 
            ADD COLUMN IF NOT EXISTS contract_date TIMESTAMP;
        """)
        
        # Populate contract_date for old records using start_date as fallback
        cur.execute("""
            UPDATE contract 
            SET contract_date = start_date 
            WHERE contract_date IS NULL;
        """)
        
        conn.commit()
        print("Successfully added contract_date column and populated data.")
        cur.close()
        conn.close()
    except Exception as e:
        print(f"Migration failed: {e}")

if __name__ == "__main__":
    migrate()
