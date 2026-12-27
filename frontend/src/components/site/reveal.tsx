"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Fades content up the first time it scrolls into view. Visible by default, so nothing is lost without JS. */
export function Reveal({ children, className, delay = 0, pop = false }: { children: ReactNode; className?: string; delay?: number; pop?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"idle" | "waiting" | "shown">("idle");

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    // Already on screen: leave it alone, so it does not blink out and back in.
    if (el.getBoundingClientRect().top < window.innerHeight * 0.9) return;
    setState("waiting");
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setState("shown");
        io.disconnect();
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={state === "shown" ? { animationDelay: `${delay}ms` } : undefined}
      className={cn(className, state === "waiting" && "opacity-0", state === "shown" && (pop ? "animate-pop" : "animate-reveal"))}
    >
      {children}
    </div>
  );
}
