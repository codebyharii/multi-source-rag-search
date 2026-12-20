"use client";

import { useState } from "react";
import { BarChart3, Check, ChevronDown, Play, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/card";
import { useData } from "@/lib/data-store";
import { cn, timeAgo } from "@/lib/cn";
import type { EvalRun } from "@/lib/types";

const pct = (n: number) => `${Math.round(n * 100)}%`;

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={cn("relative h-5 w-9 rounded-full transition-colors", checked ? "bg-primary" : "bg-border")}>
        <span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all", checked ? "left-[18px]" : "left-0.5")} />
      </button>
      {label}
    </label>
  );
}

export default function EvalPage() {
  const { documents, evalRuns, evalRunning, runEval, seedSampleEvalDocs } = useData();
  const readyDocs = documents.filter((d) => d.status === "ready");
  const hasSampleDocs = readyDocs.some((d) => d.filename === "handbook.pdf");
  const [config, setConfig] = useState<EvalRun["config"]>({ hybrid: true, rerank: true, topK: 5 });
  const [selectedDocId, setSelectedDocId] = useState<string>("");
  const [questionsText, setQuestionsText] = useState<string>("");
  const [seeding, setSeeding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const latest = evalRuns[0];
  const ablation = [...evalRuns].filter((r) => ["Vector only", "Hybrid (BM25 + vector)", "Hybrid + rerank"].includes(r.label)).sort((a, b) => a.hitRate - b.hitRate);

  const handleSeedSamples = async () => {
    setSeeding(true);
    try {
      await seedSampleEvalDocs();
    } finally {
      setSeeding(false);
    }
  };

  const handleRun = () => {
    const questions = questionsText
      .split("\n")
      .map((q) => q.trim())
      .filter(Boolean);
    runEval(config, {
      documentId: selectedDocId || undefined,
      questions: questions.length ? questions : undefined,
    });
  };

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6 lg:p-8">
      <PageHeader title="Evaluation" description="Select one of your uploaded documents and test questions to measure Hit@k, MRR, and faithfulness." />

      {latest && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[["Hit-rate @5", pct(latest.hitRate)], ["MRR", latest.mrr.toFixed(2)], ["Faithfulness", pct(latest.faithfulness)], ["Avg latency", latest.avgLatencyMs ? `${(latest.avgLatencyMs / 1000).toFixed(1)}s` : "—"]].map(([l, v]) => (
            <Card key={l} className="p-4"><p className="text-xs text-muted">{l}</p><p className="mt-1 font-[family-name:var(--font-manrope)] text-3xl font-extrabold text-primary">{v}</p><p className="mt-1 truncate text-[11px] text-muted">{latest.label}</p></Card>
          ))}
        </div>
      )}

      <div className="mt-6 grid gap-4 lg:grid-cols-[3fr_2fr]">
        <Card className="p-5">
          <h2 className="text-base font-bold">Ablation: what each step adds</h2>
          <p className="mt-0.5 text-xs text-muted">Hit-rate @5 across retrieval configurations</p>
          <div className="mt-5 space-y-4">
            {ablation.map((r, i) => (
              <div key={r.id}>
                <div className="mb-1.5 flex justify-between text-sm"><span className="font-medium">{r.label}</span><span className="font-mono text-muted">{pct(r.hitRate)}</span></div>
                <div className="h-7 overflow-hidden rounded-[6px] bg-surface-2"><div className="h-full rounded-[6px] bg-primary transition-all duration-700" style={{ width: `${r.hitRate * 100}%`, opacity: 0.45 + i * 0.275 }} /></div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-base font-bold">Run evaluation</h2>
          <div className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="eval-doc" className="mb-1.5 block text-sm font-medium">Target document</label>
              <select
                id="eval-doc"
                value={selectedDocId}
                onChange={(e) => setSelectedDocId(e.target.value)}
                className="h-9 w-full cursor-pointer rounded-[8px] border border-border bg-surface px-3 text-sm focus:border-primary focus:outline-none"
              >
                <option value="">Default 20-question benchmark</option>
                {readyDocs.map((d) => (
                  <option key={d.serverId ?? d.id} value={d.serverId ?? d.id}>
                    {d.filename}
                  </option>
                ))}
              </select>
            </div>

            {!selectedDocId && !hasSampleDocs && (
              <div className="rounded-[8px] border border-border bg-surface-2 p-3 text-xs text-muted">
                <p>
                  The 20-question benchmark uses 6 sample docs (<span className="font-mono text-fg">handbook.pdf</span>,{" "}
                  <span className="font-mono text-fg">refund-policy.pdf</span>, etc.) that aren&apos;t in your library yet.
                  Pick your own PDF above or load the sample docs in 1 click:
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="mt-2.5 w-full"
                  onClick={handleSeedSamples}
                  loading={seeding}
                >
                  {seeding ? "Loading sample docs…" : "Load sample benchmark docs"}
                </Button>
              </div>
            )}

            {selectedDocId && (
              <div>
                <label htmlFor="eval-questions" className="mb-1.5 block text-sm font-medium">
                  Test questions <span className="font-normal text-muted">(one per line)</span>
                </label>
                <textarea
                  id="eval-questions"
                  rows={3}
                  value={questionsText}
                  onChange={(e) => setQuestionsText(e.target.value)}
                  placeholder={"What is my net salary?\nWhat are the key technical skills?"}
                  className="w-full rounded-[8px] border border-border bg-surface p-2.5 text-sm focus:border-primary focus:outline-none"
                />
              </div>
            )}

            <Toggle checked={config.hybrid} onChange={(v) => setConfig({ ...config, hybrid: v })} label="Hybrid search (BM25 + vector)" />
            <Toggle checked={config.rerank} onChange={(v) => setConfig({ ...config, rerank: v })} label="Cross-encoder rerank" />
            <div>
              <label htmlFor="topk" className="mb-1.5 block text-sm">Top-k</label>
              <select id="topk" value={config.topK} onChange={(e) => setConfig({ ...config, topK: Number(e.target.value) })} className="h-9 w-full cursor-pointer rounded-[8px] border border-border bg-surface px-3 text-sm focus:border-primary focus:outline-none">
                {[3, 5, 10].map((k) => <option key={k} value={k}>{k}</option>)}
              </select>
            </div>
          </div>
          <Button
            className="mt-5 w-full"
            onClick={handleRun}
            disabled={Boolean(selectedDocId && !questionsText.trim())}
            loading={evalRunning}
          >
            {!evalRunning && <Play className="h-4 w-4" />}
            {evalRunning ? "Running evaluation…" : "Run evaluation"}
          </Button>
        </Card>
      </div>

      <Card className="mt-6 overflow-hidden">
        <div className="border-b border-border px-5 py-3.5"><h2 className="text-base font-bold">Run history</h2></div>
        <ul className="divide-y divide-border">
          {evalRuns.map((r) => {
            const open = openId === r.id;
            return (
              <li key={r.id}>
                <button onClick={() => setOpenId(open ? null : r.id)} aria-expanded={open} className="flex w-full cursor-pointer items-center gap-4 px-5 py-3.5 text-left transition-colors hover:bg-surface-2">
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{r.label}</p><p className="text-xs text-muted">{timeAgo(r.createdAt)}</p></div>
                  <span className="hidden font-mono text-xs text-muted sm:block">MRR {r.mrr.toFixed(2)}</span>
                  <span className="font-mono text-sm font-semibold">{pct(r.hitRate)}</span>
                  <ChevronDown className={cn("h-4 w-4 text-muted transition-transform", open && "rotate-180")} />
                </button>
                {open && (
                  <div className="animate-fade-up border-t border-border bg-background/50 px-5 py-3">
                    <table className="w-full text-sm">
                      <thead><tr className="text-left text-xs text-muted"><th className="py-1.5 font-medium">Question</th><th className="hidden py-1.5 font-medium sm:table-cell">Expected source</th><th className="py-1.5 text-right font-medium">Result</th></tr></thead>
                      <tbody className="divide-y divide-border">
                        {r.results.map((q) => (
                          <tr key={q.id}>
                            <td className="py-2 pr-3">{q.question}</td>
                            <td className="hidden py-2 pr-3 font-mono text-xs text-muted sm:table-cell">{q.expected}</td>
                            <td className="py-2 text-right">{q.hit ? <span className="inline-flex items-center gap-1 text-xs text-success"><Check className="h-3.5 w-3.5" />rank {q.rank}</span> : <span className="inline-flex items-center gap-1 text-xs text-danger"><X className="h-3.5 w-3.5" />miss</span>}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Card>
      <p className="mt-4 flex items-center gap-2 text-xs text-muted"><BarChart3 className="h-3.5 w-3.5" />Select any uploaded document above to benchmark real Hit@k, MRR, and faithfulness.</p>
    </div>
  );
}
