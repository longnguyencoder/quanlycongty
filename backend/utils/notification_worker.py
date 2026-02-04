from apscheduler.schedulers.background import BackgroundScheduler
from sqlmodel import Session, select
from datetime import datetime, timedelta
from database import engine
from models import Contract, ContractStatus, Notification, User, UserRole, InvoiceStatus, Invoice
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def check_expiring_contracts():
    """Check for contracts expiring in 7 days and create notifications for admins"""
    with Session(engine) as session:
        target_date = (datetime.now() + timedelta(days=7)).date()
        
        # Get active contracts expiring around target_date
        query = select(Contract).where(Contract.status == ContractStatus.ACTIVE)
        contracts = session.exec(query).all()
        
        # Filter in Python for simplicity with date comparison
        expiring = [c for c in contracts if c.end_date and c.end_date.date() == target_date]
        
        if not expiring:
            return

        # Get all admins
        admins = session.exec(select(User).where(User.role.in_([UserRole.SUPER_ADMIN, UserRole.ADMIN]))).all()
        
        for contract in expiring:
            for admin in admins:
                # Check if notification already exists to avoid duplicates
                existing = session.exec(
                    select(Notification)
                    .where(Notification.user_id == admin.id)
                    .where(Notification.link == f"/contracts?id={contract.id}")
                    .where(Notification.title.contains("Sắp hết hạn"))
                ).first()
                
                if not existing:
                    notif = Notification(
                        user_id=admin.id,
                        title=f"Hợp đồng sắp hết hạn: {contract.code}",
                        message=f"Hợp đồng '{contract.name}' sẽ hết hạn vào ngày {contract.end_date.strftime('%d/%m/%Y')}.",
                        type="warning",
                        link=f"/contracts?id={contract.id}"
                    )
                    session.add(notif)
        
        session.commit()
        logger.info(f"Checked and created {len(expiring)} notifications for expiring contracts.")

def start_notification_worker():
    scheduler = BackgroundScheduler()
    # Check every day at 8:00 AM (or just every 24 hours for now)
    scheduler.add_job(check_expiring_contracts, 'interval', hours=24)
    # Run once at startup
    scheduler.add_job(check_expiring_contracts, 'date', run_date=datetime.now() + timedelta(seconds=10))
    scheduler.start()
    logger.info("Notification worker started.")
