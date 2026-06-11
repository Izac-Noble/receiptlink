from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from difflib import SequenceMatcher

from app.models import Receipt, Transaction

AUTO_ATTACH_THRESHOLD = 0.82


@dataclass(frozen=True)
class MatchScore:
    transaction: Transaction
    confidence_score: float
    merchant_score: float
    amount_score: float
    date_score: float


def merchant_similarity(a: str | None, b: str | None) -> float:
    if not a or not b:
        return 0.0
    return SequenceMatcher(None, a.lower().strip(), b.lower().strip()).ratio()


def amount_similarity(receipt_amount: Decimal | None, transaction_amount: Decimal) -> float:
    if receipt_amount is None:
        return 0.0
    delta = abs(float(receipt_amount) - float(transaction_amount))
    if delta <= 0.01:
        return 1.0
    if delta <= 1:
        return max(0.75, 1 - delta / 4)
    return max(0.0, 1 - delta / 25)


def date_similarity(receipt_date: date | None, transaction_date: date) -> float:
    if receipt_date is None:
        return 0.0
    days = abs((receipt_date - transaction_date).days)
    if days == 0:
        return 1.0
    if days <= 2:
        return 0.85
    if days <= 7:
        return 0.55
    return max(0.0, 1 - days / 30)


def score_match(receipt: Receipt, transaction: Transaction) -> MatchScore:
    merchant_score = merchant_similarity(receipt.merchant, transaction.merchant)
    amount_score = amount_similarity(receipt.amount, transaction.amount)
    date_score = date_similarity(receipt.receipt_date, transaction.transaction_date)
    confidence = merchant_score * 0.5 + amount_score * 0.3 + date_score * 0.2
    return MatchScore(
        transaction=transaction,
        confidence_score=round(confidence, 4),
        merchant_score=round(merchant_score, 4),
        amount_score=round(amount_score, 4),
        date_score=round(date_score, 4),
    )


def rank_candidates(receipt: Receipt, transactions: list[Transaction], limit: int = 5) -> list[MatchScore]:
    scored = [score_match(receipt, transaction) for transaction in transactions]
    return sorted(scored, key=lambda item: item.confidence_score, reverse=True)[:limit]
