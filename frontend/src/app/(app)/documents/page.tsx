"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Clock, FileText, Loader2, RefreshCw, Search, Trash2, UploadCloud } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Progress } from "@/components/ui/progress";
import { ALLOWED_EXT, MAX_SIZE_MB, useData } from "@/lib/data-store";
import { useToast } from "@/lib/toast";
import { cn, formatSize, timeAgo } from "@/lib/cn";
import type { DocStatus, DocumentItem } from "@/lib/types";

const STATUS: Record<DocStatus, { label: string; tone: "neutral" | "warning" | "success" | "danger"; icon: typeof Clock }> = {
  queued: { label: "Queued", tone: "neutral", icon: Clock },
  processing: { label: "Processing", tone: "warning", icon: Loader2 },
  ready: { label: "Ready", tone: "success", icon: CheckCircle2 },
  failed: { label: "Failed", tone: "danger", icon: AlertCircle },
};

export default function DocumentsPage() {
  const { ready, documents, uploadFiles, deleteDocument, reprocessDocument } = useData();
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<DocStatus | "all">("all");
  const [toDelete, setToDelete] = useState<DocumentItem | null>(null);

  const handle = (list: FileList | null) => {
    if (!list?.length) return;
    const { rejected } = uploadFiles(Array.from(list));
    if (rejected.length) toast({ tone: "error", title: "Some files were skipped", description: rejected.join(" · ") });
    else toast({ tone: "success", title: `${list.length} file${list.length > 1 ? "s" : ""} queued`, description: "Parsing, chunking and embedding in the background." });
  };

  const files = documents.filter((d) => d.sourceType === "file");
  const shown = files.filter((d) => d.filename.toLowerCase().includes(query.toLowerCase()) && (status === "all" || d.status === status));
  const stats = { total: files.length, chunks: files.reduce((a, d) => a + d.chunks, 0), ready: files.filter((d) => d.status === "ready").length };

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6 lg:p-8">
      <PageHeader title="Documents" description="Upload PDF, DOCX, TXT, CSV or XLSX files. Each file is parsed, split into chunks, embedded and made searchable." />

      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); handle(e.dataTransfer.files); }}
        className={cn("flex flex-col items-center rounded-[12px] border-2 border-dashed px-6 py-10 text-center transition-colors", drag ? "border-primary bg-primary-soft" : "border-border bg-surface")}
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary-soft-fg"><UploadCloud className="h-6 w-6" /></div>
        <p className="mt-4 text-sm font-semibold">Drag and drop files here</p>
        <p className="mt-1 text-xs text-muted">{ALLOWED_EXT.join(", ")} · up to {MAX_SIZE_MB} MB each</p>
        <Button className="mt-4" onClick={() => inputRef.current?.click()}>Choose files</Button>
        <input ref={inputRef} type="file" multiple accept={ALLOWED_EXT.join(",")} className="hidden" onChange={(e) => { handle(e.target.files); e.target.value = ""; }} aria-label="Upload files" />
      </div>

      <div className="mt-6 grid grid-cols-3 gap-3">
        {[["Documents", stats.total], ["Ready to search", stats.ready], ["Indexed chunks", stats.chunks]].map(([l, v]) => (
          <Card key={l} className="p-4"><p className="text-xs text-muted">{l}</p><p className="mt-1 font-[family-name:var(--font-manrope)] text-2xl font-extrabold">{v}</p></Card>
        ))}
      </div>

      <Card className="mt-6 overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-3">
          <div className="w-full sm:w-64"><Input aria-label="Search documents" placeholder="Search by filename" value={query} onChange={(e) => setQuery(e.target.value)} icon={<Search className="h-4 w-4" />} className="h-9" /></div>
          <div className="flex gap-1.5" role="group" aria-label="Filter by status">
            {(["all", "ready", "processing", "failed"] as const).map((s) => (
              <button key={s} onClick={() => setStatus(s)} aria-pressed={status === s} className={cn("h-8 cursor-pointer rounded-full px-3 text-xs font-medium capitalize transition-colors", status === s ? "bg-primary-soft text-primary-soft-fg" : "text-muted hover:bg-surface-2")}>{s}</button>
            ))}
          </div>
        </div>

        {!ready ? (
          <div className="space-y-3 p-4">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-14" />)}</div>
        ) : shown.length === 0 ? (
          <EmptyState icon={<FileText className="h-5 w-5" />} title={files.length ? "No matching documents" : "No documents yet"} description={files.length ? "Try a different search or status filter." : "Upload your first file to start asking questions."} />
        ) : (
          <ul className="divide-y divide-border">
            {shown.map((d) => {
              const s = STATUS[d.status];
              const busy = d.status === "queued" || d.status === "processing";
              return (
                <li key={d.id} className="animate-fade-up flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-surface-2 text-muted"><FileText className="h-5 w-5" /></div>
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="truncate text-sm font-medium">{d.filename}</p>
                    {busy ? <Progress value={d.progress} className="mt-2 max-w-xs" /> : d.error ? <p className="mt-0.5 text-xs text-danger">{d.error}</p> : <p className="mt-0.5 text-xs text-muted">{d.pages} pages · {d.chunks} chunks · {formatSize(d.sizeKb)} · {timeAgo(d.createdAt)}</p>}
                  </div>
                  <Badge tone={s.tone}><s.icon className={cn("h-3 w-3", d.status === "processing" && "animate-spin")} />{s.label}{busy && ` ${d.progress}%`}</Badge>
                  <div className="flex gap-1">
                    {d.status === "ready" && <Link href={`/chat?doc=${encodeURIComponent(d.id)}`}><Button variant="ghost" size="sm">Ask</Button></Link>}
                    {d.status === "failed" && <Button variant="secondary" size="sm" onClick={() => reprocessDocument(d.id)}><RefreshCw className="h-3.5 w-3.5" />Retry</Button>}
                    {!busy && d.status !== "failed" && <Button variant="ghost" size="icon" aria-label={`Reprocess ${d.filename}`} onClick={() => { reprocessDocument(d.id); toast({ title: "Reprocessing", description: d.filename }); }}><RefreshCw className="h-4 w-4" /></Button>}
                    <Button variant="ghost" size="icon" aria-label={`Delete ${d.filename}`} className="hover:text-danger" onClick={() => setToDelete(d)}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Modal open={!!toDelete} onClose={() => setToDelete(null)} title="Delete document?" description={`"${toDelete?.filename}" and all of its chunks and vectors will be permanently removed.`}>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setToDelete(null)}>Cancel</Button>
          <Button variant="danger" onClick={() => { if (toDelete) { deleteDocument(toDelete.id); toast({ tone: "success", title: "Document deleted" }); } setToDelete(null); }}>Delete</Button>
        </div>
      </Modal>
    </div>
  );
}
