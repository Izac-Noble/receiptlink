"use client";

import { ChangeEvent, useEffect, useMemo, useState } from "react";
import { FileUp, Link2, LogOut, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { apiFetch, clearToken, MatchCandidate, ReceiptUploadResponse, Transaction } from "@/lib/api";
import { currency, percent, prettyDate } from "@/lib/format";

type DetailPayload = {
  transaction: Transaction;
  receipt: {
    id: number;
    merchant?: string | null;
    receipt_date?: string | null;
    amount?: string | null;
    tax_amount?: string | null;
    raw_ocr_text: string;
    line_items: Array<{ name: string; amount: string }>;
  } | null;
  match: { confidence_score: number; created_at: string } | null;
};

export function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<DetailPayload | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [merchant, setMerchant] = useState("");
  const [uploadResult, setUploadResult] = useState<ReceiptUploadResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");

  const categories = useMemo(
    () => Array.from(new Set(transactions.map((transaction) => transaction.category))).sort(),
    [transactions]
  );

  async function loadTransactions() {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (category) params.set("category", category);
    if (merchant) params.set("merchant", merchant);
    const data = await apiFetch<Transaction[]>(`/transactions?${params.toString()}`);
    setTransactions(data);
    if (!selectedId && data[0]) setSelectedId(data[0].id);
  }

  async function loadDetail(id: number) {
    const data = await apiFetch<DetailPayload>(`/transactions/${id}`);
    setDetail(data);
  }

  useEffect(() => {
    loadTransactions().catch((error) => setNotice(error.message));
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      loadTransactions().catch((error) => setNotice(error.message));
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [search, category, merchant]);

  useEffect(() => {
    if (selectedId) loadDetail(selectedId).catch((error) => setNotice(error.message));
  }, [selectedId]);

  async function seed() {
    setLoading(true);
    setNotice("");
    try {
      await apiFetch<Transaction[]>("/transactions/seed", { method: "POST" });
      await loadTransactions();
      setNotice("Demo transactions imported.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Import failed");
    } finally {
      setLoading(false);
    }
  }

  async function uploadReceipt(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setNotice("");
    const form = new FormData();
    form.append("file", file);
    try {
      const result = await apiFetch<ReceiptUploadResponse>("/receipts/upload", { method: "POST", body: form });
      setUploadResult(result);
      await loadTransactions();
      if (result.candidates[0]) setSelectedId(result.candidates[0].transaction.id);
      setNotice(result.candidates.some((candidate) => candidate.auto_attached) ? "Receipt auto-attached." : "Receipt processed with suggested matches.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Receipt upload failed");
    } finally {
      setLoading(false);
      event.target.value = "";
    }
  }

  async function attach(candidate: MatchCandidate) {
    if (!uploadResult) return;
    await apiFetch(`/receipts/${uploadResult.receipt.id}/attach/${candidate.transaction.id}`, { method: "POST" });
    await loadTransactions();
    setSelectedId(candidate.transaction.id);
    setNotice("Receipt attached to selected transaction.");
  }

  function logout() {
    clearToken();
    onLogout();
  }

  const matched = transactions.filter((transaction) => transaction.receipt_id).length;
  const totalSpend = transactions.reduce((sum, transaction) => sum + Number(transaction.amount), 0);

  return (
    <main className="min-h-screen bg-paper">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div>
            <p className="text-sm font-semibold text-steel">ReceiptLink</p>
            <h1 className="text-2xl font-semibold text-ink">Transaction Intelligence</h1>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={seed} className="focus-ring flex items-center gap-2 border border-line bg-white px-3 py-2 text-sm font-semibold text-ink">
              <RefreshCw size={16} /> Import Demo
            </button>
            <label className="focus-ring flex cursor-pointer items-center gap-2 bg-ink px-3 py-2 text-sm font-semibold text-white">
              <FileUp size={16} /> Upload Receipt
              <input className="hidden" type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={uploadReceipt} />
            </label>
            <button onClick={logout} className="focus-ring border border-line bg-white p-2 text-steel" aria-label="Log out">
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>

      <section className="mx-auto grid max-w-7xl grid-cols-1 gap-5 px-5 py-5 xl:grid-cols-[360px_1fr]">
        <aside className="space-y-4">
          <div className="grid grid-cols-3 border border-line bg-white shadow-soft">
            <Metric label="Transactions" value={transactions.length.toString()} />
            <Metric label="Matched" value={`${matched}`} />
            <Metric label="Spend" value={currency(totalSpend)} />
          </div>

          <div className="border border-line bg-white p-4 shadow-soft">
            <div className="mb-3 flex items-center gap-2 border border-line px-3 py-2">
              <Search size={16} className="text-steel" />
              <input className="focus-ring w-full border-0 bg-transparent text-sm outline-none" placeholder="Search merchant" value={search} onChange={(event) => setSearch(event.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input className="focus-ring border border-line px-3 py-2 text-sm" placeholder="Merchant filter" value={merchant} onChange={(event) => setMerchant(event.target.value)} />
              <select className="focus-ring border border-line px-3 py-2 text-sm" value={category} onChange={(event) => setCategory(event.target.value)}>
                <option value="">All categories</option>
                {categories.map((item) => <option key={item}>{item}</option>)}
              </select>
            </div>
          </div>

          <div className="max-h-[640px] overflow-auto border border-line bg-white shadow-soft">
            {transactions.map((transaction) => (
              <button
                key={transaction.id}
                onClick={() => setSelectedId(transaction.id)}
                className={`focus-ring w-full border-b border-line p-4 text-left hover:bg-mint/40 ${
                  selectedId === transaction.id ? "bg-mint" : "bg-white"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-ink">{transaction.merchant}</p>
                    <p className="mt-1 text-sm text-steel">{prettyDate(transaction.transaction_date)} · {transaction.category}</p>
                  </div>
                  <p className="font-semibold text-ink">{currency(transaction.amount)}</p>
                </div>
                <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-steel">
                  <Link2 size={14} />
                  {percent(transaction.match_confidence)}
                </div>
              </button>
            ))}
          </div>
        </aside>

        <section className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_340px]">
          <TransactionDetail detail={detail} />
          <MatchPanel uploadResult={uploadResult} onAttach={attach} loading={loading} notice={notice} />
        </section>
      </section>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-r border-line p-4 last:border-r-0">
      <p className="text-xs font-semibold uppercase tracking-normal text-steel">{label}</p>
      <p className="mt-2 text-xl font-semibold text-ink">{value}</p>
    </div>
  );
}

function TransactionDetail({ detail }: { detail: DetailPayload | null }) {
  if (!detail) {
    return <div className="border border-line bg-white p-6 shadow-soft">Select a transaction to inspect receipt intelligence.</div>;
  }
  return (
    <div className="space-y-5">
      <div className="border border-line bg-white p-6 shadow-soft">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-steel">{detail.transaction.category}</p>
            <h2 className="mt-1 text-3xl font-semibold text-ink">{detail.transaction.merchant}</h2>
            <p className="mt-2 text-steel">{prettyDate(detail.transaction.transaction_date)}</p>
          </div>
          <div className="text-right">
            <p className="text-3xl font-semibold text-ink">{currency(detail.transaction.amount)}</p>
            <p className="mt-2 text-sm font-semibold text-steel">Match {percent(detail.match?.confidence_score)}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="border border-line bg-white p-5 shadow-soft">
          <h3 className="mb-4 flex items-center gap-2 font-semibold text-ink"><ShieldCheck size={18} /> Receipt Data</h3>
          {detail.receipt ? (
            <dl className="space-y-3 text-sm">
              <Row label="Merchant" value={detail.receipt.merchant ?? "Unknown"} />
              <Row label="Receipt date" value={prettyDate(detail.receipt.receipt_date)} />
              <Row label="Receipt total" value={currency(detail.receipt.amount)} />
              <Row label="Tax" value={detail.receipt.tax_amount ? currency(detail.receipt.tax_amount) : "Not detected"} />
            </dl>
          ) : (
            <p className="text-sm leading-6 text-steel">No receipt is attached yet. Upload one to run OCR and matching.</p>
          )}
        </div>

        <div className="border border-line bg-white p-5 shadow-soft">
          <h3 className="mb-4 font-semibold text-ink">Line Items</h3>
          {detail.receipt?.line_items.length ? (
            <div className="space-y-2">
              {detail.receipt.line_items.map((item) => (
                <div key={`${item.name}-${item.amount}`} className="flex justify-between border-b border-line pb-2 text-sm">
                  <span>{item.name}</span>
                  <span className="font-semibold">{currency(item.amount)}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm leading-6 text-steel">Line items will appear when OCR can identify item-price rows.</p>
          )}
        </div>
      </div>

      <div className="border border-line bg-white p-5 shadow-soft">
        <h3 className="mb-3 font-semibold text-ink">OCR Text</h3>
        <pre className="max-h-72 overflow-auto whitespace-pre-wrap bg-paper p-4 text-sm leading-6 text-steel">
          {detail.receipt?.raw_ocr_text || "Upload a receipt to capture OCR output."}
        </pre>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-line pb-2">
      <dt className="text-steel">{label}</dt>
      <dd className="font-semibold text-ink">{value}</dd>
    </div>
  );
}

function MatchPanel({ uploadResult, onAttach, loading, notice }: { uploadResult: ReceiptUploadResponse | null; onAttach: (candidate: MatchCandidate) => void; loading: boolean; notice: string }) {
  return (
    <aside className="space-y-4">
      <div className="border border-line bg-white p-5 shadow-soft">
        <h3 className="font-semibold text-ink">Matching Queue</h3>
        <p className="mt-2 text-sm leading-6 text-steel">{loading ? "Processing receipt..." : notice || "Upload JPG, PNG, or PDF receipts to generate match candidates."}</p>
      </div>
      {uploadResult?.candidates.map((candidate) => (
        <div key={candidate.transaction.id} className="border border-line bg-white p-5 shadow-soft">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-semibold text-ink">{candidate.transaction.merchant}</p>
              <p className="mt-1 text-sm text-steel">{prettyDate(candidate.transaction.transaction_date)}</p>
            </div>
            <p className="font-semibold text-ink">{percent(candidate.confidence_score)}</p>
          </div>
          <div className="mt-4 space-y-2 text-sm text-steel">
            <ScoreBar label="Merchant" value={candidate.merchant_score} />
            <ScoreBar label="Amount" value={candidate.amount_score} />
            <ScoreBar label="Date" value={candidate.date_score} />
          </div>
          <button onClick={() => onAttach(candidate)} className="focus-ring mt-4 w-full bg-ink px-3 py-2 text-sm font-semibold text-white">
            {candidate.auto_attached ? "Attached automatically" : "Attach this receipt"}
          </button>
        </div>
      ))}
    </aside>
  );
}

function ScoreBar({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="mb-1 flex justify-between">
        <span>{label}</span>
        <span>{percent(value)}</span>
      </div>
      <div className="h-2 bg-paper">
        <div className="h-2 bg-coral" style={{ width: `${Math.max(4, value * 100)}%` }} />
      </div>
    </div>
  );
}
