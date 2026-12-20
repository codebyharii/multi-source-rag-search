import type {
  Citation,
  Conversation,
  DocumentItem,
  EmailAccount,
  EvalRun,
  Filters,
  SourceType,
} from "./types";

const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();

export const seedDocuments: DocumentItem[] = [
  { id: "doc_refund", filename: "refund-policy.pdf", sizeKb: 412, status: "ready", progress: 100, pages: 6, chunks: 14, sourceType: "file", createdAt: daysAgo(12) },
  { id: "doc_handbook", filename: "employee-handbook.docx", sizeKb: 1180, status: "ready", progress: 100, pages: 32, chunks: 71, sourceType: "file", createdAt: daysAgo(9) },
  { id: "doc_roadmap", filename: "q3-product-roadmap.txt", sizeKb: 18, status: "ready", progress: 100, pages: 2, chunks: 5, sourceType: "file", createdAt: daysAgo(3) },
  { id: "doc_security", filename: "security-whitepaper.pdf", sizeKb: 2240, status: "ready", progress: 100, pages: 18, chunks: 44, sourceType: "file", createdAt: daysAgo(1) },
];

export const seedEmails: EmailAccount[] = [
  { id: "mail_1", email: "you@gmail.com", host: "imap.gmail.com", folder: "INBOX", status: "connected", lastSyncedAt: daysAgo(0.1), messageCount: 128, syncProgress: 100 },
];

export const seedConversations: Conversation[] = [
  {
    id: "conv_welcome",
    title: "What is our refund window?",
    updatedAt: daysAgo(0.2),
    messages: [
      { id: "m1", role: "user", content: "What is our refund window?", createdAt: daysAgo(0.2) },
      {
        id: "m2",
        role: "assistant",
        content:
          "Customers can request a full refund within **30 days** of purchase [1]. Refunds for annual plans are prorated after that window [2].",
        createdAt: daysAgo(0.2),
        latencyMs: 1840,
        tokens: 96,
        feedback: "up",
        citations: [
          { n: 1, docId: "doc_refund", filename: "refund-policy.pdf", page: 2, snippet: "Customers may request a full refund within 30 days of the original purchase date, no questions asked.", score: 0.93, sourceType: "file" },
          { n: 2, docId: "doc_refund", filename: "refund-policy.pdf", page: 3, snippet: "Annual subscriptions cancelled after the 30 day window are refunded on a prorated basis for unused full months.", score: 0.81, sourceType: "file" },
        ],
      },
    ],
  },
];

/* ---------- knowledge base used by the mock retrieval engine ---------- */

interface KbChunk {
  docId: string;
  filename: string;
  sourceType: SourceType;
  page?: number;
  text: string;
  keywords: string[];
  answer: string;
  ageDays: number;
  sender?: string;
}

const KB: KbChunk[] = [
  { docId: "doc_refund", filename: "refund-policy.pdf", sourceType: "file", page: 2, ageDays: 12, keywords: ["refund", "window", "days", "return", "money"], text: "Customers may request a full refund within 30 days of the original purchase date, no questions asked.", answer: "Customers can request a full refund within **30 days** of purchase" },
  { docId: "doc_refund", filename: "refund-policy.pdf", page: 3, sourceType: "file", ageDays: 12, keywords: ["refund", "annual", "prorated", "subscription", "cancel"], text: "Annual subscriptions cancelled after the 30 day window are refunded on a prorated basis for unused full months.", answer: "Annual plans cancelled later are **prorated** for unused full months" },
  { docId: "doc_handbook", filename: "employee-handbook.docx", sourceType: "file", page: 14, ageDays: 9, keywords: ["leave", "vacation", "pto", "holiday", "days", "paid"], text: "Full-time employees accrue 24 days of paid time off per year. Up to 5 unused days may be carried over to the next calendar year.", answer: "Full-time employees get **24 days of paid leave** per year, with up to 5 days carried over" },
  { docId: "doc_handbook", filename: "employee-handbook.docx", sourceType: "file", page: 21, ageDays: 9, keywords: ["remote", "work", "home", "hybrid", "office"], text: "Employees may work remotely up to three days per week with manager approval. Core collaboration hours are 11:00 to 16:00 local time.", answer: "Remote work is allowed **up to three days a week** with manager approval" },
  { docId: "doc_roadmap", filename: "q3-product-roadmap.txt", sourceType: "file", page: 1, ageDays: 3, keywords: ["roadmap", "q3", "launch", "release", "planned", "feature", "ship"], text: "Q3 priorities: (1) ship hybrid search to all workspaces in August, (2) launch the email connector beta in September, (3) publish public API docs.", answer: "Q3 plan: hybrid search in **August**, the email connector beta in **September**, then public API docs" },
  { docId: "doc_security", filename: "security-whitepaper.pdf", sourceType: "file", page: 7, ageDays: 1, keywords: ["security", "encryption", "encrypted", "data", "rest", "transit", "compliance"], text: "All customer data is encrypted at rest with AES-256 and in transit with TLS 1.3. Credentials for connected mailboxes are additionally wrapped with per-tenant keys.", answer: "Data is encrypted with **AES-256 at rest** and **TLS 1.3 in transit**" },
  { docId: "doc_security", filename: "security-whitepaper.pdf", sourceType: "file", page: 11, ageDays: 1, keywords: ["isolation", "tenant", "access", "permissions", "users", "private"], text: "Every query is scoped to the authenticated user. Retrieval filters on user_id before any similarity search is executed.", answer: "Every query is scoped to the signed-in user before retrieval runs" },
  { docId: "mail_1", filename: "Re: Invoice #4821 overdue", sourceType: "email", ageDays: 4, sender: "priya.sharma@acme.io", keywords: ["invoice", "4821", "payment", "overdue", "acme", "due", "paid"], text: "Hi, just a reminder that invoice #4821 for $3,200 was due on the 5th. Please confirm the payment date by Friday.", answer: "Priya from Acme flagged invoice **#4821 ($3,200)** as overdue and wants a payment date by Friday" },
  { docId: "mail_1", filename: "Vendor contract renewal", sourceType: "email", ageDays: 20, sender: "legal@northwind.com", keywords: ["contract", "renewal", "vendor", "northwind", "sign", "terms", "legal"], text: "The Northwind contract renews on 1 October. Legal has attached the updated terms with a 6% price increase for your review.", answer: "The Northwind contract renews on **1 October** with a **6% price increase**" },
  { docId: "mail_1", filename: "Offsite planning thread", sourceType: "email", ageDays: 45, sender: "ravi@yourcompany.com", keywords: ["offsite", "team", "event", "planning", "venue", "budget", "goa"], text: "Offsite is locked for 14 to 16 November in Goa. Budget per head is capped at 450 USD including travel.", answer: "The offsite is **14 to 16 November in Goa** with a 450 USD per head cap" },
];

const STOP = new Set(["the", "a", "an", "is", "are", "what", "who", "how", "do", "does", "we", "our", "my", "of", "to", "in", "for", "and", "on", "about", "me", "tell", "when", "which", "can", "i"]);

function tokenize(q: string): string[] {
  return q
    .toLowerCase()
    .replace(/[^a-z0-9#\s]/g, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^#/, ""))
    .filter((t) => t && !STOP.has(t));
}

export function mockRetrieve(question: string, filters: Filters, readyDocIds: Set<string>): Citation[] {
  const terms = tokenize(question);
  const maxAge = { any: Infinity, "7d": 7, "30d": 30, "1y": 365 }[filters.range];

  const scored = KB.filter((c) => {
    if (!filters.sourceTypes.includes(c.sourceType)) return false;
    if (c.ageDays > maxAge) return false;
    if (filters.docId !== "all" && c.docId !== filters.docId) return false;
    if (c.sourceType === "file" && !readyDocIds.has(c.docId)) return false;
    return true;
  })
    .map((c) => {
      const hay = new Set([...c.keywords, ...tokenize(c.text)]);
      const hits = terms.filter((t) => hay.has(t)).length;
      return { c, raw: hits };
    })
    .filter((x) => x.raw > 0)
    .sort((a, b) => b.raw - a.raw)
    .slice(0, 3);

  return scored.map(({ c, raw }, i) => ({
    n: i + 1,
    docId: c.docId,
    filename: c.filename,
    page: c.page,
    snippet: c.text,
    score: Math.min(0.97, 0.55 + raw * 0.14 - i * 0.04),
    sourceType: c.sourceType,
    sender: c.sender,
    date: new Date(Date.now() - c.ageDays * 86_400_000).toISOString(),
  }));
}

export function composeAnswer(citations: Citation[]): string {
  if (citations.length === 0) {
    return "I don't have enough information in your documents or emails to answer that. Try widening the filters or uploading a relevant source.";
  }
  const lines = citations.map((c) => {
    const kb = KB.find((k) => k.docId === c.docId && k.text === c.snippet);
    return `${kb?.answer ?? c.snippet}[${c.n}]`;
  });
  return `${lines.join(". ")}.`;
}

/* ---------- evaluation seed ---------- */

const evalQuestions = [
  "What is the refund window?",
  "How many PTO days do employees get?",
  "When does hybrid search ship?",
  "How is customer data encrypted?",
  "Which invoice is overdue?",
  "When does the Northwind contract renew?",
  "What are the core collaboration hours?",
  "Where is the offsite held?",
  "Can annual plans be refunded?",
  "What is the remote work policy?",
];

function makeResults(hitCount: number, seedOffset: number) {
  return evalQuestions.map((q, i) => {
    const hit = (i + seedOffset) % 10 < hitCount;
    return { id: `q${i + 1}`, question: q, expected: ["refund-policy.pdf", "employee-handbook.docx", "q3-product-roadmap.txt", "security-whitepaper.pdf", "Invoice #4821", "Vendor contract", "employee-handbook.docx", "Offsite thread", "refund-policy.pdf", "employee-handbook.docx"][i], hit, rank: hit ? ((i + seedOffset) % 3) + 1 : null };
  });
}

export const seedEvalRuns: EvalRun[] = [
  { id: "run_3", label: "Hybrid + rerank", config: { hybrid: true, rerank: true, topK: 5 }, hitRate: 0.9, mrr: 0.78, faithfulness: 0.94, avgLatencyMs: 2310, createdAt: daysAgo(0.5), results: makeResults(9, 0) },
  { id: "run_2", label: "Hybrid (BM25 + vector)", config: { hybrid: true, rerank: false, topK: 5 }, hitRate: 0.76, mrr: 0.62, faithfulness: 0.9, avgLatencyMs: 1650, createdAt: daysAgo(2), results: makeResults(8, 3) },
  { id: "run_1", label: "Vector only", config: { hybrid: false, rerank: false, topK: 5 }, hitRate: 0.62, mrr: 0.47, faithfulness: 0.88, avgLatencyMs: 1420, createdAt: daysAgo(4), results: makeResults(6, 5) },
];

export function buildEvalRun(config: EvalRun["config"]): EvalRun {
  const base = (config.hybrid ? 0.74 : 0.6) + (config.rerank ? 0.13 : 0) + (config.topK >= 10 ? 0.04 : 0);
  const hitRate = Math.min(0.97, base + (Math.random() - 0.5) * 0.04);
  const label = `${config.hybrid ? "Hybrid" : "Vector only"}${config.rerank ? " + rerank" : ""} (k=${config.topK})`;
  return {
    id: `run_${Math.random().toString(36).slice(2, 7)}`,
    label,
    config,
    hitRate,
    mrr: hitRate - 0.14,
    faithfulness: 0.88 + (config.rerank ? 0.05 : 0.01),
    avgLatencyMs: 1400 + (config.hybrid ? 250 : 0) + (config.rerank ? 660 : 0),
    createdAt: new Date().toISOString(),
    results: makeResults(Math.round(hitRate * 10), Math.floor(Math.random() * 7)),
  };
}
