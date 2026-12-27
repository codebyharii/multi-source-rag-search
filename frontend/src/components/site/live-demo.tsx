"use client";

import { useEffect, useRef, useState } from "react";
import { Check, FileText, Mail, Search, Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";

const DEMOS = [
  {
    question: "What is our refund window?",
    answer: "Customers can request a full refund within 30 days of purchase.",
    source: { icon: FileText, label: "refund-policy.pdf · p.2" },
  },
  {
    question: "Which invoice is overdue?",
    answer: "Invoice INV-2041 is overdue. A reminder was sent by email last week.",
    source: { icon: Mail, label: "Email · Payment reminder" },
  },
  {
    question: "How is customer data encrypted?",
    answer: "Data is encrypted with AES-256 at rest and TLS 1.3 in transit.",
    source: { icon: FileText, label: "security.docx · p.4" },
  },
];

const STEPS = ["Searching keywords and meaning", "Picking the best passages", "Writing a cited answer"];

/** Self-playing illustration of one question going through the product. Sample data only. */
export function LiveDemo() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [index, setIndex] = useState(0);
  const [tick, setTick] = useState(0);
  const demo = DEMOS[index]!;

  const typed = demo.question.length;
  const answerStart = typed + STEPS.length * 14;
  const end = answerStart + Math.ceil(demo.answer.length / 2) + 60;

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setVisible(Boolean(e?.isIntersecting)));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => {
      if (tick >= end) {
        setIndex((i) => (i + 1) % DEMOS.length);
        setTick(0);
      } else setTick(tick + 1);
    }, 45);
    return () => clearTimeout(timer);
  }, [visible, tick, end]);

  const step = tick < typed ? -1 : Math.floor((tick - typed) / 14);
  const answer = tick < answerStart ? "" : demo.answer.slice(0, (tick - answerStart) * 2);
  const done = answer.length === demo.answer.length;
  const SourceIcon = demo.source.icon;

  return (
    <div ref={rootRef} className="mx-auto max-w-3xl rounded-[16px] border border-border bg-surface p-5 text-left shadow-sm sm:p-7">
      <div className="flex items-center gap-3 rounded-[12px] border border-border bg-background px-4 py-3">
        <Search className="h-4 w-4 shrink-0 text-primary" />
        <p className={cn("min-h-5 text-sm font-medium", tick < typed && "cursor-blink")}>{demo.question.slice(0, tick)}</p>
      </div>

      <ul className="mt-4 grid gap-2 sm:grid-cols-3">
        {STEPS.map((label, i) => (
          <li key={label} className={cn("flex items-center gap-2 rounded-[10px] border px-3 py-2 text-xs transition-colors duration-300", step > i ? "border-primary/30 bg-primary-soft text-primary-soft-fg" : step === i ? "border-primary text-foreground" : "border-border text-muted")}>
            {step > i ? <Check className="h-3.5 w-3.5 shrink-0" /> : <span className={cn("h-2 w-2 shrink-0 rounded-full", step === i ? "animate-pulse bg-primary" : "bg-border")} />}
            {label}
          </li>
        ))}
      </ul>

      <div className="mt-4 flex min-h-[96px] gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary"><Sparkles className="h-4 w-4" /></span>
        <div className="min-w-0">
          <p className={cn("text-sm leading-relaxed", answer && !done && "cursor-blink")}>{answer}</p>
          {done && (
            <span className="animate-fade-up mt-3 inline-flex items-center gap-2 rounded-[8px] border border-border px-3 py-1.5 text-xs font-medium">
              <SourceIcon className="h-3.5 w-3.5 text-primary" />
              {demo.source.label}
            </span>
          )}
        </div>
      </div>
      <p className="mt-2 text-[11px] text-muted">Illustration with sample data.</p>
    </div>
  );
}
