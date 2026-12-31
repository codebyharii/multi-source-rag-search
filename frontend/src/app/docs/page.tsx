import type { Metadata } from "next";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { DocsFlow } from "@/components/site/docs-flow";
import { PrintButton } from "@/components/site/print-button";
import { DocsToc, type Phase } from "@/components/site/docs-toc";
import { Reveal } from "@/components/site/reveal";
import { StepBody, VideoLink } from "@/components/site/step-body";
import { ASK_FLOW, BACKGROUND_VIDEOS, REPO, TABLES, TOPICS, UPCOMING, UPLOAD_FLOW, type Step } from "@/lib/docs-content";

export const metadata: Metadata = { title: "Developer docs", description: "How the project works end to end: flows, database, AI pipeline and the reasons behind them." };

const PHASES: Phase[] = [
  { id: "phase-1", title: "Understand", sections: [{ id: "overview", title: "What it is" }, { id: "flow", title: "Interactive flow" }, { id: "example", title: "One question" }] },
  { id: "phase-2", title: "Upload", sections: [{ id: "upload", title: "Upload pipeline" }] },
  { id: "phase-3", title: "Answer", sections: [{ id: "ask", title: "Answer pipeline" }] },
  { id: "phase-4", title: "Behind the scenes", sections: [{ id: "system", title: "Other parts" }, { id: "database", title: "Database" }] },
  { id: "phase-5", title: "Run and next", sections: [{ id: "run", title: "Run it yourself" }, { id: "upcoming", title: "Upcoming" }] },
];

/** A titled block that ends with a dark rule, so it is obvious where one phase stops. */
function PhaseBlock({ n, children }: { n: number; children: React.ReactNode }) {
  const phase = PHASES[n - 1]!;
  return (
    <div id={phase.id} className="scroll-mt-20">
      <Reveal pop className="mb-8">
        <p className="inline-flex items-center gap-2 rounded-full bg-foreground px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-background">Phase {n} · {phase.title}</p>
      </Reveal>
      <div className="space-y-14">{children}</div>
      <div aria-hidden className="mt-14 flex items-center gap-3">
        <span className="h-[3px] flex-1 rounded-full bg-foreground/80" />
        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">End of phase {n}</span>
        <span className="h-[3px] flex-1 rounded-full bg-foreground/80" />
      </div>
    </div>
  );
}

const EXAMPLE = [
  "You upload paper.pdf. It is parsed, cut into pieces and indexed. Its status turns ready.",
  "You ask: who are the authors? Please give their email.",
  "The API checks your token and rate limit.",
  "Meaning search and keyword search each return their best pieces from your files.",
  "The two lists are combined. The first page of the paper is added, because the names are there.",
  "The pieces go to the model as numbered sources, with the rule to answer only from them.",
  "The answer streams back with [1] next to each claim.",
  "Click [1] to see the file, page and text it came from. The exchange is saved to your history.",
];

function H2({ id, children }: { id: string; children: React.ReactNode }) {
  return <h2 id={id} className="scroll-mt-24 text-2xl font-extrabold">{children}</h2>;
}

function Steps({ steps }: { steps: Step[] }) {
  return (
    <div className="mt-5 space-y-4">
      {steps.map((s, i) => (
        <Reveal key={s.id} pop>
        <article className="print-keep rounded-[12px] border border-border bg-surface p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/10">
          <h3 className="mb-4 text-base font-bold">{i + 1}. {s.title} <span className="font-normal text-muted">· {s.short}</span></h3>
          <StepBody step={s} />
        </article>
        </Reveal>
      ))}
    </div>
  );
}

export default function DocsPage() {
  return (
    <div className="site-dark min-h-screen bg-background">
      <div data-noprint className="contents"><SiteHeader /></div>
      <main className="mx-auto max-w-6xl px-5 py-12">
        <header className="border-b border-border pb-8">
          <p className="text-sm font-semibold text-primary">Developer docs</p>
          <h1 className="mt-2 text-4xl font-extrabold sm:text-5xl">How Recall works, end to end</h1>
          <p className="mt-4 max-w-2xl text-muted">For a developer who wants to understand the project: what happens, why it was built that way, and where to look in the code.</p>
          <div data-noprint className="mt-5 flex flex-wrap gap-3">
            <PrintButton />
            <a href={REPO} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center rounded-[8px] border border-border bg-surface px-4 text-sm font-medium hover:bg-surface-2">Source on GitHub</a>
          </div>
        </header>

        <div className="mt-10 grid gap-10 lg:grid-cols-[220px_minmax(0,1fr)] print:block">
          <nav data-noprint aria-label="On this page" className="hidden lg:block">
            <DocsToc phases={PHASES} />
          </nav>

          <div className="space-y-14">
            <PhaseBlock n={1}>
            <section>
              <H2 id="overview">What it is</H2>
              <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm">
                <li>Ask a question in plain language across your files and email.</li>
                <li>Every answer links to the file and page it came from.</li>
                <li>The method is RAG: first find the relevant text, then let a model write from it. The model is not trained on your files.</li>
                <li>Stack: Next.js, FastAPI, Postgres, ChromaDB, Groq / Gemini / OpenRouter or a local Ollama model.</li>
              </ul>
              <div className="mt-4 space-y-1.5">{BACKGROUND_VIDEOS.map((v) => <div key={v.id}><VideoLink video={v} /></div>)}</div>
              <p className="mt-3 text-xs text-muted">Videos are by other creators and explain the general ideas, not this codebase.</p>
            </section>

            <section data-noprint>
              <H2 id="flow">Interactive flow</H2>
              <div className="mt-5"><DocsFlow /></div>
            </section>

            <section>
              <H2 id="example">One question, start to end</H2>
              <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-sm">{EXAMPLE.map((e) => <li key={e}>{e}</li>)}</ol>
            </section>

            </PhaseBlock>

            <PhaseBlock n={2}>
            <section><H2 id="upload">Upload pipeline</H2><Steps steps={UPLOAD_FLOW} /></section>
            </PhaseBlock>

            <PhaseBlock n={3}>
            <section><H2 id="ask">Answer pipeline</H2><Steps steps={ASK_FLOW} /></section>
            </PhaseBlock>

            <PhaseBlock n={4}>
            <section><H2 id="system">Other parts</H2><Steps steps={TOPICS} /></section>

            <section>
              <H2 id="database">Database</H2>
              <p className="mt-2 text-sm text-muted">Postgres holds the data. ChromaDB holds only vectors, and can be rebuilt from Postgres.</p>
              <div className="mt-4 overflow-x-auto rounded-[12px] border border-border bg-surface">
                <table className="w-full text-left text-sm">
                  <thead><tr className="border-b border-border text-muted"><th className="p-3">Table</th><th className="p-3">Main columns</th><th className="p-3">Why</th></tr></thead>
                  <tbody>{TABLES.map(([name, cols, why]) => <tr key={name} className="border-b border-border last:border-0"><td className="p-3 font-mono text-xs font-semibold">{name}</td><td className="p-3 text-muted">{cols}</td><td className="p-3">{why}</td></tr>)}</tbody>
                </table>
              </div>
            </section>

            </PhaseBlock>

            <PhaseBlock n={5}>
            <section>
              <H2 id="run">Run it yourself</H2>
              <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm">
                <li>Clone the repository and copy <code className="font-mono text-xs">.env.example</code> to <code className="font-mono text-xs">.env</code>.</li>
                <li>Add at least one model key, or run Ollama.</li>
                <li>Start the services with Docker Compose. The README has the details.</li>
                <li>The API lists its endpoints at <code className="font-mono text-xs">/docs</code> on the backend.</li>
              </ul>
            </section>

            <section>
              <H2 id="upcoming">Upcoming features</H2>
              <p className="mt-2 text-sm text-muted">Planned ideas from the README. None of these is built yet, and there are no dates.</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {UPCOMING.map(([name, text]) => (
                  <div key={name} className="print-keep rounded-[12px] border border-dashed border-border bg-surface p-4">
                    <p className="text-sm font-bold">{name}</p>
                    <p className="mt-1 text-sm text-muted">{text}</p>
                  </div>
                ))}
              </div>
            </section>
            </PhaseBlock>
          </div>
        </div>
      </main>
      <div data-noprint className="contents"><SiteFooter /></div>
    </div>
  );
}
