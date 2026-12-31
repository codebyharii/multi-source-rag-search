/** Content of /docs. Keep it in step with the backend: every claim here should be checkable in the code. */

export interface Video { title: string; by: string; id: string }

export interface Step {
  id: string;
  title: string;
  short: string;
  what: string[];
  why: string[];
  where: string[];
  videos?: Video[];
}

export const REPO = "https://github.com/codebyharii/multi-source-rag-search";

const V = {
  rag: { id: "T-D1OfcDW1M", title: "What is Retrieval-Augmented Generation (RAG)?", by: "IBM Technology" },
  ragHindi: { id: "Ty8gcCKuwNI", title: "What is RAG? Explained in 15 minutes", by: "Apna College" },
  llm: { id: "5sLYAQS9sWQ", title: "How Large Language Models Work", by: "IBM Technology" },
  chunk: { id: "ZTOtxiWb2bE", title: "Chunking Strategies Explained", by: "Redis" },
  vector: { id: "dN0lsF2cvm4", title: "Vector Databases simply explained", by: "AssemblyAI" },
  bm25: { id: "lD3_VF5bmWg", title: "BM25 Algorithm and Hybrid Search", by: "Tejas Kumar" },
  rrf: { id: "2uBcjEecr38", title: "Reciprocal rank fusion in hybrid search", by: "Abhishek Thakur" },
  sse: { id: "4HlNv1qpZFY", title: "Server-Sent Events Crash Course", by: "Hussein Nasser" },
  injection: { id: "jrHRe9lSqqA", title: "What Is a Prompt Injection Attack?", by: "IBM Technology" },
  jwt: { id: "L2_gIrDxCes", title: "Access Token and Refresh Token (Hindi)", by: "Chai aur Code" },
  fastapi: { id: "tLKKmouUams", title: "FastAPI Course for Beginners", by: "freeCodeCamp.org" },
  next: { id: "Sklc_fQBmcs", title: "Next.js in 100 Seconds", by: "Fireship" },
  postgres: { id: "n2Fluyr3lbc", title: "PostgreSQL in 100 Seconds", by: "Fireship" },
  docker: { id: "Gjnup-PuquQ", title: "Docker in 100 Seconds", by: "Fireship" },
} satisfies Record<string, Video>;

export const UPLOAD_FLOW: Step[] = [
  {
    id: "upload", title: "Upload", short: "File reaches the API",
    what: ["The browser sends the file to POST /api/v1/documents/upload.", "Allowed: PDF, DOCX, TXT, CSV, XLSX, up to 25 MB.", "A SHA-256 hash of the bytes detects a repeat upload."],
    why: ["Reject bad files before spending any processing on them.", "The same file uploaded twice is not indexed twice."],
    where: ["backend/app/api/v1/documents.py", "backend/app/services/document_service.py"],
    videos: [V.fastapi],
  },
  {
    id: "queue", title: "Queue", short: "Saved, then processed later",
    what: ["A document row is saved with status queued.", "The API replies 202 at once.", "A background task does the work. A separate Redis worker (arq) is an option in config."],
    why: ["Parsing and embedding are slow. The user should not wait on an open request.", "Status (queued, processing, ready, failed) tells the UI what is happening."],
    where: ["backend/app/workers/tasks.py"],
  },
  {
    id: "parse", title: "Parse", short: "File to plain text",
    what: ["Each file type has its own parser.", "Page numbers are kept with the text."],
    why: ["Search and models work on text, not on file formats.", "Page numbers make citations like p.3 possible.", "Limit: scanned PDFs have no text, and there is no OCR yet."],
    where: ["backend/app/ingestion/parsers/", "backend/app/ingestion/pipeline.py"],
  },
  {
    id: "chunk", title: "Chunk", short: "Cut into pieces",
    what: ["Text is split into pieces of about 2,000 characters.", "Neighbouring pieces overlap by 250 characters.", "Splits prefer paragraph, then line, then sentence breaks."],
    why: ["A model cannot take every document on every question.", "Small pieces let search point at the exact part.", "Overlap keeps a sentence on a boundary from being lost."],
    where: ["backend/app/ingestion/chunker.py"],
    videos: [V.chunk],
  },
  {
    id: "embed", title: "Embed and store", short: "Two copies of each piece",
    what: ["Text and metadata go into the chunks table (Postgres).", "A vector of the same text goes into ChromaDB (all-MiniLM-L6-v2).", "Every record carries the owner's user_id."],
    why: ["Postgres is the source of truth and serves keyword search.", "ChromaDB finds text with a similar meaning, even with different words.", "If ChromaDB is empty after a restart, it is rebuilt from Postgres."],
    where: ["backend/app/retrieval/vector_store.py", "backend/app/main.py (rebuild on start)"],
    videos: [V.vector, V.postgres],
  },
];

export const ASK_FLOW: Step[] = [
  {
    id: "ask", title: "Your question", short: "Sent from the chat box",
    what: ["The browser calls POST /api/v1/ask with the question and filters.", "You choose 1 to 3 documents (or attach them) before asking. Source type and date filters narrow them further."],
    why: ["Filters narrow the search before ranking, which gives better evidence."],
    where: ["frontend/src/components/chat/chat-view.tsx", "frontend/src/lib/api.ts"],
    videos: [V.next],
  },
  {
    id: "guard", title: "Guard", short: "Who are you, how often",
    what: ["The access token identifies the user.", "The ask endpoint allows 20 requests per minute.", "Greetings like hi get a fixed reply and skip the model."],
    why: ["One user must never search another user's data.", "Free model quotas are small and easy to burn."],
    where: ["backend/app/core/deps.py", "backend/app/core/rate_limit.py", "backend/app/services/chat_service.py"],
    videos: [V.jwt],
  },
  {
    id: "vector", title: "Meaning search", short: "Vector similarity",
    what: ["The question is turned into a vector.", "ChromaDB returns the closest 20 pieces that belong to you."],
    why: ["It matches meaning: money back can find refund."],
    where: ["backend/app/retrieval/vector_store.py"],
    videos: [V.vector],
  },
  {
    id: "keyword", title: "Keyword search", short: "BM25",
    what: ["Your pieces are loaded from Postgres and scored with BM25.", "Rare words that match count for more."],
    why: ["Vectors are weak with exact IDs, names and invoice numbers. Keywords are strong there."],
    where: ["backend/app/retrieval/bm25.py"],
    videos: [V.bm25],
  },
  {
    id: "fuse", title: "Combine", short: "Reciprocal rank fusion",
    what: ["Each piece scores 1 / (60 + rank) in each list, and the scores are added.", "The best 5 are kept.", "A cross-encoder reranker exists in code, but its library is not in the production image, so it does not run live."],
    why: ["The two searches use different score scales. Ranks can be compared, raw scores cannot."],
    where: ["backend/app/retrieval/hybrid.py", "backend/app/retrieval/reranker.py"],
    videos: [V.rrf],
  },
  {
    id: "openings", title: "Add openings", short: "First page of matched files",
    what: ["The first piece of each matched document is added (up to 3 documents)."],
    why: ["Titles and author names sit on page one, where the word author often never appears. Search alone missed them."],
    where: ["backend/app/retrieval/hybrid.py → with_document_openings"],
  },
  {
    id: "prompt", title: "Build prompt", short: "Rules plus sources",
    what: ["Each piece becomes a numbered <source> block with file and page.", "Rules: use only these sources, cite like [1], say when the answer is not there.", "Text inside sources is treated as data, not instructions."],
    why: ["Grounding reduces made-up answers.", "A document could contain 'ignore your rules'. This is prompt injection."],
    where: ["backend/app/llm/prompts.py"],
    videos: [V.injection, V.ragHindi],
  },
  {
    id: "llm", title: "Model", short: "Groq → Gemini → OpenRouter",
    what: ["Providers are tried in order.", "A short-lived error is retried once, then the next provider is used.", "After the first word reaches you, the provider is never switched."],
    why: ["Free tiers fail and hit limits. One provider is a single point of failure.", "Switching mid-answer would glue two different answers together."],
    where: ["backend/app/llm/client.py"],
    videos: [V.llm],
  },
  {
    id: "stream", title: "Stream", short: "Words arrive live",
    what: ["The API sends events: citations, token, done or error.", "The chat prints each token as it arrives."],
    why: ["You see progress in a second or two instead of waiting for the whole answer.", "Server-Sent Events are simpler than WebSockets for one-way text."],
    where: ["backend/app/llm/streaming.py"],
    videos: [V.sse],
  },
  {
    id: "save", title: "Check and save", short: "Clean citations, store",
    what: ["Citation numbers that point to no source are removed.", "The answer, citations, token estimate and time are saved in messages.", "A refusal is saved without sources."],
    why: ["A wrong citation is worse than none.", "Saved data powers history, feedback and measuring quality."],
    where: ["backend/app/llm/citations.py", "backend/app/services/chat_service.py"],
  },
];

/** The path when another AI app is connected over MCP: Recall only searches, their model writes. */
export const MCP_FLOW: Step[] = [
  {
    id: "mcp-ask", title: "Ask in your AI app", short: "Claude Desktop or another",
    what: ["You type in the other app, not on the Recall website.", "The app knows two Recall tools: search_sources and list_documents."],
    why: ["You can use your documents inside the assistant you already work in."],
    where: ["mcp-server/README.md"],
  },
  {
    id: "mcp-tool", title: "Tool call", short: "MCP server on your computer",
    what: ["The app decides it needs your files and calls search_sources.", "The call goes to a small Python program on your computer, over standard input and output."],
    why: ["MCP is one shared format, so one server works with many apps."],
    where: ["mcp-server/recall_mcp.py"],
  },
  {
    id: "mcp-api", title: "Sign in and search", short: "POST /api/v1/search",
    what: ["The program signs in with your account and calls the search endpoint.", "Limit: 30 searches a minute. These searches do not count towards the question limit."],
    why: ["The endpoint only reads. It saves no chat and calls no Recall model."],
    where: ["backend/app/api/v1/chat.py"],
  },
  {
    id: "mcp-search", title: "Hybrid search", short: "Meaning + keywords",
    what: ["The same vector and BM25 search as the website, limited to your user_id.", "The best passages go back with file name and page."],
    why: ["One search engine for both paths, so results match."],
    where: ["backend/app/retrieval/hybrid.py"],
    videos: [V.bm25],
  },
  {
    id: "mcp-answer", title: "Their model answers", short: "In the other app",
    what: ["The other app's model reads the passages and writes the reply.", "Recall's prompt rules and citation check do not apply here."],
    why: ["Know the trade-off: the passages are sent to that app, and it controls the answer."],
    where: ["mcp-server/recall_mcp.py"],
    videos: [V.llm],
  },
];

export const TOPICS: Step[] = [
  {
    id: "agentic", title: "Agentic search", short: "The model plans the search",
    what: ["Turn on Agentic in the chat bar (Cloud AI mode).", "The model writes up to 3 search queries. Your own question is always searched too.", "It reads short extracts of the results and may search once more.", "Each step is shown above the answer."],
    why: ["One search can miss when a question has several parts or uses different words from the document.", "Rounds are capped at 2 so cost and time stay bounded. If planning fails, a normal search still runs."],
    where: ["backend/app/retrieval/agentic.py", "backend/app/services/chat_service.py"],
  },
  {
    id: "mcp", title: "MCP server", short: "Use Recall from other AI apps",
    what: ["A small Python program that Claude Desktop or another MCP app starts.", "Two read-only tools: search_sources and list_documents.", "It signs in with your account and calls POST /api/v1/search, which saves nothing and calls no model."],
    why: ["The Model Context Protocol is a shared way for AI apps to use outside tools.", "Read-only tools cannot change or delete your data."],
    where: ["mcp-server/recall_mcp.py", "mcp-server/README.md", "backend/app/api/v1/chat.py"],
  },
  {
    id: "auth", title: "Login and sessions", short: "Tokens and cookies",
    what: ["Passwords are stored as bcrypt hashes. Google sign-in also works.", "Access token: 15 minutes, held in browser memory.", "Refresh token: httpOnly cookie, replaced on each use. A password reset revokes all of them."],
    why: ["Scripts cannot read an httpOnly cookie.", "A short access token limits the damage if it leaks."],
    where: ["backend/app/api/v1/auth.py", "backend/app/services/auth_service.py", "frontend/src/lib/api.ts"],
    videos: [V.jwt],
  },
  {
    id: "email", title: "Email source", short: "IMAP, read only",
    what: ["You give the IMAP server and an app password.", "The password is encrypted (Fernet) before saving.", "Sync reads new mail in the inbox, at most 50 messages at a time, then indexes it like a file."],
    why: ["IMAP works with Gmail, Outlook and others without a separate integration for each.", "Read-only access cannot change your mailbox."],
    where: ["backend/app/ingestion/email_ingest.py", "backend/app/services/source_service.py"],
  },
  {
    id: "local", title: "Local model", short: "Ollama on your machine",
    what: ["The API returns the sources and the prompt.", "Your browser calls Ollama on your computer, then sends the answer back to be saved."],
    why: ["No API cost, and the prompt is not sent to a cloud model."],
    where: ["POST /api/v1/ask/retrieve and /ask/complete"],
    videos: [V.llm],
  },
  {
    id: "eval", title: "Evaluation", short: "Is search any good?",
    what: ["A fixed question set is run against retrieval.", "It reports Hit@k (was the right piece found), MRR (how high) and a faithfulness score."],
    why: ["Without numbers you cannot tell whether a change helped."],
    where: ["backend/app/services/eval_service.py", "backend/app/services/eval_metrics.py"],
  },
  {
    id: "deploy", title: "Deployment", short: "Where it runs",
    what: ["Frontend: Next.js on Vercel.", "Backend: FastAPI in a Docker image (GitHub Container Registry) on Azure App Service.", "Database: Postgres on Supabase. CI runs on every push."],
    why: ["Each part can be updated on its own.", "Limit: uploaded files sit on the server's own disk and may not survive a restart. Their text stays in Postgres."],
    where: [".github/workflows/", "backend/Dockerfile"],
    videos: [V.docker],
  },
];

export const TABLES: [string, string, string][] = [
  ["users", "email, password_hash, role", "Who owns everything else"],
  ["refresh_tokens", "token hash, expiry", "Sessions that can be revoked"],
  ["documents", "filename, content_hash, status, error", "One row per file or email"],
  ["chunks", "text, page, user_id, vector_id", "The searchable pieces. Source of truth"],
  ["sources", "config_encrypted, last_uid", "Connected mailboxes and where sync stopped"],
  ["conversations", "title, user_id", "Chat history list"],
  ["messages", "content, citations, usage, latency_ms, feedback", "Every question and answer"],
  ["eval_runs", "settings and scores", "Compare quality between changes"],
];

export const UPCOMING: [string, string][] = [
  ["Query rewriting and multi-query", "Better search from vague questions."],
  ["Cost, latency and token dashboard", "See what each answer costs."],
  ["Feedback loop", "Thumbs up and down grow the evaluation set."],
  ["Google Drive and Notion connectors", "More places to search."],
  ["Observability traces", "Follow one request through every step."],
  ["Citation highlight in a PDF viewer", "Jump to the exact line."],
];

export const BACKGROUND_VIDEOS: Video[] = [V.rag, V.ragHindi];
