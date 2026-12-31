"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, Check, ChevronDown, Cloud, Cpu, FileText, Mail, RefreshCw } from "lucide-react";
import { useData } from "@/lib/data-store";
import { fetchOllamaModels } from "@/lib/local-llm";
import { cn } from "@/lib/cn";
import type { DateRange, Filters, SourceType } from "@/lib/types";

export const MAX_DOCS = 3;

export function FilterBar({ filters, onChange }: { filters: Filters; onChange: (f: Filters) => void }) {
  const { documents, localModel, setLocalModel } = useData();
  const [open, setOpen] = useState(false);
  const [modelOpen, setModelOpen] = useState(false);
  const [models, setModels] = useState<string[]>([]);
  const [detecting, setDetecting] = useState(false);
  const [detectError, setDetectError] = useState<string | null>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const modelPopRef = useRef<HTMLDivElement>(null);
  const readyDocs = documents.filter((d) => d.status === "ready");

  useEffect(() => {
    if (!open && !modelOpen) return;
    const onDown = (e: MouseEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) setOpen(false);
      if (modelPopRef.current && !modelPopRef.current.contains(e.target as Node)) setModelOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setModelOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, modelOpen]);

  const detectModels = async (url = localModel.baseUrl) => {
    setDetecting(true);
    setDetectError(null);
    try {
      const list = await fetchOllamaModels(url);
      setModels(list);
      if (list.length > 0 && !list.includes(localModel.model)) {
        setLocalModel({ ...localModel, baseUrl: url, model: list[0] });
      }
    } catch {
      setModels([]);
      setDetectError("Could not reach Ollama at this URL.");
    } finally {
      setDetecting(false);
    }
  };

  const toggle = (t: SourceType) => {
    const has = filters.sourceTypes.includes(t);
    const next = has ? filters.sourceTypes.filter((x) => x !== t) : [...filters.sourceTypes, t];
    if (next.length) onChange({ ...filters, sourceTypes: next });
  };

  const toggleDoc = (id: string) => {
    const has = filters.docIds.includes(id);
    if (!has && filters.docIds.length >= MAX_DOCS) return;
    const next = has ? filters.docIds.filter((x) => x !== id) : [...filters.docIds, id];
    onChange({ ...filters, docIds: next });
  };

  const docLabel =
    filters.docIds.length === 0
      ? "Select documents"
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

      <button
        type="button"
        onClick={() => onChange({ ...filters, agentic: !filters.agentic })}
        disabled={localModel.enabled}
        aria-pressed={!!filters.agentic && !localModel.enabled}
        title={localModel.enabled ? "Agentic search needs Cloud AI mode" : "The AI plans its own searches and checks the results. Slower, and uses more model calls."}
        className={cn("inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
          filters.agentic && !localModel.enabled ? "border-primary/40 bg-primary-soft text-primary-soft-fg" : "border-border text-muted hover:bg-surface-2")}
      >
        <Bot className="h-3 w-3" />Agentic
      </button>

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
              : "border-primary bg-surface font-semibold text-primary hover:bg-primary-soft",
          )}
        >
          <span className="truncate">{docLabel}</span>
          <ChevronDown className="h-3 w-3 shrink-0" />
        </button>

        {open && (
          <div className="animate-fade-up absolute bottom-9 left-0 z-30 w-64 rounded-[10px] border border-border bg-surface p-1.5 shadow-lg">
            <div className="flex items-center justify-between px-2.5 py-1.5 text-xs">
              <span className="font-medium">{filters.docIds.length} of {MAX_DOCS} selected</span>
              {filters.docIds.length > 0 && (
                <button type="button" onClick={() => onChange({ ...filters, docIds: [] })} className="cursor-pointer text-primary hover:underline">Clear</button>
              )}
            </div>
            {readyDocs.length > 0 && <div className="my-1 border-t border-border" />}
            <div className="max-h-48 space-y-0.5 overflow-y-auto">
              {readyDocs.map((d) => {
                const checked = filters.docIds.includes(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => toggleDoc(d.id)}
                    disabled={!checked && filters.docIds.length >= MAX_DOCS}
                    className={cn(
                      "flex w-full cursor-pointer items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40",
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

      <div ref={modelPopRef} className="relative ml-auto">
        <button
          type="button"
          onClick={() => {
            const next = !modelOpen;
            setModelOpen(next);
            if (next && models.length === 0) void detectModels(localModel.baseUrl);
          }}
          aria-expanded={modelOpen}
          aria-label="Model provider"
          className={cn(
            "inline-flex h-7 max-w-[200px] cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs transition-colors",
            localModel.enabled && localModel.model
              ? "border-primary/40 bg-primary-soft font-medium text-primary-soft-fg"
              : "border-border bg-surface text-muted hover:bg-surface-2",
          )}
        >
          {localModel.enabled && localModel.model ? (
            <>
              <Cpu className="h-3 w-3 shrink-0" />
              <span className="truncate">Local · {localModel.model}</span>
            </>
          ) : (
            <>
              <Cpu className="h-3 w-3 shrink-0" />
              <span>Connect local model</span>
            </>
          )}
          <ChevronDown className="h-3 w-3 shrink-0" />
        </button>

        {modelOpen && (
          <div className="animate-fade-up absolute bottom-9 right-0 z-30 w-72 rounded-[10px] border border-border bg-surface p-3 shadow-lg">
            <p className="text-xs font-semibold text-foreground">Answer model</p>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setLocalModel({ ...localModel, enabled: false })}
                className={cn(
                  "flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-[7px] border text-xs font-medium transition-colors",
                  !localModel.enabled
                    ? "border-primary bg-primary-soft text-primary-soft-fg"
                    : "border-border text-muted hover:bg-surface-2",
                )}
              >
                <Cloud className="h-3.5 w-3.5" />
                Cloud (Auto)
              </button>
              <button
                type="button"
                onClick={() => {
                  setLocalModel({ ...localModel, enabled: true });
                  if (models.length === 0) void detectModels(localModel.baseUrl);
                }}
                className={cn(
                  "flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-[7px] border text-xs font-medium transition-colors",
                  localModel.enabled
                    ? "border-primary bg-primary-soft text-primary-soft-fg"
                    : "border-border text-muted hover:bg-surface-2",
                )}
              >
                <Cpu className="h-3.5 w-3.5" />
                Local (Ollama)
              </button>
            </div>

            {localModel.enabled && (
              <div className="mt-3 space-y-2.5 border-t border-border pt-2.5">
                <div>
                  <label htmlFor="ollama-url" className="mb-1 block text-[11px] font-medium text-muted">
                    Ollama URL (or tunnel URL)
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      id="ollama-url"
                      type="url"
                      value={localModel.baseUrl}
                      onChange={(e) => setLocalModel({ ...localModel, baseUrl: e.target.value })}
                      placeholder="http://localhost:11434"
                      className="h-8 min-w-0 flex-1 rounded-[7px] border border-border bg-background px-2 text-xs focus:border-primary focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void detectModels(localModel.baseUrl)}
                      disabled={detecting}
                      aria-label="Detect Ollama models"
                      className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-[7px] border border-border bg-surface-2 px-2 text-xs font-medium hover:bg-surface"
                    >
                      <RefreshCw className={cn("h-3 w-3", detecting && "animate-spin")} />
                      Detect
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="ollama-model" className="mb-1 block text-[11px] font-medium text-muted">
                    Local model
                  </label>
                  {models.length > 0 ? (
                    <select
                      id="ollama-model"
                      value={localModel.model}
                      onChange={(e) => setLocalModel({ ...localModel, model: e.target.value })}
                      className="h-8 w-full cursor-pointer rounded-[7px] border border-border bg-background px-2 text-xs focus:border-primary focus:outline-none"
                    >
                      {models.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id="ollama-model"
                      type="text"
                      value={localModel.model}
                      onChange={(e) => setLocalModel({ ...localModel, model: e.target.value })}
                      placeholder="e.g. llama3.2 or gemma4:e4b"
                      className="h-8 w-full rounded-[7px] border border-border bg-background px-2 text-xs focus:border-primary focus:outline-none"
                    />
                  )}
                </div>

                {detectError && (
                  <div className="rounded-[7px] border border-warning/30 bg-warning/10 p-2 text-[11px] text-muted">
                    <p className="font-medium text-foreground">{detectError}</p>
                    <p className="mt-1">Run Ollama locally with CORS enabled:</p>
                    <code className="mt-1 block break-all rounded bg-background px-1.5 py-1 font-mono text-[10px] text-foreground">
                      OLLAMA_ORIGINS=https://recall.xatom.in ollama serve
                    </code>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export const defaultFilters: Filters = { sourceTypes: ["file", "email"], range: "any", docIds: [] };
