"use client";

import { AlertCircle, ArrowUp, CheckCircle2, FileText, Loader2, Paperclip, Sparkles, Square, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FilterBar, MAX_DOCS } from "./filter-bar";
import { UsageGauge } from "./usage-gauge";
import { ALLOWED_EXT, MAX_SIZE_MB, useData } from "@/lib/data-store";
import { useToast } from "@/lib/toast";
import { cn } from "@/lib/cn";
import type { Filters, MessageAttachment } from "@/lib/types";

export function Composer({ usage, generating, filters, suggestions = [], onFilters, onSend, onStop }: { usage: { limit: number | null; remaining: number | null } | null; generating: boolean; filters: Filters; suggestions?: string[]; onFilters: (f: Filters) => void; onSend: (text: string, attachments?: MessageAttachment[]) => void; onStop: () => void }) {
  const { documents, uploadFiles } = useData();
  const toast = useToast();
  const [text, setText] = useState("");
  const [attached, setAttached] = useState<string[]>([]);
  const [drag, setDrag] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 180) + "px";
  }, [text]);

  const chips = attached.map((id) => documents.find((d) => d.id === id)).filter((d): d is NonNullable<typeof d> => !!d);
  const scopedDocs = filters.docIds
    .filter((id) => !attached.includes(id))
    .map((id) => documents.find((d) => d.id === id))
    .filter((d): d is NonNullable<typeof d> => !!d);
  const uploading = chips.some((d) => d.status === "queued" || d.status === "processing");

  const addFiles = (list: FileList | null) => {
    if (!list?.length) return;
    const { rejected, ids } = uploadFiles(Array.from(list));
    if (ids.length) setAttached((prev) => [...prev, ...ids]);
    if (rejected.length) toast({ tone: "error", title: "Some files were skipped", description: rejected.join(" · ") });
  };

  const buildAttachments = () => {
    const byId = new Map<string, MessageAttachment>();
    for (const d of chips) byId.set(d.id, { id: d.id, filename: d.filename });
    for (const d of scopedDocs) {
      if (!byId.has(d.id)) byId.set(d.id, { id: d.id, filename: d.filename });
    }
    const attachments = Array.from(byId.values());
    return attachments.length ? attachments : undefined;
  };

  const outOfQuestions = usage?.remaining === 0;

  const submit = () => {
    const t = text.trim();
    if (!t || generating || uploading || outOfQuestions) return;
    const attachments = buildAttachments();
    if ((attachments?.length ?? 0) > MAX_DOCS) {
      toast({ tone: "error", title: `Choose at most ${MAX_DOCS} documents`, description: "Remove some and send again." });
      return;
    }
    onSend(t, attachments);
    setText("");
    setAttached([]);
  };

  return (
    <div className="border-t border-border bg-background px-4 pb-4 pt-3">
      <div className="mx-auto max-w-3xl space-y-2.5">
        {!generating && !outOfQuestions && suggestions.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5" aria-label="Suggested questions">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted">
              <Sparkles className="h-3 w-3 text-primary" />
              Suggested:
            </span>
            {suggestions.map((q, i) => (
              <button
                key={q}
                type="button"
                onClick={() => onSend(q, buildAttachments())}
                className={
                  i === 0
                    ? "animate-fade-up cursor-pointer rounded-full border border-primary bg-primary-soft px-3 py-1 text-left text-xs font-semibold text-primary-soft-fg shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
                    : "cursor-pointer rounded-full border border-border bg-surface px-2.5 py-1 text-left text-xs text-foreground transition-colors hover:border-primary/50 hover:bg-primary-soft/60"
                }
              >
                {i === 0 && <span className="mr-1.5 rounded-full bg-primary px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">Next</span>}
                {q}
              </button>
            ))}
          </div>
        )}
        <FilterBar filters={filters} onChange={onFilters} />

        <div className="flex items-end gap-2 sm:gap-3">
          <div
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files); }}
            className={cn("min-w-0 flex-1 rounded-[12px] border bg-surface transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-[var(--ring)]", drag ? "border-primary bg-primary-soft" : "border-border")}
          >
            {(chips.length > 0 || scopedDocs.length > 0) && (
              <ul className="flex flex-wrap gap-2 border-b border-border p-2.5" aria-label="Attached files">
                {scopedDocs.map((d) => (
                  <li key={d.id} className="animate-fade-up flex max-w-[260px] items-center gap-2 rounded-[8px] border border-primary/30 bg-primary-soft/50 py-1.5 pl-2 pr-1.5 text-xs">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] bg-primary-soft text-primary-soft-fg"><FileText className="h-3.5 w-3.5" /></span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{d.filename}</span>
                      <span className="flex items-center gap-1 text-muted">
                        <CheckCircle2 className="h-3 w-3 text-success" />Selected
                      </span>
                    </span>
                    <button type="button" aria-label={`Clear ${d.filename}`} onClick={() => onFilters({ ...filters, docIds: filters.docIds.filter((x) => x !== d.id) })} className="shrink-0 cursor-pointer rounded p-1 text-muted hover:bg-surface-2 hover:text-foreground"><X className="h-3.5 w-3.5" /></button>
                  </li>
                ))}
                {chips.map((d) => {
                  const busy = d.status === "queued" || d.status === "processing";
                  return (
                    <li key={d.id} className="animate-fade-up flex max-w-[240px] items-center gap-2 rounded-[8px] border border-border bg-background py-1.5 pl-2 pr-1.5 text-xs">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] bg-primary-soft text-primary-soft-fg"><FileText className="h-3.5 w-3.5" /></span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{d.filename}</span>
                        <span className={cn("flex items-center gap-1", d.status === "failed" ? "text-danger" : "text-muted")}>
                          {busy ? <><Loader2 className="h-3 w-3 animate-spin" />Processing {d.progress}%</> : d.status === "failed" ? <><AlertCircle className="h-3 w-3" />Failed</> : <><CheckCircle2 className="h-3 w-3 text-success" />Ready</>}
                        </span>
                      </span>
                      <button type="button" aria-label={`Remove ${d.filename}`} onClick={() => setAttached((p) => p.filter((x) => x !== d.id))} className="shrink-0 cursor-pointer rounded p-1 text-muted hover:bg-surface-2 hover:text-foreground"><X className="h-3.5 w-3.5" /></button>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="flex items-end gap-1.5 p-2">
              <button type="button" onClick={() => fileRef.current?.click()} aria-label="Attach files" title={`Attach files (${ALLOWED_EXT.join(", ")}, up to ${MAX_SIZE_MB} MB)`} className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[8px] text-muted transition-colors hover:bg-surface-2 hover:text-foreground">
                <Paperclip className="h-[18px] w-[18px]" />
              </button>
              <input ref={fileRef} type="file" multiple accept={ALLOWED_EXT.join(",")} className="hidden" aria-label="Upload files" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
              <textarea
                ref={ref}
                rows={1}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }}
                placeholder={drag ? "Drop files to attach…" : "Ask about your documents and email…"}
                aria-label="Message"
                className="max-h-[180px] min-w-0 flex-1 resize-none placeholder:truncate bg-transparent px-1 py-2 text-sm placeholder:text-muted/70 focus:outline-none"
              />
              {generating ? (
                <button onClick={onStop} aria-label="Stop generating" className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[8px] bg-foreground text-background transition-opacity hover:opacity-80">
                  <Square className="h-3.5 w-3.5 fill-current" />
                </button>
              ) : (
                <button onClick={submit} disabled={!text.trim() || uploading || outOfQuestions} aria-label="Send message" title={uploading ? "Waiting for files to finish processing" : undefined} className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[8px] bg-primary text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-40">
                  <ArrowUp className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
          {usage && <UsageGauge limit={usage.limit} remaining={usage.remaining} />}
        </div>
        <p className="text-center text-[11px] text-muted">{uploading ? "Processing your files. You can send once they are ready." : "Answers are generated only from your sources. Enter to send, Shift+Enter for a new line."}</p>
      </div>
    </div>
  );
}
