"use client";

import { FileText, Mail } from "lucide-react";
import { useData } from "@/lib/data-store";
import { cn } from "@/lib/cn";
import type { DateRange, Filters, SourceType } from "@/lib/types";

export function FilterBar({ filters, onChange }: { filters: Filters; onChange: (f: Filters) => void }) {
  const { documents } = useData();
  const toggle = (t: SourceType) => {
    const has = filters.sourceTypes.includes(t);
    const next = has ? filters.sourceTypes.filter((x) => x !== t) : [...filters.sourceTypes, t];
    if (next.length) onChange({ ...filters, sourceTypes: next });
  };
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
      <select aria-label="Document" className={cn(select, "max-w-[180px]")} value={filters.docId} onChange={(e) => onChange({ ...filters, docId: e.target.value })}>
        <option value="all">All documents</option>
        {documents.filter((d) => d.status === "ready").map((d) => <option key={d.id} value={d.id}>{d.filename}</option>)}
      </select>
    </div>
  );
}

export const defaultFilters: Filters = { sourceTypes: ["file", "email"], range: "any", docId: "all" };
