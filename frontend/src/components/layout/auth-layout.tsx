import Link from "next/link";
import { Quote, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "./theme-toggle";
import { BRAND } from "@/lib/brand";

export function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle: string; children: React.ReactNode; footer: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col px-6 py-6 sm:px-12">
        <div className="flex items-center justify-between">
          <Link href="/"><Logo /></Link>
          <ThemeToggle />
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <h1 className="text-3xl font-extrabold">{title}</h1>
          <p className="mt-2 text-sm text-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <p className="mt-6 text-center text-sm text-muted">{footer}</p>
        </div>
      </div>

      <div className="relative hidden overflow-hidden border-l border-border bg-[#0a0e1a] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-primary/30 blur-[110px]" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-blue-400/10 blur-[110px]" />
        <div className="relative">
          <Sparkles className="h-6 w-6 text-blue-400" />
          <h2 className="mt-5 max-w-md text-3xl font-extrabold leading-tight">{BRAND.tagline}</h2>
          <ul className="mt-8 space-y-4 text-sm text-slate-300">
            <li className="flex gap-3"><Zap className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />Hybrid search with reranking finds the exact passage.</li>
            <li className="flex gap-3"><Quote className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />Every answer cites filename and page. No guessing.</li>
            <li className="flex gap-3"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />Your data stays isolated to your account.</li>
          </ul>
        </div>
        <div className="relative rounded-[12px] border border-white/10 bg-white/[0.04] p-5 backdrop-blur">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Example</p>
          <p className="mt-2 text-sm text-slate-200">What is our refund window?</p>
          <p className="mt-3 text-sm leading-relaxed text-slate-100">
            Customers can request a full refund within <b>30 days</b> of purchase{" "}
            <span className="rounded bg-blue-500/25 px-1.5 py-0.5 font-mono text-[11px] text-blue-200">1</span>
          </p>
          <p className="mt-3 font-mono text-[11px] text-slate-400">refund-policy.pdf · p.2</p>
        </div>
      </div>
    </div>
  );
}
