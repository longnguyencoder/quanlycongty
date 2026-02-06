import os
from sqlmodel import create_engine, Session, select
from dotenv import load_dotenv

load_dotenv(override=True)
DATABASE_URL = os.getenv("DATABASE_URL")
print(f"Testing connection to: {DATABASE_URL}")

try:
    engine = create_engine(DATABASE_URL, connect_args={"connect_timeout": 5})
    import models
    from sqlmodel import SQLModel
    print("Running create_all...")
    SQLModel.metadata.create_all(engine)
    print("create_all finished!")
    with Session(engine) as session:
        # Just a simple query
        result = session.exec(select(1)).first()
        print(f"Connection successful! Result: {result}")
except Exception as e:
    print(f"Connection failed: {str(e)}")
