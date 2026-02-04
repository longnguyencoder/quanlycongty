from sqlmodel import Session, select
from database import engine
from models import Contract, Laborer, ContractStatus

def check_contract_7():
    with Session(engine) as session:
        contract = session.get(Contract, 7)
        if contract:
            print(f"Contract 7: Name={contract.name}, LaborerID={contract.laborer_id}, Status={contract.status}")
            # Verify filtering
            active_contracts = session.exec(select(Contract).where(Contract.status == ContractStatus.ACTIVE)).all()
            print(f"Total Active Contracts: {len(active_contracts)}")
        else:
            print("Contract 7 NOT FOUND")

if __name__ == "__main__":
    check_contract_7()
