import psycopg2
import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")

def check_indexes():
    try:
        conn = psycopg2.connect(DATABASE_URL)
        cur = conn.cursor()
        
        # Get index info
        cur.execute("""
            SELECT
                t.relname AS table_name,
                i.relname AS index_name,
                a.attname AS column_name,
                ix.indisunique AS is_unique
            FROM
                pg_class t,
                pg_class i,
                pg_index ix,
                pg_attribute a
            WHERE
                t.oid = ix.indrelid
                AND i.oid = ix.indexrelid
                AND a.attrelid = t.oid
                AND a.attnum = ANY(ix.indkey)
                AND t.relkind = 'r'
                AND t.relname = 'laborer';
        """)
        indexes = cur.fetchall()
        print("Indexes in 'laborer' table:")
        for idx in indexes:
            print(f"- {idx[1]} on {idx[2]} (Unique: {idx[3]})")
            
        cur.close()
        conn.close()
    except Exception as e:
        print(f"Error checking indexes: {e}")

if __name__ == "__main__":
    check_indexes()
