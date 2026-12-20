"use client";

import { ArrowUp, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FilterBar } from "./filter-bar";
import type { Filters } from "@/lib/types";

export function Composer({ generating, filters, onFilters, onSend, onStop }: { generating: boolean; filters: Filters; onFilters: (f: Filters) => void; onSend: (text: string) => void; onStop: () => void }) {
  const [text, setText] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 180) + "px";
  }, [text]);

  const submit = () => {
    const t = text.trim();
    if (!t || generating) return;
    onSend(t);
    setText("");
  };

  return (
    <div className="border-t border-border bg-background px-4 pb-4 pt-3">
      <div className="mx-auto max-w-3xl space-y-2.5">
        <FilterBar filters={filters} onChange={onFilters} />
        <div className="flex items-end gap-2 rounded-[12px] border border-border bg-surface p-2 transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-[var(--ring)]">
          <textarea
            ref={ref}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }}
            placeholder="Ask about your documents and email…"
            aria-label="Message"
            className="max-h-[180px] flex-1 resize-none bg-transparent px-2 py-2 text-sm placeholder:text-muted/70 focus:outline-none"
          />
          {generating ? (
            <button onClick={onStop} aria-label="Stop generating" className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[8px] bg-foreground text-background transition-opacity hover:opacity-80">
              <Square className="h-3.5 w-3.5 fill-current" />
            </button>
          ) : (
            <button onClick={submit} disabled={!text.trim()} aria-label="Send message" className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[8px] bg-primary text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-40">
              <ArrowUp className="h-4 w-4" />
            </button>
          )}
        </div>
        <p className="text-center text-[11px] text-muted">Answers are generated only from your sources. Enter to send, Shift+Enter for a new line.</p>
      </div>
    </div>
  );
}
