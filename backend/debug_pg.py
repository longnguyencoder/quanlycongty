from sqlalchemy import create_engine, inspect
import os
from dotenv import load_dotenv

load_dotenv()

db_url = os.getenv("DATABASE_URL")
print(f"Connecting to {db_url}")

engine = create_engine(db_url)
inspector = inspect(engine)

columns = inspector.get_columns('contract')
for column in columns:
    print(column['name'])
