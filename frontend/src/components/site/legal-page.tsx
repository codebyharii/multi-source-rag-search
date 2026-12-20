import Link from "next/link";
import { SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";
import { BRAND } from "@/lib/brand";

export interface LegalSection { id: string; title: string; body: React.ReactNode }

const OTHER = [
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
  { href: "/cookies", label: "Cookie Policy" },
];

export function LegalPage({ title, intro, sections, current }: { title: string; intro: string; sections: LegalSection[]; current: string }) {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-5 py-14 sm:py-20">
        <header className="max-w-3xl border-b border-border pb-8">
          <p className="text-sm font-semibold text-primary">Legal</p>
          <h1 className="mt-2 text-4xl font-extrabold sm:text-5xl">{title}</h1>
          <p className="mt-4 text-muted">{intro}</p>
          <p className="mt-4 text-xs text-muted">Last updated: {BRAND.lastUpdated}</p>
        </header>

        <div className="mt-10 grid gap-12 lg:grid-cols-[220px_1fr]">
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <nav aria-label="On this page">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">On this page</p>
              <ul className="mt-3 space-y-1 border-l border-border">
                {sections.map((s) => (
                  <li key={s.id}><a href={`#${s.id}`} className="-ml-px block border-l border-transparent py-1 pl-4 text-sm text-muted transition-colors hover:border-primary hover:text-foreground">{s.title}</a></li>
                ))}
              </ul>
            </nav>
            <nav aria-label="Other policies" className="mt-8">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">Policies</p>
              <ul className="mt-3 space-y-1.5">
                {OTHER.map((o) => (
                  <li key={o.href}><Link href={o.href} aria-current={o.href === current ? "page" : undefined} className={o.href === current ? "text-sm font-semibold text-primary" : "text-sm text-muted hover:text-foreground"}>{o.label}</Link></li>
                ))}
              </ul>
            </nav>
          </aside>

          <article className="max-w-3xl space-y-10 text-[15px] leading-relaxed [&_a]:text-primary [&_a:hover]:underline [&_h3]:mt-5 [&_h3]:text-base [&_h3]:font-bold [&_li]:mt-1.5 [&_p+p]:mt-3 [&_p]:text-muted [&_strong]:text-foreground [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5 [&_ul]:text-muted">
            {sections.map((s, i) => (
              <section key={s.id} id={s.id} className="scroll-mt-24">
                <h2 className="text-2xl font-bold text-foreground">{i + 1}. {s.title}</h2>
                <div className="mt-3">{s.body}</div>
              </section>
            ))}
          </article>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
