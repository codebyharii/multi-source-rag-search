import Link from "next/link";
import { ArrowRight, type LucideIcon } from "lucide-react";
import { SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";
import { Reveal } from "./reveal";

export interface Block { icon: LucideIcon; title: string; text: string }

export function ContentPage({ eyebrow, title, intro, heading, blocks, numbered, qa, qaTitle, next }: {
  eyebrow: string;
  title: string;
  intro: string;
  heading: string;
  blocks: Block[];
  numbered?: boolean;
  qaTitle: string;
  qa: { q: string; a: string }[];
  next: { href: string; label: string };
}) {
  return (
    <div className="site-dark min-h-screen bg-background">
      <SiteHeader />
      <main>
        <section className="relative border-b border-border">
          <div className="bg-dots pointer-events-none absolute inset-0" aria-hidden />
          <div className="animate-reveal relative mx-auto max-w-3xl px-5 py-20 text-center">
            <p className="text-sm font-semibold text-primary">{eyebrow}</p>
            <h1 className="mt-3 text-4xl font-extrabold leading-tight sm:text-5xl">{title}</h1>
            <p className="mt-5 text-base leading-relaxed text-muted sm:text-lg">{intro}</p>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="text-2xl font-extrabold sm:text-3xl">{heading}</h2>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {blocks.map(({ icon: Icon, title: name, text }, i) => (
              <Reveal key={name} delay={(i % 3) * 100} className="h-full">
                <div className="group h-full rounded-[14px] border border-border bg-surface p-6 transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/10">
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-[10px] bg-primary-soft text-primary-soft-fg transition-transform duration-300 group-hover:scale-110"><Icon className="h-5 w-5" /></span>
                    {numbered && <span className="font-mono text-xs font-semibold text-muted">{String(i + 1).padStart(2, "0")}</span>}
                  </div>
                  <h3 className="mt-5 text-base font-bold">{name}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="border-t border-border bg-surface py-20">
          <div className="mx-auto max-w-3xl px-5">
            <h2 className="text-2xl font-extrabold sm:text-3xl">{qaTitle}</h2>
            <div className="mt-8 divide-y divide-border rounded-[14px] border border-border bg-background">
              {qa.map((f) => (
                <details key={f.q} className="group px-6 py-5">
                  <summary className="cursor-pointer text-[15px] font-semibold marker:content-none">{f.q}</summary>
                  <p className="animate-fade-up mt-3 text-sm leading-relaxed text-muted">{f.a}</p>
                </details>
              ))}
            </div>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link href="/register" className="inline-flex h-11 items-center gap-2 rounded-[8px] bg-primary px-6 text-sm font-medium text-white transition-colors hover:bg-primary-hover">Create a free account <ArrowRight className="h-4 w-4" /></Link>
              <Link href={next.href} className="inline-flex h-11 items-center rounded-[8px] border border-border bg-surface px-6 text-sm font-medium transition-colors hover:bg-surface-2">{next.label}</Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
