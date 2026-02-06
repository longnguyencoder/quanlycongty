import sqlite3
import os

db_path = 'database.db' # Corrected path
if not os.path.exists(db_path):
    print(f"Database not found at {db_path}")
else:
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    
    # List tables
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table'")
    tables = cursor.fetchall()
    print(f"Tables: {tables}")
    
    # Check contract table
    try:
        cursor.execute("SELECT contract_date, code FROM contract WHERE code LIKE '%HD45-LT-D1%'")
        rows = cursor.fetchall()
        print(f"Contract Date for HD45-LT-D1: {rows}")
    except Exception as e:
        print(f"Error checking contract: {e}")
        
    conn.close()
