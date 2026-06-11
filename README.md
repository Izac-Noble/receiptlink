# ReceiptLink

ReceiptLink is a full-stack fintech MVP that links uploaded receipts to card transactions using OCR output and a weighted matching algorithm.

## What It Demonstrates

- JWT authentication with protected API routes
- Transaction search, category filtering, CSV import, and mock data seeding
- Receipt upload for JPG, PNG, and PDF files
- OCR extraction through local Tesseract when available
- Structured receipt parsing for merchant, date, total, tax, and line items
- Automatic matching based on merchant similarity, amount similarity, and date proximity
- Transaction detail views with receipt data, OCR text, and match confidence
- A seed-stage product UI built with Next.js, React, TypeScript, and Tailwind CSS

## Architecture

```text
frontend/
  Next.js app router UI
  local JWT session storage
  transaction dashboard and receipt upload flow

backend/
  FastAPI application
  SQLAlchemy models
  JWT auth
  OCR and matching services
  SQLite by default, PostgreSQL-ready through DATABASE_URL
```

## Matching Formula

```text
score = merchant_score * 0.5 + amount_score * 0.3 + date_score * 0.2
```

Receipts are automatically attached when the best candidate score is at least `0.82`. Otherwise the API returns ranked suggestions that the user can manually attach.

## Local Setup

### Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload
```

The API runs at `http://localhost:8000`.

For image OCR, install the Tesseract system binary:

```bash
brew install tesseract poppler
```

Without Tesseract, uploads still work and the app records an OCR-unavailable message for demo resilience.

### Frontend

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

The web app runs at `http://localhost:3000`.

## Demo Flow

1. Register with the prefilled demo credentials.
2. Click `Import Demo` to load sample financial transactions.
3. Upload a JPG, PNG, or PDF receipt.
4. Review extracted receipt fields and ranked match candidates.
5. Open a transaction to inspect receipt data, OCR text, line items, and match confidence.

## CSV Import Format

The transaction CSV importer accepts these headers:

```csv
merchant,amount,transaction_date,category
Walmart Supercenter,42.81,2026-06-10,Groceries
```

`category` is optional; ReceiptLink will infer a category from known merchant keywords when it is missing.

## Production Path

The MVP is intentionally shaped so production upgrades are direct:

- Swap SQLite for PostgreSQL with `DATABASE_URL`.
- Replace local receipt storage with S3 behind the same `file_path` boundary.
- Add Plaid transaction sync behind the transaction creation API.
- Add OCR.space or Google Vision as alternate OCR providers.
- Add warranty, return-window, subscription, and expense-report services from the structured receipt data.
