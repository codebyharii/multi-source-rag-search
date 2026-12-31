/**
 * Thin typed client for the FastAPI backend.
 *
 * - Access token lives in memory only (never localStorage).
 * - The rotating refresh token is an httpOnly cookie, so we send `credentials: "include"`.
 * - A 401 triggers one single-flight refresh, then the request is retried once.
 */

export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const API = `${API_BASE}/api/v1`;

let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;
let onSessionExpired: (() => void) | null = null;
/** True only when the server rejected the cookie, not when it was unreachable. */
let sessionRejected = false;

export function setAccessToken(token: string | null) {
  accessToken = token;
}
export function getAccessToken() {
  return accessToken;
}
export function setSessionExpiredHandler(fn: (() => void) | null) {
  onSessionExpired = fn;
}

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
    this.name = "ApiError";
  }
}

/** Backend errors arrive as `{error:{code,message}}` or FastAPI's `{detail}`. */
async function toApiError(res: Response): Promise<ApiError> {
  let message = `Request failed (${res.status})`;
  let code: string | undefined;
  try {
    const body = await res.json();
    if (typeof body?.error?.message === "string") {
      message = body.error.message;
      code = body.error.code;
    } else if (typeof body?.detail === "string") {
      message = body.detail;
    } else if (Array.isArray(body?.detail) && body.detail[0]?.msg) {
      message = String(body.detail[0].msg);
    }
  } catch {
    /* non-JSON error body */
  }
  if (res.status === 429) message = "Too many requests. Please wait a moment and try again.";
  return new ApiError(message, res.status, code);
}

function networkError(): ApiError {
  return new ApiError("Cannot reach the server. Check that the backend is running.", 0, "network");
}

/** Exchange the refresh cookie for a new access token. Returns true on success. */
export function refreshSession(): Promise<boolean> {
  if (!refreshing) {
    const exchange = async () => {
      try {
        const res = await fetch(`${API}/auth/refresh`, { method: "POST", credentials: "include" });
        sessionRejected = res.status === 401;
        if (!res.ok) return false;
        const data = (await res.json()) as { access_token: string };
        accessToken = data.access_token;
        return true;
      } catch {
        sessionRejected = false;
        return false;
      }
    };
    // The refresh token is single-use, so tabs must take turns or all but one get signed out.
    refreshing = Promise.resolve(
      typeof navigator !== "undefined" && navigator.locks
        ? navigator.locks.request("rag-auth-refresh", exchange)
        : exchange(),
    ).finally(() => {
      setTimeout(() => (refreshing = null), 0);
    });
  }
  return refreshing;
}

async function request(path: string, init: RequestInit = {}, retry = true): Promise<Response> {
  const headers = new Headers(init.headers);
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, { ...init, headers, credentials: "include" });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw networkError();
  }
  if (res.status === 401 && retry && !path.startsWith("/auth/")) {
    if (await refreshSession()) return request(path, init, false);
    if (sessionRejected) {
      accessToken = null;
      onSessionExpired?.();
    }
  }
  if (!res.ok) throw await toApiError(res);
  return res;
}

export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init;
  const headers = new Headers(rest.headers);
  let body = rest.body;
  if (json !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(json);
  }
  const res = await request(path, { ...rest, headers, body });
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/* ---------------- /ask Server-Sent Events ---------------- */

export interface AskFiltersPayload {
  source_type?: string;
  document_id?: string;
  document_ids?: string[];
  date_from?: string;
  date_to?: string;
}

export interface AskHandlers {
  onCitations: (items: ApiCitation[]) => void;
  onStep?: (text: string) => void;
  onToken: (text: string) => void;
  onDone: (info: { message_id: string; conversation_id: string; usage: Record<string, number>; latency_ms: number }) => void;
  onError: (message: string) => void;
}

export interface ApiCitation {
  n: number;
  doc_id: string;
  filename: string;
  page: number;
  snippet: string;
  score: number;
  source_type: string;
}

export interface RetrieveForLocalResponse {
  conversation_id: string;
  citations: ApiCitation[];
  prompt_messages: Array<{ role: string; content: string }>;
  direct_reply: string | null;
  retrieval_ms: number;
}

export async function retrieveForLocalAsk(
  body: { question: string; conversation_id?: string; filters?: AskFiltersPayload },
  signal: AbortSignal,
): Promise<RetrieveForLocalResponse> {
  return api<RetrieveForLocalResponse>("/ask/retrieve", { method: "POST", json: body, signal });
}

export async function completeLocalAsk(body: {
  conversation_id: string;
  content: string;
  citations: ApiCitation[];
  latency_ms: number;
  output_tokens: number;
}): Promise<{ message_id: string; conversation_id: string }> {
  return api<{ message_id: string; conversation_id: string }>("/ask/complete", {
    method: "POST",
    json: body,
  });
}

export async function fetchQuestionSuggestions(body: {
  document_ids?: string[];
  last_question?: string;
  last_answer?: string;
}): Promise<string[]> {
  const res = await api<{ suggestions: string[] }>("/ask/suggestions", {
    method: "POST",
    json: body,
  });
  return res.suggestions ?? [];
}

/** Questions left on this account. limit is null when there is no limit. */
export function fetchUsage(): Promise<{ limit: number | null; remaining: number | null }> {
  return api<{ limit: number | null; remaining: number | null }>("/usage");
}

export async function streamAsk(
  body: { question: string; conversation_id?: string; filters?: AskFiltersPayload; agentic?: boolean },
  handlers: AskHandlers,
  signal: AbortSignal,
): Promise<void> {
  const res = await request(
    "/ask",
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal },
  );
  if (!res.body) throw new ApiError("The server sent an empty response.", 502);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const dispatch = (raw: string) => {
    let event = "message";
    const data: string[] = [];
    for (const line of raw.split("\n")) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      else if (line.startsWith("data:")) data.push(line.slice(5).trimStart());
    }
    if (!data.length) return;
    let payload: unknown;
    try {
      payload = JSON.parse(data.join("\n"));
    } catch {
      return;
    }
    if (event === "step") handlers.onStep?.((payload as { text: string }).text ?? "");
    else if (event === "citations") handlers.onCitations(payload as ApiCitation[]);
    else if (event === "token") handlers.onToken((payload as { text: string }).text ?? "");
    else if (event === "done") handlers.onDone(payload as Parameters<AskHandlers["onDone"]>[0]);
    else if (event === "error") handlers.onError((payload as { message?: string }).message ?? "The model failed to respond.");
  };

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
    let idx: number;
    while ((idx = buffer.indexOf("\n\n")) !== -1) {
      dispatch(buffer.slice(0, idx));
      buffer = buffer.slice(idx + 2);
    }
  }
  if (buffer.trim()) dispatch(buffer);
}

/* ---------------- response shapes ---------------- */

export interface ApiUser {
  id: string;
  email: string;
  role: string;
  created_at: string;
}
export interface ApiAuthResponse {
  access_token: string;
  expires_in: number;
  user: ApiUser;
}
export interface ApiDocument {
  id: string;
  source_type: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
  status: "queued" | "processing" | "ready" | "failed";
  error: string | null;
  page_count: number;
  chunk_count: number;
  created_at: string;
}
export interface ApiMessage {
  id: string;
  conversation_id: string;
  role: "user" | "assistant";
  content: string;
  citations: ApiCitation[];
  usage: Record<string, number>;
  latency_ms: number | null;
  feedback: number | null;
  created_at: string;
}
export interface ApiConversation {
  id: string;
  title: string;
  created_at: string;
}
export interface ApiConversationDetail extends ApiConversation {
  messages: ApiMessage[];
}
export interface ApiSource {
  id: string;
  type: string;
  label: string;
  status: string;
  error: string | null;
  last_synced_at: string | null;
  last_uid: number;
  created_at: string;
}
export interface ApiEvalRun {
  id: string;
  config: { enable_hybrid?: boolean; enable_rerank?: boolean; top_k?: number };
  hit_rate: number;
  mrr: number;
  faithfulness: number;
  results: {
    question: string;
    expected_doc?: string;
    expected_page?: number | null;
    hit: number;
    reciprocal_rank: number;
  }[];
  created_at: string;
}
