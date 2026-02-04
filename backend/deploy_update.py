from sqlalchemy import create_engine, text
import os
import logging
from dotenv import load_dotenv

# Configure Logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("DeployUpdate")

# Load environment variables from .env file
load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://user:password@localhost/dbname")

def update_enums(engine):
    """
    Update Enums (EventType, etc.)
    Requires AUTOCOMMIT isolation level.
    """
    logger.info("--- Updating Enums ---")
    with engine.connect() as conn:
        conn.execution_options(isolation_level="AUTOCOMMIT")
        
        # 1. EventType: PARTY, MEETING
        new_types = ['PARTY', 'MEETING']
        for val in new_types:
            try:
                # Check if exists first to avoid error spam? 
                # Postgres ALTER TYPE ADD VALUE IF NOT EXISTS supported in newer versions (12+).
                # Fallback to try-except for older versions or safety.
                conn.execute(text(f"ALTER TYPE eventtype ADD VALUE '{val}'"))
                logger.info(f"Added {val} to eventtype")
            except Exception as e:
                # Expect "duplicate value" error if already exists
                if "already exists" in str(e) or "duplicate value" in str(e):
                    logger.info(f"{val} already exists in eventtype")
                else:
                    logger.error(f"Error adding {val}: {e}")

def update_tables(engine):
    """
    Update Table Schemas (Add Columns)
    """
    logger.info("--- Updating Tables ---")
    with engine.connect() as conn:
        trans = conn.begin()
        try:
             # 1. Update LABORER table
            laborer_cols = [
                ("birth_date", "VARCHAR"),
                ("id_card_number", "VARCHAR"),
                ("id_card_date", "VARCHAR"),
                ("id_card_place", "VARCHAR"),
                ("hometown", "VARCHAR"),
                ("relative_phone", "VARCHAR"),
                ("categories", "VARCHAR"),
                ("manager_id", "INTEGER REFERENCES \"user\"(id)"),
                ("experience", "VARCHAR"),
                ("description", "TEXT")
            ]
            
            for col_name, col_type in laborer_cols:
                try:
                    conn.execute(text(f"ALTER TABLE laborer ADD COLUMN IF NOT EXISTS {col_name} {col_type};"))
                    logger.info(f"Verified laborer.{col_name}")
                except Exception as e:
                    logger.error(f"Error checking laborer.{col_name}: {e}")

            # 2. Update CUSTOMER table
            conn.execute(text("ALTER TABLE customer ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES \"user\"(id);"))
            logger.info("Verified customer.user_id")

            # 3. Update CONTRACT table
            conn.execute(text("ALTER TABLE contract ADD COLUMN IF NOT EXISTS contract_date TIMESTAMP;"))
            logger.info("Verified contract.contract_date")

            # 4. Update INVOICE table
            conn.execute(text("ALTER TABLE invoice ADD COLUMN IF NOT EXISTS created_by INTEGER REFERENCES \"user\"(id);"))
            logger.info("Verified invoice.created_by")

            trans.commit()
            logger.info("Table schema update completed.")
        except Exception as e:
            trans.rollback()
            logger.error(f"Table update failed: {e}")
            raise

def run_deploy_update():
    print("="*50)
    print("STARTING COMPLETE DATABASE UPDATE")
    print("="*50)
    
    engine = create_engine(DATABASE_URL)
    
    # Step 1: Enums (Autocommit)
    update_enums(engine)
    
    # Step 2: Tables (Transactional)
    update_tables(engine)
    
    print("="*50)
    print("UPDATE COMPLETED SUCCESSFULLY")
    print("="*50)

if __name__ == "__main__":
    run_deploy_update()
