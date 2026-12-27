import { FileText, Mail, Search, Sparkles } from "lucide-react";

/** Static replica of the chat UI used in the hero. Uses theme tokens so it works in light and dark. */
export function ProductMockup() {
  return (
    <div className="overflow-hidden rounded-[14px] border border-border bg-surface shadow-[0_24px_60px_-20px_rgba(2,6,23,0.35)]" aria-label="Product preview" role="img">
      <div className="flex items-center gap-3 border-b border-border bg-surface-2 px-4 py-2.5">
        <div className="flex gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" /><span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" /><span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" /></div>
        <div className="mx-auto flex h-6 w-full max-w-xs items-center justify-center gap-1.5 rounded-md bg-background text-[11px] text-muted"><Search className="h-3 w-3" />recall.app/chat</div>
        <div className="w-10" />
      </div>

      <div className="grid text-left md:grid-cols-[1.5fr_1fr]">
        <div className="p-5 sm:p-6">
          <div className="flex justify-end"><div className="rounded-[14px] rounded-br-sm bg-primary px-4 py-2 text-sm text-white">What did Priya say about invoice 4821, and what is our refund window?</div></div>
          <div className="mt-5 flex gap-3">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-soft-fg"><Sparkles className="h-3.5 w-3.5" /></div>
            <div className="text-[14px] leading-relaxed">
              Priya flagged invoice <b>#4821 ($3,200)</b> as overdue and wants a payment date by Friday <Chip n={1} />. Separately, customers can request a full refund within <b>30 days</b> of purchase <Chip n={2} />.
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                <Src n={1} icon={<Mail className="h-3 w-3 text-muted" />} label="Re: Invoice #4821 overdue" />
                <Src n={2} icon={<FileText className="h-3 w-3 text-muted" />} label="refund-policy.pdf · p.2" />
              </div>
            </div>
          </div>
          <div className="mt-6 flex items-center gap-2 rounded-[10px] border border-border bg-background px-3 py-2.5 text-sm text-muted">Ask about your documents and email…<span className="ml-auto flex h-6 w-6 items-center justify-center rounded-md bg-primary/80 text-white">↑</span></div>
        </div>

        <div className="hidden border-l border-border bg-background/60 p-5 md:block">
          <p className="text-xs font-bold uppercase tracking-wide text-muted">Source [1]</p>
          <div className="mt-3 flex items-center gap-2 text-sm font-semibold"><Mail className="h-4 w-4 text-primary" />Re: Invoice #4821 overdue</div>
          <dl className="mt-3 grid grid-cols-[48px_1fr] gap-y-1 rounded-[8px] bg-surface-2 p-2.5 text-[11px]"><dt className="text-muted">From</dt><dd className="font-mono">priya.sharma@acme.io</dd><dt className="text-muted">Date</dt><dd>16 Dec</dd></dl>
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-wide text-muted">Retrieved passage</p>
          <blockquote className="mt-1.5 rounded-r-[8px] border-l-[3px] border-primary bg-primary-soft/60 p-2.5 text-[12px] leading-relaxed">Hi, just a reminder that invoice #4821 for $3,200 was due on the 5th. Please confirm the payment date by Friday.</blockquote>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-surface-2"><div className="h-full w-[91%] rounded-full bg-primary" /></div>
          <p className="mt-1.5 font-mono text-[11px] text-muted">relevance score 0.91</p>
        </div>
      </div>
    </div>
  );
}

function Chip({ n }: { n: number }) {
  return <span className="mx-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded bg-primary-soft px-1 align-middle font-mono text-[11px] font-medium text-primary-soft-fg">{n}</span>;
}
function Src({ n, icon, label }: { n: number; icon: React.ReactNode; label: string }) {
  return <span className="inline-flex items-center gap-2 rounded-[8px] border border-border bg-background px-2.5 py-1.5"><Chip n={n} />{icon}<span className="font-medium">{label}</span></span>;
}
