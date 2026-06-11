export type Transaction = {
  id: number;
  merchant: string;
  amount: string;
  transaction_date: string;
  category: string;
  match_confidence?: number | null;
  receipt_id?: number | null;
};

export type Receipt = {
  id: number;
  file_path: string;
  merchant?: string | null;
  receipt_date?: string | null;
  amount?: string | null;
  tax_amount?: string | null;
  raw_ocr_text: string;
  line_items: Array<{ name: string; amount: string }>;
};

export type MatchCandidate = {
  transaction: Transaction;
  confidence_score: number;
  merchant_score: number;
  amount_score: number;
  date_score: number;
  auto_attached: boolean;
};

export type ReceiptUploadResponse = {
  receipt: Receipt;
  candidates: MatchCandidate[];
};

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";

export function getToken() {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem("receiptlink_token");
}

export function setToken(token: string) {
  window.localStorage.setItem("receiptlink_token", token);
}

export function clearToken() {
  window.localStorage.removeItem("receiptlink_token");
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(`${API_URL}${path}`, {...options, headers});
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.detail ?? "Request failed");
  }
  return response.json();
}

export async function login(email: string, password: string, mode: "login" | "register") {
  const payload = await apiFetch<{ access_token: string }>(`/auth/${mode}`, {
    method: "POST",
    body: JSON.stringify({ email, password })
  });
  setToken(payload.access_token);
}
