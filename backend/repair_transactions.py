from sqlmodel import Session, select
from database import engine
from models import Invoice, InvoiceStatus, Transaction, Contract

def repair_transactions():
    with Session(engine) as session:
        # Find all PAID invoices
        invoices = session.exec(select(Invoice).where(Invoice.status == InvoiceStatus.PAID)).all()
        repaired_count = 0
        
        for inv in invoices:
            # Check if transaction exists
            existing_tx = session.exec(select(Transaction).where(Transaction.invoice_id == inv.id)).first()
            if not existing_tx:
                # Create missing transaction
                contract = session.get(Contract, inv.contract_id)
                if contract:
                    tx = Transaction(
                        contract_id=inv.contract_id,
                        invoice_id=inv.id,
                        customer_id=contract.customer_id,
                        amount=inv.amount,
                        description=f"Thanh toán khôi phục cho hóa đơn #{inv.id}"
                    )
                    session.add(tx)
                    repaired_count += 1
        
        session.commit()
        print(f"Done! Repaired {repaired_count} missing transactions.")

if __name__ == "__main__":
    repair_transactions()
