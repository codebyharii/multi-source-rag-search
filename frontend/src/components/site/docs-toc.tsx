"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

export interface Phase { id: string; title: string; sections: { id: string; title: string }[] }

/** Left menu that follows the reader: the current phase and section light up as the page scrolls. */
export function DocsToc({ phases }: { phases: Phase[] }) {
  const [active, setActive] = useState(phases[0]?.sections[0]?.id);

  useEffect(() => {
    const ids = phases.flatMap((p) => p.sections.map((s) => s.id));
    const onScroll = () => {
      let current = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 160) current = id;
      }
      if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 4) current = ids[ids.length - 1];
      setActive(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [phases]);

  return (
    <ol className="sticky top-24 space-y-2">
      {phases.map((p, i) => {
        const current = p.sections.some((s) => s.id === active);
        return (
          <li key={p.id} className={cn("rounded-[12px] border p-2.5 transition-all duration-300", current ? "scale-[1.03] border-primary/40 bg-surface shadow-md shadow-primary/10" : "border-transparent")}>
            <a href={`#${p.id}`} className="flex items-center gap-2 text-sm font-bold">
              <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] transition-colors", current ? "bg-primary text-white" : "bg-surface-2 text-muted")}>{i + 1}</span>
              {p.title}
            </a>
            <ul className="ml-3 mt-1.5 border-l border-border">
              {p.sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} aria-current={s.id === active ? "location" : undefined} className={cn("-ml-px block border-l-2 py-1 pl-4 text-[13px] transition-all", s.id === active ? "border-primary font-semibold text-primary" : "border-transparent text-muted hover:pl-5 hover:text-foreground")}>{s.title}</a>
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}
