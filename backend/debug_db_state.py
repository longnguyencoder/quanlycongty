from sqlmodel import Session, select
from database import engine
from models import Invoice, Transaction, Contract, InvoiceStatus

def check_state():
    with Session(engine) as session:
        print("--- Invoices for Contract 323322 (if possible) ---")
        # Find contract first
        contract = session.exec(select(Contract).where(Contract.code == '323322')).first()
        if not contract:
            print("Contract 323322 not found")
        else:
            print(f"Contract ID: {contract.id}, Name: {contract.name}, Value: {contract.value}")
            
            invoices = session.exec(select(Invoice).where(Invoice.contract_id == contract.id)).all()
            print(f"Found {len(invoices)} invoices:")
            for inv in invoices:
                print(f"  Invoice #{inv.id}: Status={inv.status}, Amount={inv.amount}")
                
            transactions = session.exec(select(Transaction).where(Transaction.contract_id == contract.id)).all()
            print(f"Found {len(transactions)} transactions:")
            for tx in transactions:
                print(f"  Transaction #{tx.id}: Invoice={tx.invoice_id}, Amount={tx.amount}")
                
            total_paid = sum(tx.amount for tx in transactions)
            print(f"CALCULATED TOTAL PAID: {total_paid}")

if __name__ == "__main__":
    check_state()
