import json
import shutil
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.db.session import get_db
from app.models import Match, Receipt, Transaction, User
from app.schemas.receipt import MatchCandidate, ReceiptRead, ReceiptUploadResponse
from app.schemas.transaction import TransactionRead
from app.services.matching import AUTO_ATTACH_THRESHOLD, rank_candidates
from app.services.ocr import extract_text, parse_receipt_text

router = APIRouter(prefix="/receipts", tags=["receipts"])

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".pdf"}


@router.post("/upload", response_model=ReceiptUploadResponse)
async def upload_receipt(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Use a JPG, PNG, or PDF receipt")

    settings = get_settings()
    receipt_dir = settings.storage_dir / str(current_user.id)
    receipt_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"{uuid4().hex}{suffix}"
    stored_path = receipt_dir / stored_name
    with stored_path.open("wb") as target:
        shutil.copyfileobj(file.file, target)

    raw_text = extract_text(stored_path)
    parsed = parse_receipt_text(raw_text, file.filename or stored_name)
    receipt = Receipt(
        user_id=current_user.id,
        file_path=str(stored_path),
        merchant=parsed.merchant,
        receipt_date=parsed.receipt_date,
        amount=parsed.amount,
        tax_amount=parsed.tax_amount,
        raw_ocr_text=parsed.raw_text,
        line_items_json=json.dumps(parsed.line_items),
    )
    db.add(receipt)
    db.commit()
    db.refresh(receipt)

    transactions = db.query(Transaction).filter(Transaction.user_id == current_user.id).all()
    ranked = rank_candidates(receipt, transactions)
    candidates = []
    for index, score in enumerate(ranked):
        auto_attached = index == 0 and score.confidence_score >= AUTO_ATTACH_THRESHOLD
        if auto_attached:
            match = Match(
                receipt_id=receipt.id,
                transaction_id=score.transaction.id,
                confidence_score=score.confidence_score,
            )
            db.add(match)
            db.commit()
        candidates.append(
            MatchCandidate(
                transaction=TransactionRead(
                    id=score.transaction.id,
                    merchant=score.transaction.merchant,
                    amount=score.transaction.amount,
                    transaction_date=score.transaction.transaction_date,
                    category=score.transaction.category,
                    match_confidence=score.confidence_score if auto_attached else None,
                    receipt_id=receipt.id if auto_attached else None,
                ),
                confidence_score=score.confidence_score,
                merchant_score=score.merchant_score,
                amount_score=score.amount_score,
                date_score=score.date_score,
                auto_attached=auto_attached,
            )
        )

    return ReceiptUploadResponse(receipt=_receipt_read(receipt), candidates=candidates)


@router.post("/{receipt_id}/attach/{transaction_id}")
def attach_receipt(
    receipt_id: int,
    transaction_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    receipt = db.query(Receipt).filter(Receipt.id == receipt_id, Receipt.user_id == current_user.id).first()
    transaction = (
        db.query(Transaction)
        .filter(Transaction.id == transaction_id, Transaction.user_id == current_user.id)
        .first()
    )
    if not receipt or not transaction:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Receipt or transaction not found")
    score = rank_candidates(receipt, [transaction], limit=1)[0]
    match = Match(receipt_id=receipt.id, transaction_id=transaction.id, confidence_score=score.confidence_score)
    db.add(match)
    db.commit()
    return {"attached": True, "confidence_score": score.confidence_score}


@router.get("/{receipt_id}/file")
def get_receipt_file(
    receipt_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    receipt = db.query(Receipt).filter(Receipt.id == receipt_id, Receipt.user_id == current_user.id).first()
    if not receipt or not Path(receipt.file_path).exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Receipt file not found")
    return FileResponse(receipt.file_path)


def _receipt_read(receipt: Receipt) -> ReceiptRead:
    return ReceiptRead(
        id=receipt.id,
        file_path=receipt.file_path,
        merchant=receipt.merchant,
        receipt_date=receipt.receipt_date,
        amount=receipt.amount,
        tax_amount=receipt.tax_amount,
        raw_ocr_text=receipt.raw_ocr_text,
        line_items=json.loads(receipt.line_items_json or "[]"),
    )
