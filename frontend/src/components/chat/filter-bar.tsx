"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, FileText, Mail } from "lucide-react";
import { useData } from "@/lib/data-store";
import { cn } from "@/lib/cn";
import type { DateRange, Filters, SourceType } from "@/lib/types";

export function FilterBar({ filters, onChange }: { filters: Filters; onChange: (f: Filters) => void }) {
  const { documents } = useData();
  const [open, setOpen] = useState(false);
  const popRef = useRef<HTMLDivElement>(null);
  const readyDocs = documents.filter((d) => d.status === "ready");

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggle = (t: SourceType) => {
    const has = filters.sourceTypes.includes(t);
    const next = has ? filters.sourceTypes.filter((x) => x !== t) : [...filters.sourceTypes, t];
    if (next.length) onChange({ ...filters, sourceTypes: next });
  };

  const toggleDoc = (id: string) => {
    const has = filters.docIds.includes(id);
    const next = has ? filters.docIds.filter((x) => x !== id) : [...filters.docIds, id];
    onChange({ ...filters, docIds: next });
  };

  const docLabel =
    filters.docIds.length === 0
      ? "All documents"
      : filters.docIds.length === 1
        ? readyDocs.find((d) => d.id === filters.docIds[0])?.filename ?? "1 document"
        : `${filters.docIds.length} documents`;

  const chip = (t: SourceType, label: string, Icon: typeof FileText) => {
    const on = filters.sourceTypes.includes(t);
    return (
      <button key={t} type="button" onClick={() => toggle(t)} aria-pressed={on}
        className={cn("inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors",
          on ? "border-primary/40 bg-primary-soft text-primary-soft-fg" : "border-border text-muted hover:bg-surface-2")}>
        <Icon className="h-3 w-3" />{label}
      </button>
    );
  };
  const select = "h-7 cursor-pointer rounded-full border border-border bg-surface px-2.5 text-xs text-muted focus:border-primary focus:outline-none";
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Search filters">
      {chip("file", "Files", FileText)}
      {chip("email", "Email", Mail)}
      <select aria-label="Date range" className={select} value={filters.range} onChange={(e) => onChange({ ...filters, range: e.target.value as DateRange })}>
        <option value="any">Any time</option>
        <option value="7d">Last 7 days</option>
        <option value="30d">Last 30 days</option>
        <option value="1y">Last year</option>
      </select>

      <div ref={popRef} className="relative">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label="Select documents"
          className={cn(
            "inline-flex h-7 max-w-[200px] cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs transition-colors",
            filters.docIds.length > 0
              ? "border-primary/40 bg-primary-soft font-medium text-primary-soft-fg"
              : "border-border bg-surface text-muted hover:bg-surface-2",
          )}
        >
          <span className="truncate">{docLabel}</span>
          <ChevronDown className="h-3 w-3 shrink-0" />
        </button>

        {open && (
          <div className="animate-fade-up absolute bottom-9 left-0 z-30 w-64 rounded-[10px] border border-border bg-surface p-1.5 shadow-lg">
            <button
              type="button"
              onClick={() => { onChange({ ...filters, docIds: [] }); setOpen(false); }}
              className={cn(
                "flex w-full cursor-pointer items-center justify-between rounded-[6px] px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-surface-2",
                filters.docIds.length === 0 && "font-medium text-primary",
              )}
            >
              <span>All documents</span>
              {filters.docIds.length === 0 && <Check className="h-3.5 w-3.5" />}
            </button>
            {readyDocs.length > 0 && <div className="my-1 border-t border-border" />}
            <div className="max-h-48 space-y-0.5 overflow-y-auto">
              {readyDocs.map((d) => {
                const checked = filters.docIds.includes(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => toggleDoc(d.id)}
                    className={cn(
                      "flex w-full cursor-pointer items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-surface-2",
                      checked && "bg-primary-soft/60 font-medium text-foreground",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border",
                        checked ? "border-primary bg-primary text-white" : "border-border bg-background",
                      )}
                    >
                      {checked && <Check className="h-2.5 w-2.5" />}
                    </span>
                    <span className="truncate">{d.filename}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export const defaultFilters: Filters = { sourceTypes: ["file", "email"], range: "any", docIds: [] };
