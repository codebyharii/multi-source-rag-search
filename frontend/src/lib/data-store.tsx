"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  api,
  ApiError,
  completeLocalAsk,
  retrieveForLocalAsk,
  streamAsk,
  type ApiCitation,
  type ApiConversation,
  type ApiConversationDetail,
  type ApiDocument,
  type ApiEvalRun,
  type ApiMessage,
  type ApiSource,
  type AskFiltersPayload,
} from "./api";
import { useAuth } from "./auth";
import { uid } from "./cn";
import { useToast } from "./toast";
import type { Citation, Conversation, DocumentItem, EmailAccount, EvalRun, Filters, Message, MessageAttachment } from "./types";
import {
  DEFAULT_LOCAL_MODEL,
  loadLocalModelConfig,
  saveLocalModelConfig,
  streamOllamaChat,
  type LocalModelConfig,
} from "./local-llm";

/**
 * Server-backed data layer. Components keep using `useData()`; every action
 * below maps to a REST endpoint (see README section 8).
 */
interface DataCtx {
  ready: boolean;
  documents: DocumentItem[];
  uploadFiles: (files: File[]) => { rejected: string[]; ids: string[] };
  deleteDocument: (id: string) => void;
  reprocessDocument: (id: string) => void;

  conversations: Conversation[];
  createConversation: () => string;
  loadConversation: (id: string) => Promise<void>;
  deleteConversation: (id: string) => void;
  renameConversation: (id: string, title: string) => void;
  sendMessage: (convId: string, text: string, filters: Filters, attachments?: MessageAttachment[]) => void;
  stopGeneration: (convId: string) => void;
  setFeedback: (convId: string, msgId: string, value: "up" | "down" | null) => void;
  isGenerating: (convId: string) => boolean;

  emails: EmailAccount[];
  connectEmail: (input: { email: string; host: string; password: string }) => Promise<void>;
  syncEmail: (id: string) => Promise<void>;
  disconnectEmail: (id: string) => Promise<void>;

  evalRuns: EvalRun[];
  evalRunning: boolean;
  runEval: (
    config: EvalRun["config"],
    options?: { documentId?: string; questions?: string[] },
  ) => Promise<void>;
  seedSampleEvalDocs: () => Promise<void>;

  localModel: LocalModelConfig;
  setLocalModel: (next: LocalModelConfig) => void;
}

const Ctx = createContext<DataCtx | null>(null);
export const ALLOWED_EXT = [".pdf", ".docx", ".txt", ".csv", ".xlsx"];
export const MAX_SIZE_MB = 25;
const HOSTS_KEY = "rag-email-hosts-v1";

const isLocalId = (id: string) => /^(msg|conv|doc|mail)_/.test(id);
const isPending = (s: DocumentItem["status"]) => s === "queued" || s === "processing";
const errMessage = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

/* ---------- mappers: API shape -> UI shape ---------- */

function mapDoc(d: ApiDocument, prev?: DocumentItem): DocumentItem {
  const progress =
    d.status === "queued" ? 10 : d.status === "processing" ? Math.min(92, Math.max(35, (prev?.progress ?? 30) + 9)) : 100;
  return {
    id: prev?.id ?? d.id,
    serverId: d.id,
    filename: d.filename,
    sizeKb: Math.max(1, Math.round(d.size_bytes / 1024)),
    status: d.status,
    progress,
    pages: d.page_count,
    chunks: d.chunk_count,
    sourceType: d.source_type === "email" ? "email" : "file",
    createdAt: d.created_at,
    error: d.error ?? undefined,
  };
}

function mapCitation(c: ApiCitation): Citation {
  return {
    n: c.n,
    docId: c.doc_id,
    filename: c.filename,
    page: c.page,
    snippet: c.snippet,
    score: c.score,
    sourceType: c.source_type === "email" ? "email" : "file",
  };
}

function mapMessage(m: ApiMessage): Message {
  return {
    id: m.id,
    role: m.role,
    content: m.content,
    citations: m.citations?.length ? m.citations.map(mapCitation) : undefined,
    createdAt: m.created_at,
    latencyMs: m.latency_ms ?? undefined,
    tokens: m.usage?.output_tokens,
    feedback: m.feedback === 1 ? "up" : m.feedback === -1 ? "down" : null,
  };
}

/** The model can emit [n] markers that point at nothing; drop them like the server does when saving. */
function stripInvalidCitations(text: string, max: number) {
  return text.replace(/\[(\d+)\]/g, (m, n) => (Number(n) >= 1 && Number(n) <= max ? m : "")).trim();
}

function toApiFilters(f: Filters, docs: DocumentItem[]): AskFiltersPayload | undefined {
  const out: AskFiltersPayload = {};
  if (f.sourceTypes.length === 1) out.source_type = f.sourceTypes[0];
  if (f.docIds.length === 1) {
    out.document_id = docs.find((d) => d.id === f.docIds[0])?.serverId ?? f.docIds[0];
  } else if (f.docIds.length > 1) {
    out.document_ids = f.docIds.map((id) => docs.find((d) => d.id === id)?.serverId ?? id);
  }
  const days = { "7d": 7, "30d": 30, "1y": 365, any: 0 }[f.range];
  if (days) out.date_from = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  return Object.keys(out).length ? out : undefined;
}

function evalLabel(c: ApiEvalRun["config"]) {
  if (!c.enable_hybrid) return c.enable_rerank ? "Vector + rerank" : "Vector only";
  return c.enable_rerank ? "Hybrid + rerank" : "Hybrid (BM25 + vector)";
}

function mapEvalRun(r: ApiEvalRun): EvalRun {
  return {
    id: r.id,
    label: evalLabel(r.config),
    config: { hybrid: !!r.config.enable_hybrid, rerank: !!r.config.enable_rerank, topK: r.config.top_k ?? 5 },
    hitRate: r.hit_rate,
    mrr: r.mrr,
    faithfulness: r.faithfulness,
    avgLatencyMs: 0,
    createdAt: r.created_at,
    results: r.results.map((q, i) => ({
      id: `${r.id}-${i}`,
      question: q.question,
      expected: `${q.expected_doc ?? "—"}${q.expected_page ? ` p.${q.expected_page}` : ""}`,
      hit: q.hit > 0,
      rank: q.reciprocal_rank > 0 ? Math.round(1 / q.reciprocal_rank) : null,
    })),
  };
}

function readHosts(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(HOSTS_KEY) ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
}

type SourceView = Omit<EmailAccount, "messageCount">;

function mapSource(s: ApiSource, prev?: SourceView): SourceView {
  const status = s.status === "error" ? "error" : s.status === "syncing" || prev?.status === "syncing" ? "syncing" : "connected";
  return {
    id: s.id,
    email: s.label,
    host: readHosts()[s.id] ?? "IMAP",
    folder: "INBOX",
    status,
    lastSyncedAt: s.last_synced_at,
    syncProgress: prev?.syncProgress ?? 0,
  };
}

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const toast = useToast();
  const [ready, setReady] = useState(false);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [sources, setSources] = useState<SourceView[]>([]);
  const [evalRuns, setEvalRuns] = useState<EvalRun[]>([]);
  const [evalRunning, setEvalRunning] = useState(false);
  const [localModel, setLocalModelState] = useState<LocalModelConfig>(DEFAULT_LOCAL_MODEL);
  const localModelRef = useRef(localModel);
  localModelRef.current = localModel;

  useEffect(() => {
    setLocalModelState(loadLocalModelConfig());
  }, []);

  const setLocalModel = useCallback((next: LocalModelConfig) => {
    setLocalModelState(next);
    saveLocalModelConfig(next);
  }, []);
  const [generating, setGenerating] = useState<Record<string, boolean>>({});

  const aborters = useRef<Record<string, AbortController>>({});
  const pendingFiles = useRef<Record<string, File>>({});
  const loading = useRef<Set<string>>(new Set());
  const docsRef = useRef(documents);
  docsRef.current = documents;
  const convsRef = useRef(conversations);
  convsRef.current = conversations;

  /* ---------- documents ---------- */
  const mergeDocuments = useCallback((server: ApiDocument[]) => {
    setDocuments((local) => {
      const byServer = new Map(server.map((d) => [d.id, d]));
      const used = new Set<string>();
      const next: DocumentItem[] = [];
      for (const l of local) {
        const sid = l.serverId ?? (l.id.startsWith("doc_") ? undefined : l.id);
        if (!sid) {
          next.push(l); // upload still in flight (or failed before reaching the server)
          continue;
        }
        const s = byServer.get(sid);
        if (!s || used.has(sid)) continue; // deleted elsewhere, or a duplicate upload of an existing file
        used.add(sid);
        next.push(mapDoc(s, l));
      }
      for (const s of server) if (!used.has(s.id)) next.push(mapDoc(s));
      return next.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
    });
  }, []);

  const refreshDocuments = useCallback(async () => {
    const res = await api<{ items: ApiDocument[] }>("/documents?limit=100");
    mergeDocuments(res.items);
  }, [mergeDocuments]);

  const patchDoc = useCallback((id: string, patch: Partial<DocumentItem>) => {
    setDocuments((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  }, []);

  const sendFile = useCallback(
    async (tempId: string, file: File) => {
      pendingFiles.current[tempId] = file;
      patchDoc(tempId, { status: "queued", progress: 5, error: undefined });
      try {
        const body = new FormData();
        body.append("file", file);
        const r = await api<{ document_id: string; status: DocumentItem["status"]; duplicate: boolean }>("/documents/upload", { method: "POST", body });
        delete pendingFiles.current[tempId];
        patchDoc(tempId, { serverId: r.document_id });
        if (r.duplicate) toast({ title: "Already uploaded", description: `${file.name} is already in your library.` });
        await refreshDocuments();
      } catch (e) {
        patchDoc(tempId, { status: "failed", progress: 100, error: errMessage(e) });
      }
    },
    [patchDoc, refreshDocuments, toast],
  );

  const uploadFiles = useCallback(
    (files: File[]) => {
      const rejected: string[] = [];
      const accepted: { item: DocumentItem; file: File }[] = [];
      for (const f of files) {
        const dot = f.name.lastIndexOf(".");
        const ext = dot >= 0 ? f.name.slice(dot).toLowerCase() : "";
        if (!ALLOWED_EXT.includes(ext)) { rejected.push(`${f.name}: unsupported type`); continue; }
        if (f.size > MAX_SIZE_MB * 1024 * 1024) { rejected.push(`${f.name}: larger than ${MAX_SIZE_MB} MB`); continue; }
        if (f.size === 0) { rejected.push(`${f.name}: file is empty`); continue; }
        accepted.push({
          file: f,
          item: { id: uid("doc"), filename: f.name, sizeKb: Math.max(1, Math.round(f.size / 1024)), status: "queued", progress: 5, pages: 0, chunks: 0, sourceType: "file", createdAt: new Date().toISOString() },
        });
      }
      if (accepted.length) {
        setDocuments((prev) => [...accepted.map((a) => a.item), ...prev]);
        accepted.forEach((a) => void sendFile(a.item.id, a.file));
      }
      return { rejected, ids: accepted.map((a) => a.item.id) };
    },
    [sendFile],
  );

  const deleteDocument = useCallback(
    (id: string) => {
      const doc = docsRef.current.find((d) => d.id === id);
      delete pendingFiles.current[id];
      setDocuments((prev) => prev.filter((d) => d.id !== id));
      if (!doc?.serverId) return;
      api(`/documents/${doc.serverId}`, { method: "DELETE" }).catch((e) => {
        toast({ tone: "error", title: "Could not delete file", description: errMessage(e) });
        void refreshDocuments();
      });
    },
    [refreshDocuments, toast],
  );

  const reprocessDocument = useCallback(
    (id: string) => {
      const doc = docsRef.current.find((d) => d.id === id);
      if (!doc) return;
      if (!doc.serverId) {
        const file = pendingFiles.current[id];
        if (file) void sendFile(id, file);
        return;
      }
      patchDoc(id, { status: "queued", progress: 10, error: undefined });
      api(`/documents/${doc.serverId}/reprocess`, { method: "POST" })
        .then(refreshDocuments)
        .catch((e) => {
          toast({ tone: "error", title: "Could not reprocess file", description: errMessage(e) });
          void refreshDocuments();
        });
    },
    [patchDoc, refreshDocuments, sendFile, toast],
  );

  /* Poll while anything is still being ingested. */
  const hasPending = documents.some((d) => isPending(d.status) && !!d.serverId);
  useEffect(() => {
    if (!user || !hasPending) return;
    const iv = setInterval(() => void refreshDocuments().catch(() => undefined), 2000);
    return () => clearInterval(iv);
  }, [user, hasPending, refreshDocuments]);

  /* ---------- conversations ---------- */
  const mergeConversations = useCallback((server: ApiConversation[]) => {
    setConversations((local) => {
      const byServer = new Map(server.map((c) => [c.id, c]));
      const used = new Set<string>();
      const next: Conversation[] = [];
      for (const l of local) {
        const sid = l.serverId;
        if (!sid) { next.push(l); continue; } // brand-new chat that has not been sent yet
        const s = byServer.get(sid);
        if (!s) continue; // deleted elsewhere
        used.add(sid);
        next.push({ ...l, title: l.title === "New chat" ? s.title : l.title });
      }
      for (const s of server) {
        if (!used.has(s.id)) next.push({ id: s.id, serverId: s.id, loaded: false, title: s.title, updatedAt: s.created_at, messages: [] });
      }
      return next;
    });
  }, []);

  const createConversation = useCallback(() => {
    const id = uid("conv");
    setConversations((prev) => [{ id, title: "New chat", updatedAt: new Date().toISOString(), messages: [], loaded: true }, ...prev]);
    return id;
  }, []);

  const loadConversation = useCallback(
    async (id: string) => {
      const conv = convsRef.current.find((c) => c.id === id);
      if (!conv?.serverId || conv.loaded || loading.current.has(id)) return;
      loading.current.add(id);
      try {
        const detail = await api<ApiConversationDetail>(`/conversations/${conv.serverId}`);
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== id) return c;
            const last = detail.messages.at(-1)?.created_at ?? c.updatedAt;
            return { ...c, loaded: true, updatedAt: last, messages: detail.messages.map(mapMessage) };
          }),
        );
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) setConversations((prev) => prev.filter((c) => c.id !== id));
        else toast({ tone: "error", title: "Could not load conversation", description: errMessage(e) });
      } finally {
        loading.current.delete(id);
      }
    },
    [toast],
  );

  const deleteConversation = useCallback(
    (id: string) => {
      const conv = convsRef.current.find((c) => c.id === id);
      aborters.current[id]?.abort();
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (!conv?.serverId) return;
      api(`/conversations/${conv.serverId}`, { method: "DELETE" }).catch((e) => {
        toast({ tone: "error", title: "Could not delete conversation", description: errMessage(e) });
        api<ApiConversation[]>("/conversations").then(mergeConversations).catch(() => undefined);
      });
    },
    [mergeConversations, toast],
  );

  const renameConversation = useCallback((id: string, title: string) => {
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, title } : c)));
  }, []);

  const patchMessage = useCallback((convId: string, msgId: string, patch: Partial<Message>) => {
    setConversations((prev) =>
      prev.map((c) => (c.id !== convId ? c : { ...c, updatedAt: new Date().toISOString(), messages: c.messages.map((m) => (m.id === msgId ? { ...m, ...patch } : m)) })),
    );
  }, []);

  const stopGeneration = useCallback((convId: string) => {
    aborters.current[convId]?.abort();
    setGenerating((g) => ({ ...g, [convId]: false }));
    setConversations((prev) => prev.map((c) => (c.id !== convId ? c : { ...c, messages: c.messages.map((m) => (m.streaming ? { ...m, streaming: false } : m)) })));
  }, []);

  const sendMessage = useCallback(
    (convId: string, text: string, filters: Filters, attachments?: MessageAttachment[]) => {
      const conv = convsRef.current.find((c) => c.id === convId);
      const userMsg: Message = {
        id: uid("msg"),
        role: "user",
        content: text,
        attachments: attachments?.length ? attachments : undefined,
        createdAt: new Date().toISOString(),
      };
      const botId = uid("msg");
      const bot: Message = { id: botId, role: "assistant", content: "", streaming: true, createdAt: new Date().toISOString() };
      setConversations((prev) =>
        prev.map((c) => (c.id !== convId ? c : { ...c, title: c.messages.length === 0 ? text.slice(0, 60) : c.title, updatedAt: new Date().toISOString(), messages: [...c.messages, userMsg, bot] })),
      );
      setGenerating((g) => ({ ...g, [convId]: true }));

      const ctrl = new AbortController();
      aborters.current[convId] = ctrl;
      let content = "";
      let citations: Citation[] = [];
      let failed = false;
      let finished = false;

      const fail = (message: string) => {
        failed = true;
        patchMessage(convId, botId, {
          streaming: false,
          content: content ? `${content}\n\n(The response was interrupted. Please ask again.)` : `Sorry, I couldn't complete that. ${message}`,
        });
      };

      const activeLocal = localModelRef.current;
      if (activeLocal.enabled && activeLocal.model) {
        const startedAt = performance.now();
        (async () => {
          const retrieved = await retrieveForLocalAsk(
            { question: text, conversation_id: conv?.serverId, filters: toApiFilters(filters, docsRef.current) },
            ctrl.signal,
          );
          setConversations((prev) =>
            prev.map((c) => (c.id === convId ? { ...c, serverId: retrieved.conversation_id, loaded: true } : c)),
          );
          if (retrieved.direct_reply !== null) {
            patchMessage(convId, botId, {
              streaming: false,
              content: retrieved.direct_reply,
              latencyMs: retrieved.retrieval_ms,
              tokens: Math.max(1, Math.round(retrieved.direct_reply.length / 4)),
            });
            return;
          }
          citations = retrieved.citations.map(mapCitation);
          patchMessage(convId, botId, { citations: citations.length ? citations : undefined });

          await streamOllamaChat(
            activeLocal.baseUrl,
            activeLocal.model,
            retrieved.prompt_messages,
            ctrl.signal,
            (token) => {
              content += token.replace(/\u3010/g, "[").replace(/\u3011/g, "]");
              patchMessage(convId, botId, { content });
            },
          );
          const clean = stripInvalidCitations(content, citations.length);
          const latencyMs = Math.round(performance.now() - startedAt);
          const outputTokens = Math.max(1, Math.round(clean.length / 4));
          const saved = await completeLocalAsk({
            conversation_id: retrieved.conversation_id,
            content: clean,
            citations: retrieved.citations,
            latency_ms: latencyMs,
            output_tokens: outputTokens,
          });
          patchMessage(convId, botId, {
            id: saved.message_id,
            streaming: false,
            content: clean,
            latencyMs,
            tokens: outputTokens,
          });
        })()
          .catch((e) => {
            if (e instanceof DOMException && e.name === "AbortError") return;
            fail(errMessage(e));
          })
          .finally(() => {
            if (!failed && ctrl.signal.aborted) patchMessage(convId, botId, { streaming: false });
            delete aborters.current[convId];
            setGenerating((g) => ({ ...g, [convId]: false }));
          });
        return;
      }

      const steps: string[] = [];
      streamAsk(
        { question: text, conversation_id: conv?.serverId, filters: toApiFilters(filters, docsRef.current), agentic: filters.agentic },
        {
          onStep: (step) => {
            steps.push(step);
            patchMessage(convId, botId, { steps: [...steps] });
          },
          onCitations: (items) => {
            citations = items.map(mapCitation);
            patchMessage(convId, botId, { citations: citations.length ? citations : undefined });
          },
          onToken: (t) => {
            content += t;
            patchMessage(convId, botId, { content });
          },
          onDone: (info) => {
            finished = true;
            if (content.includes("enough information in your uploaded documents") && !content.includes("[")) {
              patchMessage(convId, botId, { citations: undefined });
            }
            patchMessage(convId, botId, {
              id: info.message_id,
              streaming: false,
              content: stripInvalidCitations(content, citations.length),
              latencyMs: info.latency_ms,
              tokens: info.usage?.output_tokens,
            });
            setConversations((prev) => prev.map((c) => (c.id === convId ? { ...c, serverId: info.conversation_id, loaded: true } : c)));
          },
          onError: fail,
        },
        ctrl.signal,
      )
        .then(() => {
          // The stream closed with neither `done` nor `error` (server restart, proxy cut).
          if (!finished && !failed && !ctrl.signal.aborted) fail("The connection was lost.");
        })
        .catch((e) => {
          if (e instanceof DOMException && e.name === "AbortError") return;
          fail(errMessage(e));
        })
        .finally(() => {
          if (!failed && ctrl.signal.aborted) patchMessage(convId, botId, { streaming: false });
          delete aborters.current[convId];
          setGenerating((g) => ({ ...g, [convId]: false }));
        });
    },
    [patchMessage],
  );

  const setFeedback = useCallback(
    (convId: string, msgId: string, value: "up" | "down" | null) => {
      const prev = convsRef.current.find((c) => c.id === convId)?.messages.find((m) => m.id === msgId)?.feedback ?? null;
      patchMessage(convId, msgId, { feedback: value });
      if (isLocalId(msgId)) return; // not saved on the server (e.g. generation was stopped)
      api(`/messages/${msgId}/feedback`, { method: "POST", json: { feedback: value === "up" ? 1 : value === "down" ? -1 : null } }).catch((e) => {
        patchMessage(convId, msgId, { feedback: prev });
        toast({ tone: "error", title: "Could not save feedback", description: errMessage(e) });
      });
    },
    [patchMessage, toast],
  );

  const isGenerating = useCallback((id: string) => !!generating[id], [generating]);

  /* ---------- email sources ---------- */
  const refreshSources = useCallback(async () => {
    const list = await api<ApiSource[]>("/sources/email");
    setSources((prev) => list.map((s) => mapSource(s, prev.find((p) => p.id === s.id))));
  }, []);

  const syncEmail = useCallback(
    async (id: string) => {
      setSources((prev) => prev.map((s) => (s.id === id ? { ...s, status: "syncing" } : s)));
      try {
        const r = await api<{ newly_indexed: number }>(`/sources/email/${id}/sync`, { method: "POST" });
        toast({ tone: "success", title: "Sync complete", description: `${r.newly_indexed} new message${r.newly_indexed === 1 ? "" : "s"} indexed.` });
      } catch (e) {
        toast({ tone: "error", title: "Sync failed", description: errMessage(e) });
      } finally {
        await Promise.allSettled([refreshSources(), refreshDocuments()]);
        setSources((prev) => prev.map((s) => (s.id === id && s.status === "syncing" ? { ...s, status: "connected" } : s)));
      }
    },
    [refreshDocuments, refreshSources, toast],
  );

  const connectEmail = useCallback(
    async (input: { email: string; host: string; password: string }) => {
      const src = await api<ApiSource>("/sources/email", {
        method: "POST",
        json: { host: input.host, port: 993, username: input.email, app_password: input.password, label: input.email },
      });
      localStorage.setItem(HOSTS_KEY, JSON.stringify({ ...readHosts(), [src.id]: input.host }));
      setSources((prev) => [...prev, mapSource(src)]);
      void syncEmail(src.id);
    },
    [syncEmail],
  );

  const disconnectEmail = useCallback(
    async (id: string) => {
      await api(`/sources/email/${id}`, { method: "DELETE" });
      setSources((prev) => prev.filter((s) => s.id !== id));
      void refreshDocuments().catch(() => undefined);
    },
    [refreshDocuments],
  );

  const emailDocs = documents.filter((d) => d.sourceType === "email").length;
  const emails = useMemo<EmailAccount[]>(() => sources.map((s) => ({ ...s, messageCount: sources.length === 1 ? emailDocs : 0 })), [sources, emailDocs]);

  /* ---------- eval ---------- */
  const runEval = useCallback(
    async (
      config: EvalRun["config"],
      options?: { documentId?: string; questions?: string[] },
    ) => {
      setEvalRunning(true);
      try {
        const body: Record<string, unknown> = {
          enable_hybrid: config.hybrid,
          enable_rerank: config.rerank,
          top_k: config.topK,
        };
        if (options?.documentId) body.document_id = options.documentId;
        if (options?.questions?.length) body.questions = options.questions;

        const run = await api<ApiEvalRun>("/eval/run", { method: "POST", json: body });
        setEvalRuns((prev) => [mapEvalRun(run), ...prev]);
      } catch (e) {
        toast({ tone: "error", title: "Evaluation failed", description: errMessage(e) });
      } finally {
        setEvalRunning(false);
      }
    },
    [toast],
  );

  const seedSampleEvalDocs = useCallback(async () => {
    try {
      const res = await api<{ created_docs: number; total_sample_docs: number }>("/eval/seed-sample-docs", {
        method: "POST",
      });
      await refreshDocuments();
      toast({
        tone: "success",
        title: res.created_docs > 0 ? "Sample benchmark docs loaded" : "Sample docs already loaded",
        description: `Indexed ${res.total_sample_docs} sample sources for the 20-question benchmark.`,
      });
    } catch (e) {
      toast({ tone: "error", title: "Could not load sample docs", description: errMessage(e) });
    }
  }, [refreshDocuments, toast]);

  /* ---------- load everything once signed in; reset on sign-out ---------- */
  const userId = user?.id;
  useEffect(() => {
    if (!userId) {
      setReady(false);
      setDocuments([]);
      setConversations([]);
      setSources([]);
      setEvalRuns([]);
      return;
    }
    let cancelled = false;
    (async () => {
      const [docs, convs, srcs, runs] = await Promise.allSettled([
        refreshDocuments(),
        api<ApiConversation[]>("/conversations").then(mergeConversations),
        refreshSources(),
        api<ApiEvalRun[]>("/eval/runs").then((r) => !cancelled && setEvalRuns(r.map(mapEvalRun))),
      ]);
      if (cancelled) return;
      const firstError = [docs, convs, srcs, runs].find((r): r is PromiseRejectedResult => r.status === "rejected");
      if (firstError) toast({ tone: "error", title: "Could not load your data", description: errMessage(firstError.reason) });
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  useEffect(() => {
    const a = aborters.current;
    return () => Object.values(a).forEach((c) => c.abort());
  }, []);

  const value = useMemo<DataCtx>(
    () => ({
      ready, documents, uploadFiles, deleteDocument, reprocessDocument,
      conversations, createConversation, loadConversation, deleteConversation, renameConversation, sendMessage, stopGeneration, setFeedback, isGenerating,
      emails, connectEmail, syncEmail, disconnectEmail,
      evalRuns, evalRunning, runEval, seedSampleEvalDocs,
      localModel, setLocalModel,
    }),
    [ready, documents, uploadFiles, deleteDocument, reprocessDocument, conversations, createConversation, loadConversation, deleteConversation, renameConversation, sendMessage, stopGeneration, setFeedback, isGenerating, emails, connectEmail, syncEmail, disconnectEmail, evalRuns, evalRunning, runEval, seedSampleEvalDocs, localModel, setLocalModel],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData(): DataCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useData must be used inside DataProvider");
  return ctx;
}
