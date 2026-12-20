"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

/** "On this page" nav with scroll-spy: highlights the section currently in view. */
export function LegalToc({ items }: { items: { id: string; title: string }[] }) {
  const [active, setActive] = useState(items[0]?.id);

  useEffect(() => {
    const onScroll = () => {
      // active = last section whose top has passed the sticky header area
      let current = items[0]?.id;
      for (const { id } of items) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 140) current = id;
      }
      // at the very bottom, force the last item
      if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 4) current = items[items.length - 1]?.id;
      setActive(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [items]);

  return (
    <ul className="mt-3 space-y-0.5 border-l border-border">
      {items.map((s) => {
        const on = s.id === active;
        return (
          <li key={s.id}>
            <a href={`#${s.id}`} aria-current={on ? "location" : undefined}
              className={cn("-ml-px block border-l-2 py-1.5 pl-4 text-sm transition-colors", on ? "border-primary font-medium text-primary" : "border-transparent text-muted hover:text-foreground")}>
              {s.title}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
