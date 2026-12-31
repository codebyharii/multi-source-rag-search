"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, FileText, Sparkles } from "lucide-react";
import { Composer } from "./composer";
import { MAX_DOCS, defaultFilters } from "./filter-bar";
import { MessageBubble } from "./message";
import { SourcePanel } from "./source-panel";
import { Button } from "@/components/ui/button";
import { fetchQuestionSuggestions, fetchUsage } from "@/lib/api";
import { useData } from "@/lib/data-store";
import type { Citation, Filters, MessageAttachment } from "@/lib/types";

export function ChatView({ conversationId }: { conversationId: string | null }) {
  const router = useRouter();
  const { ready, documents, conversations, createConversation, loadConversation, sendMessage, stopGeneration, setFeedback, isGenerating } = useData();
  const [filters, setFilters] = useState<Filters>(defaultFilters);
  // The page remounts when a new chat gets its address, so remember the choices.
  useEffect(() => {
    const agentic = window.sessionStorage.getItem("recall-agentic") === "1";
    const docIds = (window.sessionStorage.getItem("recall-docs") ?? "").split(",").filter(Boolean).slice(0, MAX_DOCS);
    setFilters((f) => ({ ...f, agentic, docIds: docIds.length ? docIds : f.docIds }));
  }, []);
  const updateFilters = (f: Filters) => {
    window.sessionStorage.setItem("recall-agentic", f.agentic ? "1" : "0");
    window.sessionStorage.setItem("recall-docs", f.docIds.join(","));
    setFilters(f);
  };
  const [citation, setCitation] = useState<Citation | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [usage, setUsage] = useState<{ limit: number | null; remaining: number | null } | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const docParam = new URLSearchParams(window.location.search).get("doc");
    if (!docParam) return;
    const match = documents.find((d) => d.id === docParam || d.serverId === docParam);
    if (match) {
      setFilters((prev) => (prev.docIds.includes(match.id) ? prev : { ...prev, docIds: [match.id] }));
    }
  }, [documents]);

  const conv = conversationId ? conversations.find((c) => c.id === conversationId) : null;
  const generating = conversationId ? isGenerating(conversationId) : false;
  const lastContent = conv?.messages.at(-1)?.content;
  const loadingHistory = !!conv?.serverId && !conv.loaded;
  const readyDocs = documents.filter((d) => d.status === "ready");
  const readyDocIds = readyDocs.map((d) => d.serverId ?? d.id);
  const readyKey = readyDocIds.join(",");
  const scopedKey = filters.docIds.join(",");
  const lastAssistant = [...(conv?.messages ?? [])].reverse().find((m) => m.role === "assistant" && !m.streaming && m.content);
  const lastUser = [...(conv?.messages ?? [])].reverse().find((m) => m.role === "user");

  useEffect(() => {
    setSuggestions([]);
    // Suggest only after an answer that cites a document, and only inside the chosen documents
    if (generating || !readyDocIds.length || !filters.docIds.length || !lastAssistant?.citations?.length) return;
    let cancelled = false;
    const serverDocIds = filters.docIds.map((id) => documents.find((d) => d.id === id)?.serverId ?? id);
    fetchQuestionSuggestions({
      document_ids: serverDocIds,
      last_question: lastUser?.content,
      last_answer: lastAssistant?.content,
    })
      .then((items) => {
        if (!cancelled) setSuggestions(items);
      })
      .catch(() => {
        if (!cancelled) setSuggestions([]);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readyKey, scopedKey, lastAssistant?.id, generating]);

  // Ask the server again whenever a question starts or finishes.
  useEffect(() => {
    let cancelled = false;
    fetchUsage()
      .then((u) => {
        if (!cancelled) setUsage(u);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [generating, conv?.messages.length]);

  useEffect(() => {
    if (conversationId) void loadConversation(conversationId);
  }, [conversationId, conv?.serverId, loadConversation]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [conv?.messages.length, lastContent]);

  if (conversationId && ready && !conv) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
        <h2 className="text-lg font-bold">Conversation not found</h2>
        <p className="text-sm text-muted">It may have been deleted.</p>
        <Link href="/chat"><Button variant="secondary">Start a new chat</Button></Link>
      </div>
    );
  }

  const send = (text: string, attachments?: MessageAttachment[]) => {
    // Files attached to a question limit the search to those files, not just label the message.
    const scoped = attachments ? { ...filters, docIds: attachments.map((a) => a.id) } : filters;
    if (attachments) updateFilters(scoped);
    if (conversationId) {
      sendMessage(conversationId, text, scoped, attachments);
    } else {
      const id = createConversation();
      sendMessage(id, text, scoped, attachments);
      router.push(`/chat/${id}`);
    }
  };

  const empty = !conv || conv.messages.length === 0;

  return (
    <div className="relative flex h-full min-w-0">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex-1 overflow-y-auto">
          {loadingHistory ? (
            <div className="flex h-full items-center justify-center"><div className="h-7 w-7 animate-spin rounded-full border-2 border-border border-t-primary" aria-label="Loading conversation" /></div>
          ) : empty ? (
            <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center px-4 py-10 text-center">
              <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-primary-soft-fg"><Sparkles className="h-6 w-6" /></div>
              <h1 className="text-3xl font-extrabold">What do you want to know?</h1>
              <p className="mt-2 max-w-md text-sm text-muted">Ask in plain language using Cloud AI or connect your own local model (Ollama). Answers come only from your uploaded files and connected email, with citations.</p>
              {readyDocs.length === 0 ? (
                <Link href="/documents" className="mt-8"><Button>Upload a document to start</Button></Link>
              ) : (
                <div className="mt-8 w-full">
                  <p className="text-sm font-semibold">Choose up to {MAX_DOCS} documents <span className="font-normal text-muted">({filters.docIds.length} selected)</span></p>
                  <div className="mt-3 grid max-h-56 w-full gap-2.5 overflow-y-auto p-0.5 sm:grid-cols-2">
                    {readyDocs.map((d) => {
                      const on = filters.docIds.includes(d.id);
                      return (
                        <button key={d.id} type="button" aria-pressed={on} disabled={!on && filters.docIds.length >= MAX_DOCS}
                          onClick={() => updateFilters({ ...filters, docIds: on ? filters.docIds.filter((x) => x !== d.id) : [...filters.docIds, d.id] })}
                          className={`flex cursor-pointer items-center gap-3 rounded-[10px] border p-3.5 text-left text-sm transition-all disabled:cursor-not-allowed disabled:opacity-40 ${on ? "border-primary bg-primary-soft font-semibold text-primary-soft-fg" : "border-border bg-surface hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md"}`}>
                          {on ? <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" /> : <FileText className="h-4 w-4 shrink-0 text-primary" />}
                          <span className="truncate">{d.filename}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-6 px-4 py-6">
              {conv?.messages.map((m) => (
                <MessageBubble key={m.id} message={m} onCite={setCitation} onFeedback={(v) => setFeedback(conv.id, m.id, v)} />
              ))}
              <div ref={bottom} />
            </div>
          )}
        </div>
        <Composer usage={usage} generating={generating} filters={filters} suggestions={suggestions} onFilters={updateFilters} onSend={send} onStop={() => conversationId && stopGeneration(conversationId)} />
      </div>
      {citation && <SourcePanel citation={citation} onClose={() => setCitation(null)} />}
    </div>
  );
}
