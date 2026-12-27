"use client";

import { FileText, Mail, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Citation } from "@/lib/types";

export function SourcePanel({ citation, onClose }: { citation: Citation; onClose: () => void }) {
  const isEmail = citation.sourceType === "email";
  return (
    <aside className="animate-slide-in absolute inset-y-0 right-0 z-20 flex w-full max-w-sm flex-col border-l border-border bg-surface shadow-2xl" aria-label="Source details">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="text-sm font-bold">Source [{citation.n}]</h2>
        <button onClick={onClose} aria-label="Close source panel" className="rounded p-1 text-muted hover:bg-surface-2 hover:text-foreground"><X className="h-4 w-4" /></button>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-primary-soft text-primary-soft-fg">
            {isEmail ? <Mail className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
          </div>
          <div className="min-w-0">
            <p className="break-words text-sm font-semibold">{citation.filename}</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              <Badge tone="primary">{isEmail ? "Email" : "File"}</Badge>
              {citation.page && <Badge>Page {citation.page}</Badge>}
              <Badge tone="success">{Math.round(citation.score * 100)}% match</Badge>
            </div>
          </div>
        </div>

        {isEmail && (
          <dl className="grid grid-cols-[64px_1fr] gap-y-1.5 rounded-[8px] bg-surface-2 p-3 text-xs">
            <dt className="text-muted">From</dt><dd className="truncate font-mono">{citation.sender}</dd>
            <dt className="text-muted">Date</dt><dd>{citation.date ? new Date(citation.date).toLocaleDateString(undefined, { dateStyle: "medium" }) : "-"}</dd>
          </dl>
        )}

        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">Retrieved passage</p>
          <blockquote className="rounded-r-[8px] border-l-[3px] border-primary bg-primary-soft/60 p-3 text-sm leading-relaxed">
            <mark className="bg-transparent text-foreground">{citation.snippet}</mark>
          </blockquote>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">Retrieval score</p>
          <div className="h-2 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-primary" style={{ width: `${citation.score * 100}%` }} /></div>
          <p className="mt-1.5 font-mono text-xs text-muted">relevance score {citation.score.toFixed(2)}</p>
        </div>
      </div>
    </aside>
  );
}
