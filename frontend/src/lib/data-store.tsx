"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { buildEvalRun, composeAnswer, mockRetrieve, seedConversations, seedDocuments, seedEmails, seedEvalRuns } from "./mock-data";
import { uid } from "./cn";
import type { Conversation, DocumentItem, EmailAccount, EvalRun, Filters, Message } from "./types";

/**
 * Client-side data layer backed by mock data + localStorage.
 * Each action maps 1:1 to a planned REST endpoint, so replacing it with
 * real fetch calls (TanStack Query) will not touch any page component.
 */
interface DataCtx {
  ready: boolean;
  documents: DocumentItem[];
  uploadFiles: (files: File[]) => { rejected: string[] };
  deleteDocument: (id: string) => void;
  reprocessDocument: (id: string) => void;

  conversations: Conversation[];
  createConversation: () => string;
  deleteConversation: (id: string) => void;
  renameConversation: (id: string, title: string) => void;
  sendMessage: (convId: string, text: string, filters: Filters) => void;
  stopGeneration: (convId: string) => void;
  setFeedback: (convId: string, msgId: string, value: "up" | "down" | null) => void;
  isGenerating: (convId: string) => boolean;

  emails: EmailAccount[];
  connectEmail: (input: { email: string; host: string; folder: string }) => void;
  syncEmail: (id: string) => void;
  disconnectEmail: (id: string) => void;

  evalRuns: EvalRun[];
  evalRunning: boolean;
  runEval: (config: EvalRun["config"]) => void;
}

const Ctx = createContext<DataCtx | null>(null);
const KEY = "rag-data-v1";
export const ALLOWED_EXT = [".pdf", ".docx", ".txt"];
export const MAX_SIZE_MB = 25;

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [documents, setDocuments] = useState<DocumentItem[]>(seedDocuments);
  const [conversations, setConversations] = useState<Conversation[]>(seedConversations);
  const [emails, setEmails] = useState<EmailAccount[]>(seedEmails);
  const [evalRuns, setEvalRuns] = useState<EvalRun[]>(seedEvalRuns);
  const [evalRunning, setEvalRunning] = useState(false);
  const [generating, setGenerating] = useState<Record<string, boolean>>({});
  const timers = useRef<Record<string, ReturnType<typeof setInterval> | ReturnType<typeof setTimeout>>>({});
  const docsRef = useRef(documents);
  docsRef.current = documents;

  /* hydrate */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const s = JSON.parse(raw) as { documents: DocumentItem[]; conversations: Conversation[]; emails: EmailAccount[]; evalRuns: EvalRun[] };
        setDocuments(s.documents.map((d) => (d.status === "queued" || d.status === "processing" ? { ...d, status: "ready", progress: 100 } : d)));
        setConversations(s.conversations.map((c) => ({ ...c, messages: c.messages.map((m) => ({ ...m, streaming: false })) })));
        setEmails(s.emails.map((e) => (e.status === "syncing" ? { ...e, status: "connected", syncProgress: 100 } : e)));
        setEvalRuns(s.evalRuns);
      }
    } catch {
      /* corrupt storage: fall back to seeds */
    }
    setReady(true);
  }, []);

  /* persist */
  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(KEY, JSON.stringify({ documents, conversations, emails, evalRuns }));
  }, [ready, documents, conversations, emails, evalRuns]);

  useEffect(() => {
    const t = timers.current;
    return () => Object.values(t).forEach((x) => { clearInterval(x as ReturnType<typeof setInterval>); clearTimeout(x as ReturnType<typeof setTimeout>); });
  }, []);

  /* ---------- documents ---------- */
  const patchDoc = useCallback((id: string, patch: Partial<DocumentItem>) => {
    setDocuments((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  }, []);

  const runPipeline = useCallback((id: string, willFail: boolean) => {
    patchDoc(id, { status: "queued", progress: 5, error: undefined });
    let p = 5;
    const start = setTimeout(() => {
      patchDoc(id, { status: "processing" });
      const iv = setInterval(() => {
        p += 12 + Math.random() * 14;
        if (p >= 100) {
          clearInterval(iv);
          delete timers.current[id];
          if (willFail) patchDoc(id, { status: "failed", progress: 100, error: "Could not extract text (scanned image PDF?)" });
          else patchDoc(id, { status: "ready", progress: 100, chunks: 4 + Math.floor(Math.random() * 40) });
        } else patchDoc(id, { progress: Math.round(p) });
      }, 450);
      timers.current[id] = iv;
    }, 900);
    timers.current[id + "_s"] = start;
  }, [patchDoc]);

  const uploadFiles = useCallback((files: File[]) => {
    const rejected: string[] = [];
    const fresh: DocumentItem[] = [];
    for (const f of files) {
      const ext = f.name.slice(f.name.lastIndexOf(".")).toLowerCase();
      if (!ALLOWED_EXT.includes(ext)) { rejected.push(`${f.name}: unsupported type`); continue; }
      if (f.size > MAX_SIZE_MB * 1024 * 1024) { rejected.push(`${f.name}: larger than ${MAX_SIZE_MB} MB`); continue; }
      fresh.push({ id: uid("doc"), filename: f.name, sizeKb: Math.max(1, Math.round(f.size / 1024)), status: "queued", progress: 0, pages: Math.max(1, Math.round(f.size / 45000)), chunks: 0, sourceType: "file", createdAt: new Date().toISOString() });
    }
    if (fresh.length) {
      setDocuments((prev) => [...fresh, ...prev]);
      fresh.forEach((d) => runPipeline(d.id, d.filename.toLowerCase().includes("scan")));
    }
    return { rejected };
  }, [runPipeline]);

  const deleteDocument = useCallback((id: string) => {
    clearInterval(timers.current[id] as ReturnType<typeof setInterval>);
    clearTimeout(timers.current[id + "_s"] as ReturnType<typeof setTimeout>);
    setDocuments((prev) => prev.filter((d) => d.id !== id));
  }, []);

  const reprocessDocument = useCallback((id: string) => runPipeline(id, false), [runPipeline]);

  /* ---------- conversations ---------- */
  const createConversation = useCallback(() => {
    const id = uid("conv");
    setConversations((prev) => [{ id, title: "New chat", updatedAt: new Date().toISOString(), messages: [] }, ...prev]);
    return id;
  }, []);

  const deleteConversation = useCallback((id: string) => {
    clearInterval(timers.current["gen_" + id] as ReturnType<typeof setInterval>);
    setConversations((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const renameConversation = useCallback((id: string, title: string) => {
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, title } : c)));
  }, []);

  const patchMessage = useCallback((convId: string, msgId: string, patch: Partial<Message>) => {
    setConversations((prev) => prev.map((c) => (c.id !== convId ? c : { ...c, updatedAt: new Date().toISOString(), messages: c.messages.map((m) => (m.id === msgId ? { ...m, ...patch } : m)) })));
  }, []);

  const stopGeneration = useCallback((convId: string) => {
    clearInterval(timers.current["gen_" + convId] as ReturnType<typeof setInterval>);
    clearTimeout(timers.current["genstart_" + convId] as ReturnType<typeof setTimeout>);
    setGenerating((g) => ({ ...g, [convId]: false }));
    setConversations((prev) => prev.map((c) => (c.id !== convId ? c : { ...c, messages: c.messages.map((m) => (m.streaming ? { ...m, streaming: false } : m)) })));
  }, []);

  const sendMessage = useCallback((convId: string, text: string, filters: Filters) => {
    const userMsg: Message = { id: uid("msg"), role: "user", content: text, createdAt: new Date().toISOString() };
    const botId = uid("msg");
    const bot: Message = { id: botId, role: "assistant", content: "", streaming: true, createdAt: new Date().toISOString() };
    setConversations((prev) => prev.map((c) => (c.id !== convId ? c : { ...c, title: c.messages.length === 0 ? text.slice(0, 60) : c.title, updatedAt: new Date().toISOString(), messages: [...c.messages, userMsg, bot] })));
    setGenerating((g) => ({ ...g, [convId]: true }));

    const t0 = performance.now();
    const readyIds = new Set(docsRef.current.filter((d) => d.status === "ready").map((d) => d.id));
    readyIds.add("mail_1");
    const citations = mockRetrieve(text, filters, readyIds);
    const answer = composeAnswer(citations);
    const tokens = answer.split(/(\s+)/);

    // "retrieval + rerank" latency before the first token
    timers.current["genstart_" + convId] = setTimeout(() => {
      let i = 0;
      const iv = setInterval(() => {
        i += 2;
        const done = i >= tokens.length;
        patchMessage(convId, botId, { content: tokens.slice(0, i).join("") });
        if (done) {
          clearInterval(iv);
          patchMessage(convId, botId, { content: answer, streaming: false, citations, latencyMs: Math.round(performance.now() - t0), tokens: Math.round(answer.length / 4) });
          setGenerating((g) => ({ ...g, [convId]: false }));
        }
      }, 45);
      timers.current["gen_" + convId] = iv;
    }, 900);
  }, [patchMessage]);

  const setFeedback = useCallback((convId: string, msgId: string, value: "up" | "down" | null) => patchMessage(convId, msgId, { feedback: value }), [patchMessage]);
  const isGenerating = useCallback((id: string) => !!generating[id], [generating]);

  /* ---------- email ---------- */
  const syncEmail = useCallback((id: string) => {
    setEmails((prev) => prev.map((e) => (e.id === id ? { ...e, status: "syncing", syncProgress: 0 } : e)));
    let p = 0;
    const iv = setInterval(() => {
      p += 14 + Math.random() * 12;
      if (p >= 100) {
        clearInterval(iv);
        setEmails((prev) => prev.map((e) => (e.id === id ? { ...e, status: "connected", syncProgress: 100, lastSyncedAt: new Date().toISOString(), messageCount: e.messageCount + Math.floor(Math.random() * 12) } : e)));
      } else setEmails((prev) => prev.map((e) => (e.id === id ? { ...e, syncProgress: Math.round(p) } : e)));
    }, 400);
  }, []);

  const connectEmail = useCallback((input: { email: string; host: string; folder: string }) => {
    const id = uid("mail");
    setEmails((prev) => [...prev, { id, ...input, status: "syncing", lastSyncedAt: null, messageCount: 0, syncProgress: 0 }]);
    setTimeout(() => syncEmail(id), 50);
  }, [syncEmail]);

  const disconnectEmail = useCallback((id: string) => setEmails((prev) => prev.filter((e) => e.id !== id)), []);

  /* ---------- eval ---------- */
  const runEval = useCallback((config: EvalRun["config"]) => {
    setEvalRunning(true);
    setTimeout(() => {
      setEvalRuns((prev) => [buildEvalRun(config), ...prev]);
      setEvalRunning(false);
    }, 2600);
  }, []);

  const value = useMemo<DataCtx>(() => ({
    ready, documents, uploadFiles, deleteDocument, reprocessDocument,
    conversations, createConversation, deleteConversation, renameConversation, sendMessage, stopGeneration, setFeedback, isGenerating,
    emails, connectEmail, syncEmail, disconnectEmail,
    evalRuns, evalRunning, runEval,
  }), [ready, documents, uploadFiles, deleteDocument, reprocessDocument, conversations, createConversation, deleteConversation, renameConversation, sendMessage, stopGeneration, setFeedback, isGenerating, emails, connectEmail, syncEmail, disconnectEmail, evalRuns, evalRunning, runEval]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData(): DataCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useData must be used inside DataProvider");
  return ctx;
}
