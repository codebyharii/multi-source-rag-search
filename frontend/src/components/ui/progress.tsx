import { cn } from "@/lib/cn";

export function Progress({ value, tone = "primary", className }: { value: number; tone?: "primary" | "success" | "danger"; className?: string }) {
  const color = { primary: "bg-primary", success: "bg-success", danger: "bg-danger" }[tone];
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-surface-2", className)} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full transition-all duration-300", color)} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}
