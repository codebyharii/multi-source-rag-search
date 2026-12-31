export type SourceType = "file" | "email";
export type DocStatus = "queued" | "processing" | "ready" | "failed";
export type DateRange = "any" | "7d" | "30d" | "1y";

export interface User {
  id: string;
  name: string;
  email: string;
}

export interface DocumentItem {
  id: string;
  /** Backend id once the upload request has been accepted. */
  serverId?: string;
  filename: string;
  sizeKb: number;
  status: DocStatus;
  progress: number;
  pages: number;
  chunks: number;
  sourceType: SourceType;
  createdAt: string;
  error?: string;
}

export interface Citation {
  n: number;
  docId: string;
  filename: string;
  page?: number;
  snippet: string;
  score: number;
  sourceType: SourceType;
  sender?: string;
  date?: string;
}

export interface MessageAttachment {
  id: string;
  filename: string;
}

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  attachments?: MessageAttachment[];
  citations?: Citation[];
  createdAt: string;
  streaming?: boolean;
  /** What agentic search did, shown above the answer. Not saved. */
  steps?: string[];
  latencyMs?: number;
  tokens?: number;
  feedback?: "up" | "down" | null;
}

export interface Conversation {
  id: string;
  /** Backend conversation id (equals `id` for conversations loaded from the server). */
  serverId?: string;
  /** False until the messages of a server conversation have been fetched. */
  loaded?: boolean;
  title: string;
  updatedAt: string;
  messages: Message[];
}

export interface Filters {
  sourceTypes: SourceType[];
  range: DateRange;
  docIds: string[];
  /** Let the model plan and repeat searches. Cloud models only. */
  agentic?: boolean;
}

export interface EmailAccount {
  id: string;
  email: string;
  host: string;
  folder: string;
  status: "connected" | "syncing" | "error";
  lastSyncedAt: string | null;
  messageCount: number;
  syncProgress: number;
}

export interface EvalQuestionResult {
  id: string;
  question: string;
  expected: string;
  hit: boolean;
  rank: number | null;
}

export interface EvalRun {
  id: string;
  label: string;
  config: { hybrid: boolean; rerank: boolean; topK: number };
  hitRate: number;
  mrr: number;
  faithfulness: number;
  avgLatencyMs: number;
  createdAt: string;
  results: EvalQuestionResult[];
}
