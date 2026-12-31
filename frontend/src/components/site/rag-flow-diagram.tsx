"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Cpu,
  Database,
  FileText,
  GitMerge,
  KeyRound,
  Layers,
  Lock,
  Mail,
  Plug,
  Quote,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/cn";

interface StageInfo {
  step: string;
  caption: string;
}

const STAGES: StageInfo[] = [
  {
    step: "01 / 06",
    caption: "Every query runs inside your per-user isolated Recall retrieval boundary.",
  },
  {
    step: "02 / 06",
    caption: "Upload PDFs, Word, or CSVs and connect Gmail/IMAP read-only—chunks are embedded and stored.",
  },
  {
    step: "03 / 06",
    caption: "Hybrid search fuses BM25 keywords with vector similarity, then keeps the best passages.",
  },
  {
    step: "04 / 06",
    caption: "Stream answers from Cloud AI (Groq → Gemini → OpenRouter) or directly from your local Ollama model.",
  },
  {
    step: "05 / 06",
    caption: "Answers ship with clickable page citations, and Hit@k, MRR, and faithfulness are measured on /eval.",
  },
  {
    step: "06 / 06",
    caption: "Live trace: You ask a question → Hybrid search finds the right page → Cited answer streams back.",
  },
];

type NodeVariant = "source" | "engine" | "ai" | "output";

interface FlowNode {
  id: string;
  title: string;
  badge?: string;
  detail: string;
  tags?: string[];
  variant: NodeVariant;
  icon: typeof FileText;
  revealStage: number; // 1..5 (0-indexed: 1 means stage 02/06)
  hotStages: number[]; // 0-indexed stages where this node is highlighted
  delayMs?: number;
}

const EXTERNAL_NODES: FlowNode[] = [
  {
    id: "src-files",
    title: "PDF / DOCX / CSV",
    detail: "Up to 25 MB per file, parsed page-by-page.",
    tags: ["PDF", "DOCX", "XLSX"],
    variant: "source",
    icon: FileText,
    revealStage: 1,
    hotStages: [1, 5],
    delayMs: 0,
  },
  {
    id: "src-email",
    title: "Gmail / IMAP",
    detail: "Read-only INBOX sync with encrypted app password.",
    tags: ["IMAP", "Sync"],
    variant: "source",
    icon: Mail,
    revealStage: 1,
    hotStages: [1],
    delayMs: 120,
  },
];

interface Swimlane {
  id: string;
  label: string;
  nodes: FlowNode[];
}

const SWIMLANES: Swimlane[] = [
  {
    id: "ingest",
    label: "INGESTION & STORE",
    nodes: [
      {
        id: "chunk-embed",
        title: "Chunk & Embed",
        badge: "1",
        detail: "2000-char overlapping chunks embedded with MiniLM.",
        tags: ["Overlap 250", "MiniLM-L6"],
        variant: "engine",
        icon: Layers,
        revealStage: 1,
        hotStages: [1],
        delayMs: 200,
      },
      {
        id: "pg-chroma",
        title: "Postgres + Chroma",
        detail: "Metadata & chunks in Postgres; vectors in ChromaDB.",
        tags: ["user_id scoped"],
        variant: "source",
        icon: Database,
        revealStage: 1,
        hotStages: [1, 5],
        delayMs: 320,
      },
    ],
  },
  {
    id: "retrieve",
    label: "HYBRID RETRIEVAL",
    nodes: [
      {
        id: "bm25-vec",
        title: "BM25 + Vector",
        badge: "2",
        detail: "Exact keyword matches + semantic similarity fused via RRF.",
        tags: ["BM25", "RRF"],
        variant: "engine",
        icon: GitMerge,
        revealStage: 2,
        hotStages: [2, 5],
        delayMs: 0,
      },
      {
        id: "reranker",
        title: "Top Passages",
        badge: "3",
        detail: "Best 5 passages, plus the opening of each matched document.",
        tags: ["Top-k = 5"],
        variant: "engine",
        icon: Sparkles,
        revealStage: 2,
        hotStages: [2, 5],
        delayMs: 140,
      },
    ],
  },
  {
    id: "generate",
    label: "GENERATION",
    nodes: [
      {
        id: "cloud-llm",
        title: "Cloud AI (Auto)",
        badge: "4",
        detail: "Automatic fallback chain: Groq → Gemini → OpenRouter.",
        tags: ["SSE Stream"],
        variant: "ai",
        icon: Sparkles,
        revealStage: 3,
        hotStages: [3, 5],
        delayMs: 0,
      },
      {
        id: "local-llm",
        title: "Local (Ollama)",
        detail: "Browser streams directly from localhost:11434—zero API cost.",
        tags: ["Llama", "Gemma"],
        variant: "ai",
        icon: Cpu,
        revealStage: 3,
        hotStages: [3],
        delayMs: 140,
      },
    ],
  },
  {
    id: "output",
    label: "VERIFIED OUTPUT",
    nodes: [
      {
        id: "cited-answer",
        title: "Cited Answer",
        badge: "5",
        detail: "Inline [1] [2] badges linked to exact pages and snippets.",
        tags: ["Grounded"],
        variant: "output",
        icon: Quote,
        revealStage: 4,
        hotStages: [4, 5],
        delayMs: 0,
      },
      {
        id: "eval-metrics",
        title: "Eval Metrics",
        detail: "Measure Hit@k, MRR, and faithfulness on your own PDFs.",
        tags: ["Hit@5", "MRR"],
        variant: "source",
        icon: ShieldCheck,
        revealStage: 4,
        hotStages: [4],
        delayMs: 140,
      },
    ],
  },
];

const EDGES: Array<{ from: string; to: string; revealStage: number; hotStages: number[] }> = [
  { from: "src-files", to: "chunk-embed", revealStage: 1, hotStages: [1, 5] },
  { from: "src-email", to: "chunk-embed", revealStage: 1, hotStages: [1] },
  { from: "chunk-embed", to: "pg-chroma", revealStage: 1, hotStages: [1] },
  { from: "pg-chroma", to: "bm25-vec", revealStage: 2, hotStages: [2, 5] },
  { from: "bm25-vec", to: "reranker", revealStage: 2, hotStages: [2, 5] },
  { from: "reranker", to: "cloud-llm", revealStage: 3, hotStages: [3, 5] },
  { from: "reranker", to: "local-llm", revealStage: 3, hotStages: [3] },
  { from: "cloud-llm", to: "cited-answer", revealStage: 4, hotStages: [4, 5] },
  { from: "local-llm", to: "cited-answer", revealStage: 4, hotStages: [4] },
  { from: "cited-answer", to: "eval-metrics", revealStage: 4, hotStages: [4] },
];

// With an AI app connected over MCP, search stays the same but that app's model writes the answer.
const MCP_CAPTIONS: Record<number, string> = {
  3: "MCP connected: your AI app calls search_sources, and the MCP server runs the same hybrid search.",
  4: "The passages go back to your AI app. Its model writes the answer, so no Recall model is used.",
  5: "Live trace: You ask in your AI app → Recall searches → that app answers from your passages.",
};

const node = (n: Omit<FlowNode, "revealStage" | "hotStages">, stage: number): FlowNode => ({ ...n, revealStage: stage, hotStages: [stage, 5] });

const MCP_LANES: Record<string, Swimlane> = {
  // POST /search returns the matching passages only, without the document openings the chat adds
  retrieve: {
    ...SWIMLANES[1],
    nodes: SWIMLANES[1].nodes.map((n) => (n.id === "reranker" ? { ...n, detail: "Best 5 passages, with file name and page." } : n)),
  },
  generate: {
    id: "generate",
    label: "MCP CONNECTION",
    nodes: [
      node({ id: "mcp-server", title: "MCP Server", badge: "4", detail: "Runs on your computer. Signs in and calls POST /search, read only.", tags: ["search_sources"], variant: "engine", icon: Plug }, 3),
      node({ id: "mcp-app", title: "Your AI App", detail: "Claude Desktop or another MCP client. Its own model writes.", tags: ["MCP client"], variant: "ai", icon: Cpu }, 3),
    ],
  },
  output: {
    id: "output",
    label: "OUTPUT",
    nodes: [
      node({ id: "app-answer", title: "Answer in that app", badge: "5", detail: "Built from your passages, with file names and pages available to it.", tags: ["Outside Recall"], variant: "output", icon: Quote }, 4),
    ],
  },
};

const MCP_EDGES = [
  ...EDGES.filter((e) => !["cloud-llm", "local-llm", "cited-answer"].includes(e.to) && e.from !== "cited-answer"),
  { from: "reranker", to: "mcp-server", revealStage: 3, hotStages: [3, 5] },
  { from: "mcp-server", to: "mcp-app", revealStage: 3, hotStages: [3, 5] },
  { from: "mcp-app", to: "app-answer", revealStage: 4, hotStages: [4, 5] },
];

const SECURITY_ITEMS = [
  { icon: ShieldCheck, label: "user_id isolated" },
  { icon: Lock, label: "Fernet IMAP keys" },
  { icon: KeyRound, label: "Rotating JWT" },
];

interface WirePath {
  key: string;
  d: string;
  visible: boolean;
  hot: boolean;
}

export function RagFlowDiagram() {
  const [stage, setStage] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [showDetails, setShowDetails] = useState(false);
  const [mcp, setMcp] = useState(false);
  const lanes = SWIMLANES.map((lane) => (mcp && MCP_LANES[lane.id]) || lane);
  const [wires, setWires] = useState<WirePath[]>([]);

  const [hovering, setHovering] = useState(false);

  const canvasRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    // Hold still under the pointer so the text can be read, selected and copied.
    if (!playing || hovering) return;
    const ms = stage === STAGES.length - 1 ? 3200 : 1850;
    const timer = setTimeout(() => {
      setStage((s) => (s + 1) % STAGES.length);
    }, ms);
    return () => clearTimeout(timer);
  }, [playing, hovering, stage]);

  const recomputeWires = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cRect = canvas.getBoundingClientRect();
    const next: WirePath[] = [];

    for (const edge of mcp ? MCP_EDGES : EDGES) {
      const fromEl = nodeRefs.current[edge.from];
      const toEl = nodeRefs.current[edge.to];
      if (!fromEl || !toEl) continue;

      const fRect = fromEl.getBoundingClientRect();
      const tRect = toEl.getBoundingClientRect();

      // Same column (vertical connection) vs cross-column (orthogonal horizontal step)
      const sameCol = Math.abs(fRect.left - tRect.left) < 40;
      let d = "";
      if (sameCol) {
        const x = fRect.left - cRect.left + fRect.width / 2;
        const y1 = fRect.bottom - cRect.top;
        const y2 = tRect.top - cRect.top;
        d = `M ${x} ${y1} L ${x} ${y2}`;
      } else {
        const x1 = fRect.right - cRect.left;
        const y1 = fRect.top - cRect.top + fRect.height / 2;
        const x2 = tRect.left - cRect.left;
        const y2 = tRect.top - cRect.top + tRect.height / 2;
        const midX = (x1 + x2) / 2;
        d = `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
      }

      next.push({
        key: `${edge.from}->${edge.to}`,
        d,
        visible: stage >= edge.revealStage,
        hot: edge.hotStages.includes(stage),
      });
    }
    setWires(next);
  }, [stage, mcp]);

  useLayoutEffect(() => {
    recomputeWires();
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => recomputeWires());
    ro.observe(canvas);
    window.addEventListener("resize", recomputeWires);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", recomputeWires);
    };
  }, [recomputeWires, showDetails]);

  const jumpTo = (idx: number) => {
    setPlaying(false);
    setStage(idx);
  };

  const replay = () => {
    setStage(0);
    setPlaying(true);
  };

  const renderNode = (node: FlowNode) => {
    const revealed = stage >= node.revealStage;
    const hot = node.hotStages.includes(stage);
    const Icon = node.icon;

    // Solid colour marks only the active step; every other card stays dark-on-white and readable.
    const solid = node.variant === "engine" || node.variant === "output";
    const active = revealed && hot;
    const baseClasses = !active
      ? "bg-surface text-foreground border-border"
      : solid
        ? "bg-primary text-white border-primary"
        : "bg-primary-soft text-primary-soft-fg border-primary";

    const badgeClasses = active && solid ? "bg-white/20 text-white" : "bg-primary/10 text-primary";

    return (
      <div
        key={node.id}
        ref={(el) => {
          nodeRefs.current[node.id] = el;
        }}
        style={{ transitionDelay: `${node.delayMs ?? 0}ms` }}
        className={cn(
          "relative rounded-[10px] border px-3 py-2.5 transition-all duration-500",
          baseClasses,
          !revealed && "translate-y-1 opacity-75",
          active && "-translate-y-0.5 shadow-lg shadow-primary/25 ring-2 ring-primary/25",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-xs font-semibold">{node.title}</span>
          <div className="flex shrink-0 items-center gap-1">
            {node.badge && (
              <span
                className={cn(
                  "flex h-4 w-4 items-center justify-center rounded-full font-mono text-[10px] font-bold",
                  badgeClasses,
                )}
              >
                {node.badge}
              </span>
            )}
            <Icon className="h-3.5 w-3.5 opacity-80" />
          </div>
        </div>

        {showDetails && (
          <div className="mt-2 border-t border-current/15 pt-2 text-[11px] leading-snug opacity-90">
            <p>{node.detail}</p>
            {node.tags && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {node.tags.map((t) => (
                  <span
                    key={t}
                    className="rounded bg-current/10 px-1.5 py-0.5 font-mono text-[9px] font-medium"
                  >
                    {t}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="mt-10">
      {/* Control Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-y border-border py-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="shrink-0 font-mono text-xs font-semibold text-muted">
            {STAGES[stage].step}
          </span>
          <p className="text-sm font-medium text-foreground">{(mcp && MCP_CAPTIONS[stage]) || STAGES[stage].caption}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Pipeline stages">
            {STAGES.map((s, idx) => {
              const isCurrent = idx === stage;
              const isPast = idx < stage;
              return (
                <button
                  key={s.step}
                  type="button"
                  onClick={() => jumpTo(idx)}
                  aria-label={`Jump to step ${idx + 1}`}
                  aria-selected={isCurrent}
                  className={cn(
                    "h-2 w-2 cursor-pointer rounded-full transition-all",
                    isCurrent
                      ? "w-4 bg-primary"
                      : isPast
                        ? "bg-foreground/60 hover:bg-foreground"
                        : "bg-border hover:bg-muted",
                  )}
                />
              );
            })}
          </div>

          <button
            type="button"
            aria-pressed={mcp}
            onClick={() => { setMcp((v) => !v); setStage(3); setPlaying(true); }}
            className={cn(
              "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[7px] border px-2.5 font-mono text-[11px] font-semibold uppercase tracking-wider transition-colors",
              mcp ? "border-primary bg-primary text-white" : "border-border bg-surface text-foreground hover:bg-surface-2",
            )}
          >
            <Plug className="h-3 w-3" />
            {mcp ? "MCP connected" : "Connect MCP"}
          </button>

          <button
            type="button"
            onClick={() => setShowDetails((v) => !v)}
            className={cn(
              "h-8 cursor-pointer rounded-[7px] border px-2.5 font-mono text-[11px] font-semibold uppercase tracking-wider transition-colors",
              showDetails
                ? "border-primary bg-primary-soft text-primary-soft-fg"
                : "border-border bg-surface text-foreground hover:bg-surface-2",
            )}
          >
            {showDetails ? "Hide details" : "Show details"}
          </button>

          <button
            type="button"
            onClick={replay}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[7px] border border-border bg-surface px-2.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-foreground transition-colors hover:bg-surface-2"
          >
            <RotateCcw className="h-3 w-3" />
            Replay
          </button>
        </div>
      </div>

      {/* Main Architecture Canvas */}
      <div
        ref={canvasRef}
        onPointerEnter={(e) => e.pointerType === "mouse" && setHovering(true)}
        onPointerLeave={() => setHovering(false)}
        className="relative mt-6 grid gap-4 lg:grid-cols-[170px_1fr]"
      >
        {/* Dynamic SVG Wire Overlay (Desktop) */}
        <svg
          className="pointer-events-none absolute inset-0 z-10 hidden h-full w-full lg:block"
          aria-hidden
        >
          <defs>
            <marker
              id="rag-arrow-hot"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="currentColor" className="text-primary" />
            </marker>
            <marker
              id="rag-arrow-dim"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="currentColor" className="text-primary/35" />
            </marker>
          </defs>
          {wires.map((w) =>
            w.visible ? (
              <path
                key={w.key}
                d={w.d}
                fill="none"
                strokeWidth={w.hot ? 1.8 : 1.3}
                strokeDasharray={w.hot ? "5 4" : undefined}
                markerEnd={w.hot ? "url(#rag-arrow-hot)" : "url(#rag-arrow-dim)"}
                className={cn(
                  "transition-all duration-500",
                  w.hot ? "stroke-primary" : "stroke-primary/30",
                )}
              >
                {w.hot && (
                  <animate
                    attributeName="stroke-dashoffset"
                    from="18"
                    to="0"
                    dur="0.9s"
                    repeatCount="indefinite"
                  />
                )}
              </path>
            ) : null,
          )}
          {/* A dot travels along each active wire */}
          {wires.map((w) =>
            w.visible && w.hot ? (
              <circle key={`dot-${w.key}`} r="3.5" className="fill-primary motion-reduce:hidden">
                <animateMotion path={w.d} dur="1.2s" repeatCount="indefinite" />
              </circle>
            ) : null,
          )}
        </svg>

        {/* Left External Column: YOUR SOURCES */}
        <div className="relative z-20 flex flex-col justify-center gap-3">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
            Your sources
          </p>
          <div className="space-y-2.5">{EXTERNAL_NODES.map(renderNode)}</div>
        </div>

        {/* Right Royal-Blue Bounded Pipeline Environment */}
        <div
          className="relative z-20 rounded-[14px] border-[1.5px] border-primary/80 bg-background p-4 sm:p-5"
          style={{
            backgroundImage: "radial-gradient(rgba(44, 100, 228, 0.14) 1px, transparent 1px)",
            backgroundSize: "14px 14px",
          }}
        >
          {/* Top Border Label with Pulsing Dot */}
          <div className="-mt-7 mb-4 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-background px-3 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
            <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />
            Recall pipeline · per-user isolated
          </div>

          {/* 4 Swimlanes */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {lanes.map((lane) => (
              <div
                key={lane.id}
                className="flex flex-col gap-2.5 rounded-[10px] border border-dashed border-border bg-background/80 p-3"
              >
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
                  {lane.label}
                </p>
                <div className="flex flex-1 flex-col justify-center gap-3">
                  {lane.nodes.map(renderNode)}
                </div>
              </div>
            ))}
          </div>

          {/* Bottom Security Guard Strip */}
          <div
            className={cn(
              "mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-dashed border-border bg-background/90 px-3.5 py-2.5 transition-all duration-500",
              stage >= 4 ? "opacity-100" : "opacity-60",
            )}
          >
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
              Security &amp; isolation
            </span>
            <div className="flex flex-wrap gap-2">
              {SECURITY_ITEMS.map(({ icon: SIcon, label }) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-1.5 rounded-[6px] border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-foreground"
                >
                  <SIcon className="h-3 w-3 text-primary" />
                  {label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-primary" /> Active trace
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px] bg-primary" /> Recall engine
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px] border border-primary/50 bg-primary-soft" /> Cloud / Local LLM
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px] border border-border bg-surface" /> Sources &amp; stores
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-primary/15 font-mono text-[9px] font-bold text-primary">
            1
          </span>
          Pipeline step (click Show details)
        </span>
      </div>
    </div>
  );
}
