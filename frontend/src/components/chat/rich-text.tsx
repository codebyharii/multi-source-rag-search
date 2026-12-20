import { Fragment } from "react";
import type { Citation } from "@/lib/types";

/** Tiny renderer: **bold**, `code` and [n] citation chips. Avoids a markdown dependency for the demo. */
export function RichText({ text, citations, onCite }: { text: string; citations?: Citation[]; onCite?: (c: Citation) => void }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[\d+\])/g);
  return (
    <>
      {parts.map((p, i) => {
        if (!p) return null;
        if (p.startsWith("**") && p.endsWith("**")) return <strong key={i} className="font-semibold">{p.slice(2, -2)}</strong>;
        if (p.startsWith("`") && p.endsWith("`")) return <code key={i} className="rounded bg-surface-2 px-1 py-0.5 font-mono text-[0.85em]">{p.slice(1, -1)}</code>;
        const m = /^\[(\d+)\]$/.exec(p);
        if (m) {
          const c = citations?.find((x) => x.n === Number(m[1]));
          if (!c) return <Fragment key={i}>{p}</Fragment>;
          return (
            <button
              key={i}
              onClick={() => onCite?.(c)}
              title={`${c.filename}${c.page ? ` · p.${c.page}` : ""}`}
              className="mx-0.5 inline-flex h-[18px] min-w-[18px] -translate-y-px cursor-pointer items-center justify-center rounded bg-primary-soft px-1 align-middle font-mono text-[11px] font-medium text-primary-soft-fg transition-colors hover:bg-primary hover:text-white"
            >
              {c.n}
            </button>
          );
        }
        return <Fragment key={i}>{p}</Fragment>;
      })}
    </>
  );
}
