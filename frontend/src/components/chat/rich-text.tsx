import { Fragment } from "react";
import type { Citation } from "@/lib/types";

type Block =
  | { kind: "p" | "h" | "table"; lines: string[] }
  | { kind: "ul" | "ol"; lines: string[]; start: number };

/** Split an answer into headings, lists and paragraphs, one line at a time. */
function toBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let open = false; // false after a blank line, so the next text starts a new block
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const last = blocks[blocks.length - 1];
    if (!line) {
      open = false;
      continue;
    }
    if (line.startsWith("|")) {
      if (last?.kind === "table" && open) last.lines.push(line);
      else blocks.push({ kind: "table", lines: [line] });
      open = true;
      continue;
    }
    if (/^([-*_])\1{2,}$/.test(line)) {
      open = false; // a horizontal rule only separates blocks
      continue;
    }
    const bullet = /^[-*•]\s+(.*)$/.exec(line);
    const numbered = /^(\d{1,9})[.)]\s+(.*)$/.exec(line);
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    if (bullet || numbered) {
      const kind = bullet ? "ul" : "ol";
      const item = bullet ? bullet[1]! : numbered![2]!;
      // a blank line between two items does not end the list
      if (last?.kind === kind) last.lines.push(item);
      else blocks.push({ kind, lines: [item], start: numbered ? Number(numbered[1]) : 1 });
      open = true;
    } else if (heading) {
      blocks.push({ kind: "h", lines: [heading[1]!] });
      open = false;
    } else if (open && (last?.kind === "ul" || last?.kind === "ol") && /^\s/.test(raw)) {
      last.lines[last.lines.length - 1] += ` ${line}`; // indented continuation of an item
    } else if (open && last?.kind === "p") {
      last.lines.push(line);
    } else {
      blocks.push({ kind: "p", lines: [line] });
      open = true;
    }
  }
  return blocks;
}

const cells = (row: string) => row.replace(/^\||\|$/g, "").split("|").map((c) => c.replace(/<br\s*\/?>/gi, " ").trim());

/** Tiny renderer: headings, lists, tables, line breaks, **bold**, `code` and [n] citation chips. Avoids a markdown dependency. */
export function RichText({ text, citations, onCite }: { text: string; citations?: Citation[]; onCite?: (c: Citation) => void }) {
  const inline = (value: string) =>
    value.split(/(\*\*[^*]+\*\*|`[^`]+`|\[\d+\])/g).map((p, i) => {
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
    });

  return (
    <div className="rich-text space-y-3">
      {toBlocks(text).map((b, i) => {
        if (b.kind === "h") return <h4 key={i} className="font-bold">{inline(b.lines[0]!)}</h4>;
        if (b.kind === "table") {
          const [head, ...rows] = b.lines.filter((l) => !/^\|[\s:|-]+\|?$/.test(l)).map(cells);
          if (!head) return null;
          return (
            <div key={i} className="overflow-x-auto rounded-[10px] border border-border">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="bg-surface-2">
                  <tr>{head.map((c, j) => <th key={j} className="px-3 py-2 font-semibold">{inline(c)}</th>)}</tr>
                </thead>
                <tbody>
                  {rows.map((row, k) => (
                    <tr key={k} className="border-t border-border">{row.map((c, j) => <td key={j} className="px-3 py-2 align-top">{inline(c)}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        if (b.kind === "p") {
          return (
            <p key={i}>
              {b.lines.map((l, j) => (
                <Fragment key={j}>
                  {j > 0 && <br />}
                  {inline(l)}
                </Fragment>
              ))}
            </p>
          );
        }
        const items = b.lines.map((l, j) => <li key={j}>{inline(l)}</li>);
        return b.kind === "ol" ? (
          <ol key={i} start={b.start} className="list-decimal space-y-1 pl-5">{items}</ol>
        ) : (
          <ul key={i} className="list-disc space-y-1 pl-5">{items}</ul>
        );
      })}
    </div>
  );
}
