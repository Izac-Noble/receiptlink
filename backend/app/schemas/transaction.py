from datetime import date
from decimal import Decimal

from pydantic import BaseModel, ConfigDict


class TransactionCreate(BaseModel):
    merchant: str
    amount: Decimal
    transaction_date: date
    category: str = "Uncategorized"


class TransactionRead(TransactionCreate):
    id: int
    match_confidence: float | None = None
    receipt_id: int | None = None

    model_config = ConfigDict(from_attributes=True)
