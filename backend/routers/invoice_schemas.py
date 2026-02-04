from typing import Optional
from datetime import datetime
from pydantic import BaseModel
from models import InvoiceStatus

class InvoiceUpdate(BaseModel):
    status: Optional[InvoiceStatus] = None
    amount: Optional[float] = None
    issue_date: Optional[datetime] = None
