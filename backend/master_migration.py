from database import engine
from sqlalchemy import text
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def run_migration():
    logger.info("Starting Master Migration...")
    
    with engine.connect() as conn:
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
                logger.info(f"Verified/Added laborer.{col_name}")
            except Exception as e:
                logger.error(f"Error updating laborer.{col_name}: {e}")

        # 2. Update CUSTOMER table
        try:
            conn.execute(text("ALTER TABLE customer ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES \"user\"(id);"))
            logger.info("Verified/Added customer.user_id")
        except Exception as e:
            logger.error(f"Error updating customer.user_id: {e}")

        # 3. Update CONTRACT table
        try:
            conn.execute(text("ALTER TABLE contract ADD COLUMN IF NOT EXISTS contract_date TIMESTAMP;"))
            logger.info("Verified/Added contract.contract_date")
        except Exception as e:
            logger.error(f"Error updating contract.contract_date: {e}")

        # 4. Update INVOICE table
        try:
            conn.execute(text("ALTER TABLE invoice ADD COLUMN IF NOT EXISTS created_by INTEGER REFERENCES \"user\"(id);"))
            logger.info("Verified/Added invoice.created_by")
        except Exception as e:
            logger.error(f"Error updating invoice.created_by: {e}")

        conn.commit()
    
    logger.info("Master Migration completed.")

if __name__ == "__main__":
    run_migration()
