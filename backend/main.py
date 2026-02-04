from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from database import create_db_and_tables
# Import routers (to be created)
from routers import auth, laborers, customers, contracts, invoices, transactions, reports, audit, chat, categories, notifications, templates, office_events, calendar
from utils.notification_worker import start_notification_worker

@asynccontextmanager
async def lifespan(app: FastAPI):
    create_db_and_tables()
    start_notification_worker()
    yield

app = FastAPI(
    title="Maid Service Management System",
    lifespan=lifespan
)
# Server reload trigger v3 - WebSocket fix

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static files
import os
BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.join(BACKEND_DIR, "static")

os.makedirs(os.path.join(STATIC_DIR, "images"), exist_ok=True)
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
app.mount("/api/static", StaticFiles(directory=STATIC_DIR), name="api_static")

app.include_router(auth.router)
app.include_router(laborers.router)
app.include_router(customers.router)
app.include_router(contracts.router)
app.include_router(invoices.router)
app.include_router(transactions.router)
app.include_router(reports.router)
app.include_router(audit.router)
app.include_router(chat.router)
app.include_router(categories.router)
app.include_router(notifications.router)
app.include_router(templates.router)
app.include_router(office_events.router)
app.include_router(calendar.router)

@app.get("/")
def read_root():
    return {"message": "Welcome to Maid Service Management API"}
