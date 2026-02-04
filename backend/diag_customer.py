from sqlmodel import Session, select, func
from database import engine
from models import Customer, Contract, Transaction, Invoice

def check_customer(customer_id: int):
    with Session(engine) as session:
        customer = session.get(Customer, customer_id)
        if not customer:
            print(f"Customer {customer_id} not found.")
            return
            
        print(f"--- Diagnosing Customer: {customer.name} (ID: {customer_id}) ---")
        
        # Contracts
        contracts = session.exec(select(Contract).where(Contract.customer_id == customer_id)).all()
        print(f"Contracts count: {len(contracts)}")
        for c in contracts:
            print(f"  - Contract: {c.name} ({c.code}), Status: {c.status}")
            
        # Transactions
        txns = session.exec(select(Transaction).where(Transaction.customer_id == customer_id)).all()
        print(f"Transactions count: {len(txns)}")
        for t in txns:
            print(f"  - Transaction: ID {t.id}, Amount {t.amount}, Contract ID: {t.contract_id}")

        # Invoices linked via contracts
        # Even if contracts are deleted, if they weren't deleted properly we check orphaned ones
        # But Transaction has direct customer_id, which is likely the culprit.
        
        print("-------------------------------------------")

if __name__ == "__main__":
    import sys
    cid = 14 # Default from logs
    if len(sys.argv) > 1:
        cid = int(sys.argv[1])
    check_customer(cid)
