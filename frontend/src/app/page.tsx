"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Database, FileText, Mail, Moon, Server, Sun, XCircle } from "lucide-react";
import { fetchHealthStatus, type HealthStatus } from "@/lib/api";

export default function HomePage() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    fetchHealthStatus()
      .then((data) => {
        setHealth(data);
        setError(null);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Backend unreachable");
      })
      .finally(() => setLoading(false));
  }, []);

  const toggleTheme = () => {
    const html = document.documentElement;
    html.classList.toggle("dark");
    setIsDark(html.classList.contains("dark"));
  };

  return (
    <main className="mx-auto max-w-[1200px] px-6 py-10">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-[var(--border)] pb-6">
        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-[var(--primary)]">
            Phase 1 · M0 Foundation
          </span>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">
            Multi-Source RAG Search
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Unified natural-language search across PDFs, DOCX, TXT, and IMAP email with cited answers.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-medium transition-colors duration-150 hover:border-[var(--primary)]"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="rounded-[8px] bg-[var(--primary)] px-3 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[var(--primary-hover)]"
          >
            Get started
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="flex items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-medium transition-colors duration-150 hover:border-[var(--primary)]"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            <span>{isDark ? "Light" : "Dark"}</span>
          </button>
        </div>
      </header>

      {/* API Health Card */}
      <section className="mt-8 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Server className="h-5 w-5 text-[var(--primary)]" />
            <h2 className="text-lg font-semibold">Backend API Status</h2>
          </div>

          {loading ? (
            <span className="font-mono text-xs text-[var(--warning)]">
              Checking...
            </span>
          ) : health ? (
            <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--success)]">
              <CheckCircle2 className="h-4 w-4" />
              {health.status.toUpperCase()}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--danger)]">
              <XCircle className="h-4 w-4" />
              OFFLINE
            </span>
          )}
        </div>

        {health && (
          <dl className="mt-4 grid grid-cols-1 gap-4 border-t border-[var(--border)] pt-4 sm:grid-cols-3">
            <div>
              <dt className="text-xs text-[var(--muted)]">Service</dt>
              <dd className="mt-1 font-mono text-sm">{health.service}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--muted)]">Version</dt>
              <dd className="mt-1 font-mono text-sm">{health.version}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--muted)]">Environment</dt>
              <dd className="mt-1 font-mono text-sm">{health.environment}</dd>
            </div>
          </dl>
        )}

        {error && (
          <p className="mt-3 text-sm text-[var(--muted)]">
            API not reachable ({error}). Start the backend on{" "}
            <code className="font-mono text-[var(--foreground)]">localhost:8000</code>{" "}
            or run <code className="font-mono text-[var(--foreground)]">make up</code>.
          </p>
        )}
      </section>

      {/* Upcoming Modules Preview */}
      <section className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5">
          <FileText className="h-5 w-5 text-[var(--primary)]" />
          <h3 className="mt-3 font-semibold">Document Ingestion</h3>
          <p className="mt-1 text-sm text-[var(--muted)]">
            PDF, DOCX, and TXT parsing with chunking and background indexing (M2).
          </p>
        </div>

        <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5">
          <Mail className="h-5 w-5 text-[var(--primary)]" />
          <h3 className="mt-3 font-semibold">Email Connector</h3>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Incremental IMAP sync with encrypted credential storage (M4).
          </p>
        </div>

        <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5">
          <Database className="h-5 w-5 text-[var(--primary)]" />
          <h3 className="mt-3 font-semibold">Hybrid Retrieval</h3>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Vector + BM25 search with RRF fusion and cross-encoder reranking (M5–M6).
          </p>
        </div>
      </section>
    </main>
  );
}
