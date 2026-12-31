"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { StepBody } from "@/components/site/step-body";
import { ASK_FLOW, MCP_FLOW, UPLOAD_FLOW } from "@/lib/docs-content";
import { cn } from "@/lib/cn";

const FLOWS = [
  { key: "ask", label: "Question → answer", steps: ASK_FLOW },
  { key: "upload", label: "Upload → searchable", steps: UPLOAD_FLOW },
  { key: "mcp", label: "MCP → other AI app", steps: MCP_FLOW },
];

export function DocsFlow() {
  const [flow, setFlow] = useState(0);
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [open, setOpen] = useState<number | null>(null);
  const steps = FLOWS[flow]!.steps;
  const step = open === null ? null : steps[open]!;

  useEffect(() => {
    if (!playing || open !== null) return;
    const timer = setTimeout(() => setActive((a) => (a + 1) % steps.length), 1600);
    return () => clearTimeout(timer);
  }, [playing, open, active, steps.length]);

  // Stable identity: the modal re-runs its focus logic whenever onClose changes.
  const [close] = useState(() => () => setOpen(null));
  const show = (i: number) => { setActive(i); setOpen(i); };

  return (
    <div data-noprint>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-[10px] border border-border bg-surface p-1">
          {FLOWS.map((f, i) => (
            <button key={f.key} type="button" aria-pressed={flow === i} onClick={() => { setFlow(i); setActive(0); }} className={cn("cursor-pointer rounded-[7px] px-3 py-1.5 text-sm font-medium transition-colors", flow === i ? "bg-primary text-white" : "text-muted hover:text-foreground")}>{f.label}</button>
          ))}
        </div>
        <Button variant="secondary" size="sm" onClick={() => setPlaying((p) => !p)}>
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {playing ? "Pause" : "Play"}
        </Button>
      </div>
      <p className="mt-3 text-xs text-muted">Click any box for what it does, why it is there, where the code is, and a video.</p>

      <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {steps.map((s, i) => (
          <li key={`${flow}-${s.id}`} className="animate-reveal" style={{ animationDelay: `${i * 60}ms` }}>
            <button type="button" onClick={() => show(i)} aria-haspopup="dialog" className={cn("h-full w-full cursor-pointer rounded-[12px] border bg-surface p-4 text-left transition-all duration-300 hover:-translate-y-1 hover:border-primary", active === i ? "-translate-y-1 border-primary shadow-lg shadow-primary/20 ring-2 ring-primary/25" : "border-border")}>
              <span className={cn("flex h-6 w-6 items-center justify-center rounded-full font-mono text-[11px] font-bold transition-colors", active === i ? "bg-primary text-white" : "bg-primary-soft text-primary-soft-fg")}>{i + 1}</span>
              <span className="mt-3 block text-sm font-bold">{s.title}</span>
              <span className="mt-1 block text-xs text-muted">{s.short}</span>
              <span aria-hidden className={cn("mt-3 block h-0.5 origin-left rounded-full bg-primary transition-transform duration-[1500ms] ease-linear", active === i && playing ? "scale-x-100" : "scale-x-0 duration-0")} />
            </button>
          </li>
        ))}
      </ol>

      <Modal open={step !== null} onClose={close} title={step ? `${open! + 1}. ${step.title}` : ""} description={step?.short} className="max-w-xl">
        {step && (
          <>
            <div key={step.id} className="animate-fade-up max-h-[55vh] overflow-y-auto pr-1">
              <StepBody step={step} />
            </div>
            <div className="mt-5 flex justify-between">
              <Button variant="secondary" size="sm" disabled={open === 0} onClick={() => show(open! - 1)}><ArrowLeft className="h-3.5 w-3.5" /> Previous</Button>
              <Button size="sm" disabled={open === steps.length - 1} onClick={() => show(open! + 1)}>Next <ArrowRight className="h-3.5 w-3.5" /></Button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
