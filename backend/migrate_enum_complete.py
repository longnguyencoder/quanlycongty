"""
Alternative migration: Recreate LaborerStatus enum with all values
This script handles the case where ALTER TYPE ADD VALUE doesn't work
"""
from sqlalchemy import create_engine, text
import os

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://user:password@localhost/dbname")

def migrate_laborer_status_complete():
    """
    Complete migration strategy:
    1. Add new column with new enum type
    2. Copy data
    3. Drop old column
    4. Rename new column
    """
    engine = create_engine(DATABASE_URL)
    
    with engine.connect() as conn:
        trans = conn.begin()
        
        try:
            print("Step 1: Creating new enum type with all values...")
            conn.execute(text("""
                DO $$ 
                BEGIN
                    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'laborerstatus_new') THEN
                        CREATE TYPE laborerstatus_new AS ENUM (
                            'AVAILABLE', 
                            'WORKING', 
                            'SCHEDULED', 
                            'LEAVE', 
                            'UNKNOWN'
                        );
                    END IF;
                END $$;
            """))
            print("✓ New enum type created")
            
            print("\nStep 2: Adding temporary column...")
            conn.execute(text("""
                DO $$ 
                BEGIN
                    IF NOT EXISTS (
                        SELECT 1 FROM information_schema.columns 
                        WHERE table_name = 'laborer' AND column_name = 'status_new'
                    ) THEN
                        ALTER TABLE laborer ADD COLUMN status_new laborerstatus_new;
                    END IF;
                END $$;
            """))
            print("✓ Temporary column added")
            
            print("\nStep 3: Copying data to new column...")
            conn.execute(text("""
                UPDATE laborer 
                SET status_new = status::text::laborerstatus_new
                WHERE status_new IS NULL;
            """))
            print("✓ Data copied")
            
            print("\nStep 4: Dropping old column...")
            conn.execute(text("""
                ALTER TABLE laborer DROP COLUMN status;
            """))
            print("✓ Old column dropped")
            
            print("\nStep 5: Renaming new column...")
            conn.execute(text("""
                ALTER TABLE laborer RENAME COLUMN status_new TO status;
            """))
            print("✓ Column renamed")
            
            print("\nStep 6: Dropping old enum type...")
            conn.execute(text("""
                DROP TYPE IF EXISTS laborerstatus CASCADE;
            """))
            print("✓ Old enum type dropped")
            
            print("\nStep 7: Renaming new enum type...")
            conn.execute(text("""
                ALTER TYPE laborerstatus_new RENAME TO laborerstatus;
            """))
            print("✓ Enum type renamed")
            
            trans.commit()
            print("\n" + "=" * 60)
            print("✅ Migration completed successfully!")
            print("=" * 60)
            print("All status values are now available:")
            print("  - AVAILABLE (Sẵn sàng)")
            print("  - WORKING (Đang làm việc)")
            print("  - SCHEDULED (Hẹn lên)")
            print("  - LEAVE (Nghỉ phép)")
            print("  - UNKNOWN (Không xác định)")
            print("\nPlease restart your backend: pm2 restart all")
            
        except Exception as e:
            trans.rollback()
            print(f"\n❌ Migration failed: {e}")
            print("\nTroubleshooting:")
            print("1. Make sure DATABASE_URL is correct")
            print("2. Ensure you have database admin privileges")
            print("3. Check if there are any active connections to the database")
            raise

if __name__ == "__main__":
    print("=" * 60)
    print("LaborerStatus Complete Enum Migration")
    print("=" * 60)
    print(f"Database: {DATABASE_URL}")
    print()
    
    response = input("This will modify the database schema. Continue? (yes/no): ")
    if response.lower() == 'yes':
        migrate_laborer_status_complete()
    else:
        print("Migration cancelled.")
