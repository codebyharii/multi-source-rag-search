import Link from "next/link";
import { ArrowLeft, FileText, Mail, Quote, ShieldCheck, Zap } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "./theme-toggle";
import { BRAND } from "@/lib/brand";

export function AuthLayout({ title, subtitle, children, footer, legal = true }: { title: string; subtitle: string; children: React.ReactNode; footer?: React.ReactNode; legal?: boolean }) {
  return (
    <div className="site-dark grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      {/* Form side */}
      <div className="flex flex-col px-6 py-6 sm:px-12">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="Back to home"><Logo /></Link>
          <div className="flex items-center gap-1">
            <Link href="/" className="hidden items-center gap-1.5 rounded-[8px] px-3 py-2 text-sm text-muted transition-colors hover:bg-surface-2 hover:text-foreground sm:inline-flex"><ArrowLeft className="h-3.5 w-3.5" />Home</Link>
            <ThemeToggle />
          </div>
        </div>

        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-12">
          <h1 className="text-[2rem] font-extrabold leading-tight">{title}</h1>
          <p className="mt-2 text-sm text-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
          {footer && <p className="mt-7 text-center text-sm text-muted">{footer}</p>}
        </div>

        {legal && (
          <p className="mx-auto max-w-[400px] pb-2 text-center text-xs leading-relaxed text-muted">
            By continuing you agree to our <Link href="/terms" className="underline underline-offset-2 hover:text-foreground">Terms of Service</Link> and <Link href="/privacy" className="underline underline-offset-2 hover:text-foreground">Privacy Policy</Link>.
          </p>
        )}
      </div>

      {/* Brand side: flat, neutral, product-first (no gradients or glows) */}
      <aside className="hidden border-l border-border bg-surface-2 lg:block" aria-hidden>
        <div className="mx-auto flex h-full max-w-xl flex-col justify-between gap-10 px-10 py-12 xl:px-14">
          <span />

          <div>
            <h2 className="text-[2rem] font-extrabold leading-[1.15] xl:text-[2.3rem]">{BRAND.tagline}</h2>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted">One question across PDFs, Word files and your inbox. Every answer shows exactly where it came from.</p>

            <div className="mt-10 space-y-3">
              <div className="rounded-[12px] border border-border bg-surface p-5 shadow-sm">
                <div className="ml-auto w-fit max-w-[90%] rounded-[12px] rounded-br-sm bg-primary px-3.5 py-2 text-[13px] text-white">Which invoice is overdue, and what is our refund window?</div>
                <p className="mt-4 text-[13px] leading-relaxed text-muted">
                  Invoice <b className="text-foreground">#4821 ($3,200)</b> is overdue <Chip n={1} />. Customers can get a full refund within <b className="text-foreground">30 days</b> <Chip n={2} />.
                </p>
                <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2 py-1"><Mail className="h-3 w-3 text-muted" />Invoice #4821 overdue</span>
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2 py-1"><FileText className="h-3 w-3 text-muted" />refund-policy.pdf · p.2</span>
                </div>
              </div>

              <div className="ml-10 rounded-[12px] border border-border bg-surface p-4 shadow-sm">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold">Source [1] · priya.sharma@acme.io</span>
                  <span className="rounded-full bg-success/15 px-2 py-0.5 font-medium text-success">91% match</span>
                </div>
                <p className="mt-2 border-l-2 border-primary pl-3 text-[12px] leading-relaxed text-muted">&ldquo;…invoice #4821 for $3,200 was due on the 5th. Please confirm the payment date by Friday.&rdquo;</p>
              </div>
            </div>
          </div>

          <ul className="grid grid-cols-3 gap-6 border-t border-border pt-6 text-xs">
            <li><Zap className="h-4 w-4 text-primary" /><p className="mt-2 font-semibold">Hybrid search</p><p className="mt-0.5 text-muted">Keyword and semantic, combined.</p></li>
            <li><Quote className="h-4 w-4 text-primary" /><p className="mt-2 font-semibold">Always cited</p><p className="mt-0.5 text-muted">File, page or email source.</p></li>
            <li><ShieldCheck className="h-4 w-4 text-primary" /><p className="mt-2 font-semibold">Private</p><p className="mt-0.5 text-muted">Isolated to your account.</p></li>
          </ul>
        </div>
      </aside>
    </div>
  );
}

function Chip({ n }: { n: number }) {
  return <span className="mx-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded bg-primary-soft px-1 align-middle font-mono text-[11px] font-medium text-primary-soft-fg">{n}</span>;
}
