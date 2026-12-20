import Link from "next/link";
import { ArrowRight, Check, ChevronDown, Cpu, FileText, Filter, GitMerge, KeyRound, Layers, Lock, Mail, Quote, ShieldCheck, Zap } from "lucide-react";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { ProductMockup } from "@/components/site/product-mockup";
import { BRAND } from "@/lib/brand";

const FEATURES = [
  { icon: Quote, title: "Cited answers", text: "Every claim links to a filename and page, or to the exact email. If your sources do not say it, the assistant says so instead of guessing." },
  { icon: GitMerge, title: "Hybrid search", text: "Keyword and semantic retrieval fused with reciprocal rank fusion, so exact IDs and loosely worded questions both land." },
  { icon: Layers, title: "Reranking", text: "A cross-encoder re-scores the top candidates and pushes the best passage to the front before the model writes a word." },
  { icon: Mail, title: "Files and email together", text: "Index PDF, DOCX, TXT, CSV and Excel files alongside an IMAP inbox, then ask a single question across all of it." },
  { icon: Filter, title: "Multi-document filters", text: "Narrow by source type, date range, or select multiple specific documents when you want answers only from those files." },
  { icon: Cpu, title: "Connect local models (Ollama)", text: "Switch between Cloud AI and your own local Ollama model right from the chat bar—run Llama, Gemma, or Qwen locally with zero API cost." },
  { icon: Zap, title: "Streaming & smart suggestions", text: "Tokens stream live with source cards, plus dynamic follow-up question suggestions grounded in your selected documents." },
];

const STEPS = [
  { n: "1", title: "Connect your sources", text: "Drag in PDF, Word, text or spreadsheet files, or link a mailbox with an app password. Only the folder you choose is read." },
  { n: "2", title: "We index in the background", text: "Documents are parsed, split into overlapping chunks, embedded and stored. You can keep working while it runs." },
  { n: "3", title: "Ask and verify", text: "Get a streamed answer with numbered citations. Click any citation to open the exact passage it came from." },
];

const SECURITY = [
  { icon: Lock, title: "Encrypted credentials", text: "Mailbox passwords are encrypted at rest and used read-only." },
  { icon: ShieldCheck, title: "Per-user isolation", text: "Every query is scoped to your account before any similarity search runs." },
  { icon: KeyRound, title: "Short-lived sessions", text: "15-minute access tokens with rotating, revocable refresh tokens." },
];

const FAQ = [
  { q: "Which file types and sources are supported?", a: "PDF, DOCX, plain text, CSV and XLSX files up to 25 MB each, plus any IMAP mailbox such as Gmail or Outlook. More connectors are on the roadmap." },
  { q: "Can the assistant make things up?", a: "It is instructed to answer only from retrieved passages and to say when the answer is not in your sources. Every claim carries a citation you can open and check." },
  { q: "Who can see my documents and email?", a: "Only you. Retrieval is filtered by your user ID before search runs, mailbox credentials are encrypted, and disconnecting a source deletes everything indexed from it." },
  { q: "Is my data used to train models?", a: "No. Your content is sent to the model provider only to answer your questions and is not used for training." },
  { q: "How do you measure answer quality?", a: "A built-in evaluation page runs a fixed question set and reports hit-rate, MRR and faithfulness, so changes to retrieval can be compared before they ship." },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main>
        {/* Hero */}
        <section className="relative border-b border-border">
          <div className="bg-dots pointer-events-none absolute inset-0" aria-hidden />
          <div className="relative mx-auto max-w-6xl px-5 pb-20 pt-16 text-center sm:pt-24">
            <Link href="/#features" className="group inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:text-foreground">
              <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">New</span>
              Connect with local models (Ollama) &amp; multi-doc search
              <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <h1 className="mx-auto mt-7 max-w-4xl text-[2.6rem] font-extrabold leading-[1.08] sm:text-6xl">
              Answers from your documents and email,<br className="hidden sm:block" /> <span className="text-primary">with the sources to prove it.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
              {BRAND.name} searches your PDFs, Word files and inbox together, then answers in plain language and links every fact to the exact page or message it came from.
            </p>
            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href="/register" className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-primary px-7 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-hover sm:w-auto">Start free<ArrowRight className="h-4 w-4" /></Link>
              <Link href="/login" className="inline-flex h-12 w-full items-center justify-center rounded-[10px] border border-border bg-surface px-7 text-sm font-semibold transition-colors hover:bg-surface-2 sm:w-auto">Sign in</Link>
            </div>
            <ul className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs text-muted">
              {["No credit card", "Connect local models (Ollama)", "Setup in under 2 minutes", "Delete your data anytime"].map((t) => <li key={t} className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-success" />{t}</li>)}
            </ul>

            <div className="mx-auto mt-14 max-w-5xl"><ProductMockup /></div>
          </div>
        </section>

        {/* Sources grid */}
        <section aria-label="Supported sources" className="border-b border-border bg-surface py-14">
          <div className="mx-auto max-w-4xl px-5">
            <p className="mb-8 text-center text-xs font-semibold uppercase tracking-wider text-muted">
              Works with
            </p>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[
                [FileText, "PDF"],
                [FileText, "Word (DOCX)"],
                [FileText, "Excel / CSV"],
                [Mail, "Gmail"],
                [Mail, "Outlook"],
                [Mail, "Any IMAP"],
              ].map(([Icon, label]) => {
                const I = Icon as typeof FileText;
                return (
                  <div
                    key={label as string}
                    className="flex flex-col items-center justify-center gap-4 rounded-[14px] border border-border bg-background/60 px-6 py-8 transition-colors hover:border-primary/40 hover:bg-surface"
                  >
                    <span className="flex h-14 w-14 items-center justify-center rounded-full border border-primary/20 bg-primary-soft/60 text-primary">
                      <I className="h-6 w-6" />
                    </span>
                    <span className="text-base font-semibold text-foreground">
                      {label as string}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-primary">Features</p>
            <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">A retrieval pipeline you can actually trust</h2>
            <p className="mt-3 text-muted">Not a chatbot wrapper. Each stage is measurable and replaceable.</p>
          </div>
          <div className="mt-12 grid gap-px overflow-hidden rounded-[14px] border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="bg-surface p-7 transition-colors hover:bg-surface-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-primary-soft text-primary-soft-fg"><Icon className="h-5 w-5" /></div>
                <h3 className="mt-5 text-base font-bold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="scroll-mt-20 border-y border-border bg-surface py-24">
          <div className="mx-auto max-w-6xl px-5">
            <p className="text-sm font-semibold text-primary">How it works</p>
            <h2 className="mt-2 max-w-2xl text-3xl font-extrabold sm:text-4xl">From a pile of files to a cited answer in three steps</h2>
            <ol className="mt-12 grid gap-6 md:grid-cols-3">
              {STEPS.map((s) => (
                <li key={s.n} className="relative rounded-[14px] border border-border bg-background p-7">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary font-[family-name:var(--font-manrope)] text-sm font-extrabold text-white">{s.n}</span>
                  <h3 className="mt-5 text-lg font-bold">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Security */}
        <section id="security" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24">
          <div className="grid items-start gap-12 lg:grid-cols-[1fr_1.2fr]">
            <div>
              <p className="text-sm font-semibold text-primary">Security and privacy</p>
              <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">Your data stays yours</h2>
              <p className="mt-3 text-muted">Private by default. We built access control into retrieval itself, not just the UI. Read how we handle data in our <Link href="/privacy" className="font-medium text-primary hover:underline">Privacy Policy</Link>.</p>
            </div>
            <div className="space-y-3">
              {SECURITY.map(({ icon: Icon, title, text }) => (
                <div key={title} className="flex gap-4 rounded-[12px] border border-border bg-surface p-5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-primary-soft text-primary-soft-fg"><Icon className="h-5 w-5" /></div>
                  <div><h3 className="text-base font-bold">{title}</h3><p className="mt-1 text-sm text-muted">{text}</p></div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 border-t border-border bg-surface py-24">
          <div className="mx-auto max-w-3xl px-5">
            <h2 className="text-center text-3xl font-extrabold sm:text-4xl">Frequently asked questions</h2>
            <div className="mt-10 divide-y divide-border rounded-[14px] border border-border bg-background">
              {FAQ.map((f) => (
                <details key={f.q} className="group px-6 py-5">
                  <summary className="flex cursor-pointer items-center justify-between gap-4 text-[15px] font-semibold">
                    {f.q}
                    <ChevronDown className="h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-muted">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto max-w-6xl px-5 py-24">
          <div className="relative overflow-hidden rounded-[18px] bg-[#0a0e1a] px-6 py-16 text-center text-white">
            <div className="bg-dots-light pointer-events-none absolute inset-0 opacity-60" aria-hidden />
            <div className="relative">
              <h2 className="text-3xl font-extrabold sm:text-4xl">Stop searching. Start asking.</h2>
              <p className="mx-auto mt-3 max-w-md text-slate-300">Create a free account and get your first cited answer in under two minutes.</p>
              <Link href="/register" className="mt-8 inline-flex h-12 items-center gap-2 rounded-[10px] bg-primary px-7 text-sm font-semibold text-white transition-colors hover:bg-primary-hover">Get started free<ArrowRight className="h-4 w-4" /></Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
