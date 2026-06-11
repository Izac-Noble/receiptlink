"use client";

import { FormEvent, useState } from "react";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { login } from "@/lib/api";

export function AuthPanel({ onAuthenticated }: { onAuthenticated: () => void }) {
  const [mode, setMode] = useState<"login" | "register">("register");
  const [email, setEmail] = useState("founder@receiptlink.dev");
  const [password, setPassword] = useState("receiptlink-demo");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      await login(email, password, mode);
      onAuthenticated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-paper">
      <section className="mx-auto grid min-h-screen max-w-6xl grid-cols-1 gap-8 px-5 py-8 lg:grid-cols-[1fr_420px] lg:items-center">
        <div className="space-y-8">
          <div>
            <div className="mb-5 inline-flex items-center gap-2 border border-line bg-white px-3 py-2 text-sm font-medium text-steel">
              <LockKeyhole size={16} />
              Secure receipt intelligence
            </div>
            <h1 className="max-w-3xl text-5xl font-semibold leading-tight tracking-normal text-ink md:text-7xl">
              ReceiptLink
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-steel">
              A banking-grade workspace that links receipts to card transactions, reveals OCR purchase data,
              and surfaces match confidence at the moment a user needs proof of purchase.
            </p>
          </div>

          <div className="grid max-w-3xl grid-cols-1 border border-line bg-white shadow-soft md:grid-cols-3">
            {[
              ["OCR pipeline", "Merchant, dates, totals, tax, and line items"],
              ["Matching engine", "Weighted merchant, amount, and date scoring"],
              ["Fintech UX", "Search, filters, protected detail pages, and receipts"]
            ].map(([title, copy]) => (
              <div key={title} className="border-b border-line p-5 md:border-b-0 md:border-r last:md:border-r-0">
                <p className="font-semibold text-ink">{title}</p>
                <p className="mt-2 text-sm leading-6 text-steel">{copy}</p>
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={submit} className="border border-line bg-white p-6 shadow-soft">
          <div className="mb-6 flex border border-line bg-paper p-1">
            <button
              type="button"
              onClick={() => setMode("register")}
              className={`focus-ring flex-1 px-4 py-2 text-sm font-semibold ${
                mode === "register" ? "bg-ink text-white" : "text-steel"
              }`}
            >
              Register
            </button>
            <button
              type="button"
              onClick={() => setMode("login")}
              className={`focus-ring flex-1 px-4 py-2 text-sm font-semibold ${
                mode === "login" ? "bg-ink text-white" : "text-steel"
              }`}
            >
              Login
            </button>
          </div>

          <label className="mb-4 block">
            <span className="mb-2 block text-sm font-semibold text-ink">Email</span>
            <input
              className="focus-ring w-full border border-line bg-white px-3 py-3"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>

          <label className="mb-5 block">
            <span className="mb-2 block text-sm font-semibold text-ink">Password</span>
            <input
              className="focus-ring w-full border border-line bg-white px-3 py-3"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={8}
              required
            />
          </label>

          {error ? <p className="mb-4 border border-coral bg-[#fff2ed] px-3 py-2 text-sm text-coral">{error}</p> : null}

          <button
            disabled={loading}
            className="focus-ring flex w-full items-center justify-center gap-2 bg-ink px-4 py-3 font-semibold text-white disabled:opacity-60"
          >
            {loading ? "Working..." : mode === "register" ? "Create workspace" : "Enter workspace"}
            <ArrowRight size={18} />
          </button>
        </form>
      </section>
    </main>
  );
}
