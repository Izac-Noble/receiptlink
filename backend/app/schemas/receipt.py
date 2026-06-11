from datetime import date
from decimal import Decimal

from pydantic import BaseModel, ConfigDict

from app.schemas.transaction import TransactionRead


class ReceiptRead(BaseModel):
    id: int
    file_path: str
    merchant: str | None
    receipt_date: date | None
    amount: Decimal | None
    tax_amount: Decimal | None
    raw_ocr_text: str
    line_items: list[dict]

    model_config = ConfigDict(from_attributes=True)


class MatchCandidate(BaseModel):
    transaction: TransactionRead
    confidence_score: float
    merchant_score: float
    amount_score: float
    date_score: float
    auto_attached: bool = False


class ReceiptUploadResponse(BaseModel):
    receipt: ReceiptRead
    candidates: list[MatchCandidate]
