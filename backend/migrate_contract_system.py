"""
Migration script to add new contract management system fields
Run this script to update the database schema for the new contract system
"""
from sqlalchemy import text
from database import get_session

def migrate():
    """Add new columns for contract management system"""
    session = next(get_session())
    
    try:
        print("Starting migration for contract management system...")
        
        # Check if columns already exist
        result = session.execute(text("""
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name='contract' AND column_name='sub_type'
        """))
        
        if result.fetchone():
            print("Migration already applied. Skipping...")
            return
        
        print("Adding new columns to contract table...")
        
        # Add new columns
        session.execute(text("""
            ALTER TABLE contract 
            ADD COLUMN sub_type VARCHAR(20) DEFAULT 'NEW',
            ADD COLUMN category VARCHAR(20),
            ADD COLUMN duration VARCHAR(20),
            ADD COLUMN parent_contract_id INTEGER,
            ADD COLUMN max_replacements INTEGER DEFAULT 0,
            ADD COLUMN replacement_count INTEGER DEFAULT 0,
            ADD COLUMN retention_deadline TIMESTAMP,
            ADD COLUMN customer_phone VARCHAR(20),
            ADD COLUMN laborer_phone VARCHAR(20)
        """))
        
        print("Adding foreign key constraint...")
        
        # Add foreign key constraint
        session.execute(text("""
            ALTER TABLE contract
            ADD CONSTRAINT fk_parent_contract
            FOREIGN KEY (parent_contract_id) REFERENCES contract(id)
            ON DELETE SET NULL
        """))
        
        session.commit()
        print("✓ Migration completed successfully!")
        print("New fields added:")
        print("  - sub_type (NEW/REPLACEMENT/RETENTION)")
        print("  - category (THREE_PARTY/BILINGUAL/REGULAR/TWO_PARTY)")
        print("  - duration (ONE_DAY/THIRTY_DAYS/FORTY_FIVE_DAYS/NINETY_DAYS)")
        print("  - parent_contract_id (for tracking replacement/retention chains)")
        print("  - max_replacements (maximum number of replacements allowed)")
        print("  - replacement_count (number of times already replaced)")
        print("  - retention_deadline (deadline for retention contracts)")
        print("  - customer_phone (denormalized for quick access)")
        print("  - laborer_phone (denormalized for quick access)")
        
    except Exception as e:
        session.rollback()
        print(f"✗ Migration failed: {str(e)}")
        raise
    finally:
        session.close()

if __name__ == "__main__":
    migrate()
