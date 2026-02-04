from sqlmodel import Session, select
from database import engine
from models import Invoice, Transaction

def delete_duplicate():
    with Session(engine) as session:
        # Delete Transaction #12
        tx = session.get(Transaction, 12)
        if tx:
            session.delete(tx)
            print("Deleted Transaction #12")
            
        # Delete Invoice #6
        inv = session.get(Invoice, 6)
        if inv:
            session.delete(inv)
            print("Deleted Invoice #6")
            
        session.commit()

if __name__ == "__main__":
    delete_duplicate()
