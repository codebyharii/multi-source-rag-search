export interface LocalModelConfig {
  enabled: boolean;
  baseUrl: string;
  model: string;
}

const STORAGE_KEY = "recall-local-llm-v1";
export const DEFAULT_LOCAL_MODEL: LocalModelConfig = {
  enabled: false,
  baseUrl: "http://localhost:11434",
  model: "",
};

/** Ollama `:cloud` models run on Ollama's servers, so they must never be offered as "Local". */
export function isCloudModel(name: string): boolean {
  return /[:-]cloud$/i.test(name.trim());
}

export function loadLocalModelConfig(): LocalModelConfig {
  if (typeof window === "undefined") return DEFAULT_LOCAL_MODEL;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_LOCAL_MODEL;
    const parsed = JSON.parse(raw) as Partial<LocalModelConfig>;
    const cloud = isCloudModel(parsed.model ?? "");
    return {
      enabled: Boolean(parsed.enabled) && !cloud,
      baseUrl: parsed.baseUrl?.trim() || DEFAULT_LOCAL_MODEL.baseUrl,
      model: cloud ? "" : parsed.model?.trim() || "",
    };
  } catch {
    return DEFAULT_LOCAL_MODEL;
  }
}

export function saveLocalModelConfig(cfg: LocalModelConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage quota errors.
  }
}

export async function fetchOllamaModels(baseUrl: string): Promise<string[]> {
  const clean = baseUrl.trim().replace(/\/+$/, "");
  const res = await fetch(`${clean}/api/tags`, { method: "GET" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as { models?: Array<{ name?: string }> };
  return (data.models ?? []).map((m) => m.name ?? "").filter((n) => n && !isCloudModel(n));
}

export async function streamOllamaChat(
  baseUrl: string,
  model: string,
  messages: Array<{ role: string; content: string }>,
  signal: AbortSignal,
  onToken: (text: string) => void,
): Promise<void> {
  if (isCloudModel(model)) throw new Error("That model runs on Ollama's cloud, not on your computer. Choose a downloaded model.");
  const clean = baseUrl.trim().replace(/\/+$/, "");
  const res = await fetch(`${clean}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    // Ollama defaults to a 4096-token window, too small for retrieved document text.
    body: JSON.stringify({ model, messages, stream: true, options: { num_ctx: 16384 }, think: false }),
    signal,
  });
  if (!res.ok || !res.body) {
    const detail = ((await res.json().catch(() => null)) as { error?: string } | null)?.error;
    throw new Error(`Ollama error (${res.status}): ${detail ?? "check that Ollama is running and allows this site (OLLAMA_ORIGINS)."}`);
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const chunk = JSON.parse(trimmed) as { message?: { content?: string } };
      const token = chunk.message?.content;
      if (token) onToken(token);
    }
  }
}
