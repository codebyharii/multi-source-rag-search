import { PlayCircle } from "lucide-react";
import type { Step, Video } from "@/lib/docs-content";

export function VideoLink({ video }: { video: Video }) {
  return (
    <a data-video href={`https://www.youtube.com/watch?v=${video.id}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-2 text-sm font-medium text-primary hover:underline">
      <PlayCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{video.title} <span className="font-normal text-muted">· {video.by}</span></span>
    </a>
  );
}

export function StepBody({ step }: { step: Step }) {
  return (
    <div className="space-y-4 text-sm">
      {([["What happens", step.what], ["Why", step.why]] as const).map(([label, points]) => (
        <div key={label}>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5">{points.map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
      ))}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">Where in the code</p>
        <ul className="mt-1.5 space-y-1">{step.where.map((w) => <li key={w}><code className="break-all rounded bg-surface-2 px-1.5 py-0.5 font-mono text-xs">{w}</code></li>)}</ul>
      </div>
      {step.videos && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Watch</p>
          <ul className="mt-1.5 space-y-1.5">{step.videos.map((v) => <li key={v.id}><VideoLink video={v} /></li>)}</ul>
        </div>
      )}
    </div>
  );
}
