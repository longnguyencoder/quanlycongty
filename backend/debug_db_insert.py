from sqlmodel import Session
from database import engine
from models import Laborer, LaborerStatus

def test_insert():
    with Session(engine) as session:
        print("Attempting to insert Laborer with status=SCHEDULED and new columns...")
        l = Laborer(
            name="Test Laborer Debug",
            status=LaborerStatus.SCHEDULED, # Test new status
            id_card_number="123456789", # Test new column
            daily_rate=100000,
            gender="Nam",
            phone="0999999999"
        )
        try:
            session.add(l)
            session.commit()
            session.refresh(l)
            print(f"Successfully inserted laborer ID: {l.id} with status {l.status} and id_card {l.id_card_number}")
            
            # Clean up
            print("Cleaning up...")
            session.delete(l)
            session.commit()
            print("Cleanup complete.")
        except Exception as e:
            print(f"Insert failed: {e}")
            import traceback
            traceback.print_exc()

if __name__ == "__main__":
    test_insert()
