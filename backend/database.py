import os
from sqlmodel import SQLModel, create_engine, Session
from dotenv import load_dotenv

load_dotenv(override=True)

# Use standard postgresql:// scheme
# Default fallback to sqlite if not set (optional)
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///database.db")

# Postgres doesn't need check_same_thread
connect_args = {"check_same_thread": False} if "sqlite" in DATABASE_URL else {}

engine = create_engine(DATABASE_URL, echo=True, connect_args=connect_args)

def create_db_and_tables():
    import models  # Ensure all models are loaded
    SQLModel.metadata.create_all(engine)

def get_session():
    with Session(engine) as session:
        yield session
