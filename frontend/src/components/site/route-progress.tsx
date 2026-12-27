"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

/** Thin bar at the top of the window, so a click on a link is acknowledged at once. */
export function RouteProgress() {
  const pathname = usePathname();
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href, window.location.href);
      // Same page (including #anchors) does not load anything.
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      setState("loading");
    };
    // Capture phase: runs before the router handles the click.
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => setState((s) => (s === "loading" ? "done" : s)), [pathname]);

  useEffect(() => {
    if (state === "idle") return;
    // "loading" has a ceiling too, in case a navigation is cancelled.
    const timer = setTimeout(() => setState("idle"), state === "done" ? 350 : 8000);
    return () => clearTimeout(timer);
  }, [state]);

  if (state === "idle") return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px]" role="progressbar" aria-label="Loading page">
      <div className={state === "done" ? "route-bar route-bar-done" : "route-bar"} />
    </div>
  );
}
