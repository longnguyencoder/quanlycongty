import psycopg2
import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")

def check_schema():
    try:
        conn = psycopg2.connect(DATABASE_URL)
        cur = conn.cursor()
        
        # Get column info
        cur.execute("""
            SELECT column_name, data_type, is_nullable
            FROM information_schema.columns
            WHERE table_name = 'laborer';
        """)
        columns = cur.fetchall()
        print("Columns in 'laborer' table:")
        for col in columns:
            print(f"- {col[0]}: {col[1]} (Nullable: {col[2]})")
            
        # Get unique constraints
        cur.execute("""
            SELECT conname
            FROM pg_constraint
            WHERE contype = 'u' AND conrelid = 'laborer'::regclass;
        """)
        constraints = cur.fetchall()
        print("\nUnique constraints:")
        for con in constraints:
            print(f"- {con[0]}")
            
        cur.close()
        conn.close()
    except Exception as e:
        print(f"Error checking schema: {e}")

if __name__ == "__main__":
    check_schema()
