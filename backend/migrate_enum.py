"""
Migration script to add new values to LaborerStatus enum in PostgreSQL
Run this on VPS to fix the enum mismatch error
"""
from sqlalchemy import create_engine, text
import os

# Get database URL from environment or use default
DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://user:password@localhost/dbname")

def migrate_laborer_status_enum():
    engine = create_engine(DATABASE_URL)
    
    with engine.connect() as conn:
        # Start transaction
        trans = conn.begin()
        
        try:
            print("Adding new values to laborerstatus enum...")
            
            # Add SCHEDULED if not exists
            conn.execute(text("""
                DO $$ 
                BEGIN
                    IF NOT EXISTS (
                        SELECT 1 FROM pg_enum 
                        WHERE enumlabel = 'SCHEDULED' 
                        AND enumtypid = (
                            SELECT oid FROM pg_type WHERE typname = 'laborerstatus'
                        )
                    ) THEN
                        ALTER TYPE laborerstatus ADD VALUE 'SCHEDULED';
                    END IF;
                END $$;
            """))
            print("✓ SCHEDULED added")
            
            # Add LEAVE if not exists
            conn.execute(text("""
                DO $$ 
                BEGIN
                    IF NOT EXISTS (
                        SELECT 1 FROM pg_enum 
                        WHERE enumlabel = 'LEAVE' 
                        AND enumtypid = (
                            SELECT oid FROM pg_type WHERE typname = 'laborerstatus'
                        )
                    ) THEN
                        ALTER TYPE laborerstatus ADD VALUE 'LEAVE';
                    END IF;
                END $$;
            """))
            print("✓ LEAVE added")
            
            # Add UNKNOWN if not exists
            conn.execute(text("""
                DO $$ 
                BEGIN
                    IF NOT EXISTS (
                        SELECT 1 FROM pg_enum 
                        WHERE enumlabel = 'UNKNOWN' 
                        AND enumtypid = (
                            SELECT oid FROM pg_type WHERE typname = 'laborerstatus'
                        )
                    ) THEN
                        ALTER TYPE laborerstatus ADD VALUE 'UNKNOWN';
                    END IF;
                END $$;
            """))
            print("✓ UNKNOWN added")
            
            trans.commit()
            print("\n✅ Migration completed successfully!")
            print("You can now use SCHEDULED, LEAVE, and UNKNOWN status values.")
            
        except Exception as e:
            trans.rollback()
            print(f"\n❌ Migration failed: {e}")
            raise

if __name__ == "__main__":
    print("=" * 60)
    print("LaborerStatus Enum Migration Script")
    print("=" * 60)
    print(f"Database URL: {DATABASE_URL}")
    print()
    
    migrate_laborer_status_enum()
