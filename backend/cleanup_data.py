from sqlalchemy import text
from database import engine
from models import UserRole, ContractStatus, LaborerStatus, DepartmentType, InvoiceStatus

def cleanup_data():
    with engine.begin() as conn:
        print("Normalizing 'user' table roles...")
        conn.execute(text("UPDATE \"user\" SET role = 'SUPER_ADMIN' WHERE UPPER(role::TEXT) = 'SUPER_ADMIN'"))
        conn.execute(text("UPDATE \"user\" SET role = 'ADMIN' WHERE UPPER(role::TEXT) = 'ADMIN'"))
        conn.execute(text("UPDATE \"user\" SET role = 'USER' WHERE UPPER(role::TEXT) = 'USER'"))
        
        print("Normalizing 'contract' table status...")
        conn.execute(text("UPDATE contract SET status = 'ACTIVE' WHERE UPPER(status::TEXT) = 'ACTIVE'"))
        conn.execute(text("UPDATE contract SET status = 'COMPLETED' WHERE UPPER(status::TEXT) = 'COMPLETED'"))
        conn.execute(text("UPDATE contract SET status = 'CANCELLED' WHERE UPPER(status::TEXT) = 'CANCELLED'"))
        
        print("Normalizing 'laborer' table status...")
        conn.execute(text("UPDATE laborer SET status = 'AVAILABLE' WHERE UPPER(status::TEXT) = 'AVAILABLE'"))
        conn.execute(text("UPDATE laborer SET status = 'WORKING' WHERE UPPER(status::TEXT) = 'WORKING'"))
        
        print("Normalizing 'invoice' table status...")
        conn.execute(text("UPDATE invoice SET status = 'UNPAID' WHERE UPPER(status::TEXT) = 'UNPAID'"))
        conn.execute(text("UPDATE invoice SET status = 'PAID' WHERE UPPER(status::TEXT) = 'PAID'"))
        conn.execute(text("UPDATE invoice SET status = 'CANCELLED' WHERE UPPER(status::TEXT) = 'CANCELLED'"))

        print("Normalizing 'user' table departments...")
        conn.execute(text("UPDATE \"user\" SET department = 'LABORER' WHERE UPPER(department::TEXT) = 'LABORER'"))
        conn.execute(text("UPDATE \"user\" SET department = 'CUSTOMER' WHERE UPPER(department::TEXT) = 'CUSTOMER'"))

        print("Cleanup complete.")

if __name__ == "__main__":
    cleanup_data()
