from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path


@dataclass(frozen=True)
class OCRResult:
    merchant: str | None
    receipt_date: date | None
    amount: Decimal | None
    tax_amount: Decimal | None
    raw_text: str
    line_items: list[dict]


def extract_text(file_path: Path) -> str:
    suffix = file_path.suffix.lower()
    try:
        if suffix in {".jpg", ".jpeg", ".png"}:
            import pytesseract
            from PIL import Image

            return pytesseract.image_to_string(Image.open(file_path))
        if suffix == ".pdf":
            import pytesseract
            from pdf2image import convert_from_path

            pages = convert_from_path(file_path, first_page=1, last_page=2)
            return "\n".join(pytesseract.image_to_string(page) for page in pages)
    except Exception as exc:
        return f"OCR unavailable for {file_path.name}: {exc}"
    return ""


def parse_receipt_text(raw_text: str, fallback_filename: str = "") -> OCRResult:
    lines = [line.strip() for line in raw_text.splitlines() if line.strip()]
    merchant = _merchant_from_lines(lines) or _merchant_from_filename(fallback_filename)
    receipt_date = _date_from_text(raw_text)
    amount = _amount_from_text(raw_text, ["total", "amount paid", "balance due"])
    tax_amount = _amount_from_text(raw_text, ["tax", "sales tax"])
    line_items = _line_items_from_lines(lines)
    return OCRResult(merchant, receipt_date, amount, tax_amount, raw_text, line_items)


def _merchant_from_lines(lines: list[str]) -> str | None:
    for line in lines[:6]:
        cleaned = re.sub(r"[^A-Za-z0-9 &'\\.-]", "", line).strip()
        if len(cleaned) >= 3 and not re.search(r"\d{3,}", cleaned):
            return cleaned[:80]
    return None


def _merchant_from_filename(filename: str) -> str | None:
    stem = Path(filename).stem.replace("_", " ").replace("-", " ").strip()
    return stem.title() if stem else None


def _date_from_text(text: str) -> date | None:
    patterns = [
        r"\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b",
        r"\b(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})\b",
    ]
    for pattern in patterns:
        match = re.search(pattern, text)
        if not match:
            continue
        parts = [int(part) for part in match.groups()]
        try:
            if len(str(match.group(1))) == 4:
                return date(parts[0], parts[1], parts[2])
            year = parts[2] + 2000 if parts[2] < 100 else parts[2]
            return date(year, parts[0], parts[1])
        except ValueError:
            continue
    for fmt in ("%b %d %Y", "%B %d %Y"):
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            pass
    return None


def _amount_from_text(text: str, labels: list[str]) -> Decimal | None:
    for label in labels:
        pattern = rf"{label}[^0-9$-]*\$?(\d+[\.,]\d{{2}})"
        match = re.search(pattern, text, flags=re.IGNORECASE)
        if match:
            return Decimal(match.group(1).replace(",", "."))
    amounts = re.findall(r"\$?(\d+[\.,]\d{2})", text)
    if not amounts:
        return None
    return max(Decimal(amount.replace(",", ".")) for amount in amounts)


def _line_items_from_lines(lines: list[str]) -> list[dict]:
    items = []
    for line in lines:
        match = re.search(r"(.+?)\s+\$?(\d+[\.,]\d{2})$", line)
        if not match:
            continue
        name = match.group(1).strip()
        if name.lower() in {"total", "subtotal", "tax", "amount paid"}:
            continue
        items.append({"name": name[:80], "amount": match.group(2).replace(",", ".")})
    return items[:20]
