import csv
import json
from datetime import date
from decimal import Decimal
from io import StringIO

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models import Match, Receipt, Transaction, User
from app.schemas.transaction import TransactionCreate, TransactionRead
from app.services.categorizer import categorize_merchant

router = APIRouter(prefix="/transactions", tags=["transactions"])


@router.get("", response_model=list[TransactionRead])
def list_transactions(
    search: str | None = None,
    merchant: str | None = None,
    category: str | None = None,
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Transaction).filter(Transaction.user_id == current_user.id)
    if search:
        query = query.filter(Transaction.merchant.ilike(f"%{search}%"))
    if merchant:
        query = query.filter(Transaction.merchant.ilike(f"%{merchant}%"))
    if category:
        query = query.filter(Transaction.category == category)
    if start_date:
        query = query.filter(Transaction.transaction_date >= start_date)
    if end_date:
        query = query.filter(Transaction.transaction_date <= end_date)

    transactions = query.order_by(Transaction.transaction_date.desc()).all()
    return [_read_transaction(db, transaction) for transaction in transactions]


@router.post("", response_model=TransactionRead)
def create_transaction(
    payload: TransactionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    transaction = Transaction(user_id=current_user.id, **payload.model_dump())
    db.add(transaction)
    db.commit()
    db.refresh(transaction)
    return _read_transaction(db, transaction)


@router.post("/seed", response_model=list[TransactionRead])
def seed_transactions(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    data_path = __import__("pathlib").Path(__file__).resolve().parents[1] / "data" / "mock_transactions.json"
    payload = json.loads(data_path.read_text())
    created = []
    for row in payload:
        exists = (
            db.query(Transaction)
            .filter(
                Transaction.user_id == current_user.id,
                Transaction.merchant == row["merchant"],
                Transaction.amount == Decimal(row["amount"]),
                Transaction.transaction_date == date.fromisoformat(row["transaction_date"]),
            )
            .first()
        )
        if exists:
            created.append(exists)
            continue
        transaction = Transaction(
            user_id=current_user.id,
            merchant=row["merchant"],
            amount=Decimal(row["amount"]),
            transaction_date=date.fromisoformat(row["transaction_date"]),
            category=row.get("category") or categorize_merchant(row["merchant"]),
        )
        db.add(transaction)
        created.append(transaction)
    db.commit()
    return [_read_transaction(db, transaction) for transaction in created]


@router.post("/import-csv", response_model=list[TransactionRead])
async def import_csv(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    content = (await file.read()).decode("utf-8-sig")
    reader = csv.DictReader(StringIO(content))
    created = []
    for row in reader:
        merchant = row.get("merchant") or row.get("Merchant") or ""
        amount = row.get("amount") or row.get("Amount") or "0"
        transaction_date = row.get("transaction_date") or row.get("date") or row.get("Date")
        category = row.get("category") or row.get("Category") or categorize_merchant(merchant)
        transaction = Transaction(
            user_id=current_user.id,
            merchant=merchant,
            amount=Decimal(str(amount).replace("$", "").replace(",", "")),
            transaction_date=date.fromisoformat(str(transaction_date)),
            category=category,
        )
        db.add(transaction)
        created.append(transaction)
    db.commit()
    return [_read_transaction(db, transaction) for transaction in created]


@router.get("/{transaction_id}")
def get_transaction(
    transaction_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    transaction = (
        db.query(Transaction)
        .filter(Transaction.id == transaction_id, Transaction.user_id == current_user.id)
        .first()
    )
    if not transaction:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transaction not found")
    match = (
        db.query(Match)
        .filter(Match.transaction_id == transaction.id)
        .order_by(Match.confidence_score.desc())
        .first()
    )
    receipt = db.query(Receipt).filter(Receipt.id == match.receipt_id).first() if match else None
    return {
        "transaction": _read_transaction(db, transaction).model_dump(),
        "receipt": _receipt_payload(receipt) if receipt else None,
        "match": {"confidence_score": match.confidence_score, "created_at": match.created_at} if match else None,
    }


def _read_transaction(db: Session, transaction: Transaction) -> TransactionRead:
    match = (
        db.query(Match)
        .filter(Match.transaction_id == transaction.id)
        .order_by(Match.confidence_score.desc())
        .first()
    )
    return TransactionRead(
        id=transaction.id,
        merchant=transaction.merchant,
        amount=transaction.amount,
        transaction_date=transaction.transaction_date,
        category=transaction.category,
        match_confidence=match.confidence_score if match else None,
        receipt_id=match.receipt_id if match else None,
    )


def _receipt_payload(receipt: Receipt | None):
    if receipt is None:
        return None
    return {
        "id": receipt.id,
        "file_path": receipt.file_path,
        "merchant": receipt.merchant,
        "receipt_date": receipt.receipt_date,
        "amount": receipt.amount,
        "tax_amount": receipt.tax_amount,
        "raw_ocr_text": receipt.raw_ocr_text,
        "line_items": json.loads(receipt.line_items_json or "[]"),
    }
