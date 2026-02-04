"""
Simple SQL migration script - Run this directly in PostgreSQL
Copy and paste these commands into your PostgreSQL terminal or pgAdmin
"""

-- Step 1: Create new enum type with all values
CREATE TYPE laborerstatus_new AS ENUM (
    'AVAILABLE', 
    'WORKING', 
    'SCHEDULED', 
    'LEAVE', 
    'UNKNOWN'
);

-- Step 2: Add temporary column
ALTER TABLE laborer ADD COLUMN status_new laborerstatus_new;

-- Step 3: Copy data from old column to new column
UPDATE laborer SET status_new = status::text::laborerstatus_new;

-- Step 4: Drop old column
ALTER TABLE laborer DROP COLUMN status;

-- Step 5: Rename new column to original name
ALTER TABLE laborer RENAME COLUMN status_new TO status;

-- Step 6: Drop old enum type
DROP TYPE laborerstatus;

-- Step 7: Rename new enum type to original name
ALTER TYPE laborerstatus_new RENAME TO laborerstatus;

-- Verify the migration
SELECT enumlabel FROM pg_enum WHERE enumtypid = (
    SELECT oid FROM pg_type WHERE typname = 'laborerstatus'
) ORDER BY enumlabel;
