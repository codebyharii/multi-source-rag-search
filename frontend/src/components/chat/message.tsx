"use client";

import { Check, Copy, FileText, Mail, Sparkles, ThumbsDown, ThumbsUp } from "lucide-react";
import { useState } from "react";
import { RichText } from "./rich-text";
import { cn } from "@/lib/cn";
import type { Citation, Message } from "@/lib/types";

export function MessageBubble({ message, onCite, onFeedback }: { message: Message; onCite: (c: Citation) => void; onFeedback: (v: "up" | "down" | null) => void }) {
  const [copied, setCopied] = useState(false);

  if (message.role === "user") {
    return (
      <div className="animate-fade-up flex flex-col items-end gap-1.5">
        {!!message.attachments?.length && (
          <div className="flex max-w-[85%] flex-wrap justify-end gap-1.5">
            {message.attachments.map((att) => (
              <div
                key={att.id}
                className="flex items-center gap-2 rounded-[10px] border border-border bg-surface px-3 py-2 text-xs shadow-xs"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] bg-primary-soft text-primary-soft-fg">
                  <FileText className="h-3.5 w-3.5" />
                </span>
                <span className="max-w-[200px] truncate font-medium text-foreground">{att.filename}</span>
              </div>
            ))}
          </div>
        )}
        <div className="max-w-[85%] rounded-[14px] rounded-br-sm bg-primary px-4 py-2.5 text-sm text-white shadow-sm">{message.content}</div>
      </div>
    );
  }

  const thinking = message.streaming && !message.content;
  const noSources = !message.streaming && message.citations && message.citations.length === 0;

  return (
    <div className="animate-fade-up flex gap-3">
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-soft-fg"><Sparkles className="h-3.5 w-3.5" /></div>
      <div className="min-w-0 flex-1">
        {!!message.steps?.length && (
          <details className="mb-2 text-xs text-muted" open={thinking || undefined}>
            <summary className="cursor-pointer font-medium">Agentic search · {message.steps.length} steps</summary>
            <ol className="mt-1.5 space-y-1 border-l-2 border-primary/30 pl-3" aria-live="polite">
              {message.steps.map((s, i) => <li key={i} className="animate-fade-up">{s}</li>)}
            </ol>
          </details>
        )}
        {thinking ? (
          <div className="flex items-center gap-2 py-1 text-sm text-muted" role="status">
            <span className="flex gap-1">{[0, 1, 2].map((i) => <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary" style={{ animationDelay: `${i * 120}ms` }} />)}</span>
            Searching your sources…
          </div>
        ) : (
          <div className={cn("text-[15px] leading-relaxed", message.streaming && "cursor-blink", noSources && "rounded-[8px] border border-warning/30 bg-warning/10 px-3 py-2 text-sm")}>
            <RichText text={message.content} citations={message.citations} onCite={onCite} />
          </div>
        )}

        {!!message.citations?.length && !message.streaming && (
          <div className="mt-3 flex flex-wrap gap-2">
            {message.citations.map((c) => (
              <button key={c.n} onClick={() => onCite(c)} className="group flex max-w-full cursor-pointer items-center gap-2 rounded-[8px] border border-border bg-surface px-2.5 py-1.5 text-left text-xs transition-colors hover:border-primary/50 hover:bg-surface-2">
                <span className="flex h-4 w-4 items-center justify-center rounded bg-primary-soft font-mono text-[10px] font-medium text-primary-soft-fg">{c.n}</span>
                {c.sourceType === "email" ? <Mail className="h-3 w-3 shrink-0 text-muted" /> : <FileText className="h-3 w-3 shrink-0 text-muted" />}
                <span className="truncate font-medium">{c.filename}</span>
                {c.page && <span className="shrink-0 text-muted">p.{c.page}</span>}
              </button>
            ))}
          </div>
        )}

        {!message.streaming && message.content && (
          <div className="mt-2.5 flex items-center gap-1 text-muted">
            <button aria-label="Copy answer" onClick={() => { navigator.clipboard?.writeText(message.content.replace(/\[\d+\]/g, "").replace(/\*\*/g, "")); setCopied(true); setTimeout(() => setCopied(false), 1500); }} className="cursor-pointer rounded p-1.5 hover:bg-surface-2 hover:text-foreground">
              {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
            <button aria-label="Good answer" aria-pressed={message.feedback === "up"} onClick={() => onFeedback(message.feedback === "up" ? null : "up")} className={cn("cursor-pointer rounded p-1.5 hover:bg-surface-2", message.feedback === "up" ? "text-success" : "hover:text-foreground")}><ThumbsUp className="h-3.5 w-3.5" /></button>
            <button aria-label="Bad answer" aria-pressed={message.feedback === "down"} onClick={() => onFeedback(message.feedback === "down" ? null : "down")} className={cn("cursor-pointer rounded p-1.5 hover:bg-surface-2", message.feedback === "down" ? "text-danger" : "hover:text-foreground")}><ThumbsDown className="h-3.5 w-3.5" /></button>
            {message.latencyMs && <span className="ml-2 font-mono text-[11px]">{(message.latencyMs / 1000).toFixed(1)}s · {message.tokens} tokens</span>}
          </div>
        )}
      </div>
    </div>
  );
}
