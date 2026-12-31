/** Half circle split into one part per question; filled parts are the questions still left. */
export function UsageGauge({ limit, remaining }: { limit: number | null; remaining: number | null }) {
  const parts = limit ?? 5;
  const left = remaining ?? parts;
  const point = (deg: number) => {
    const rad = (deg * Math.PI) / 180;
    return `${(50 - 42 * Math.cos(rad)).toFixed(2)} ${(50 - 42 * Math.sin(rad)).toFixed(2)}`;
  };
  const gap = parts > 1 ? 5 : 0;
  const size = (180 - gap * (parts - 1)) / parts;
  const text = limit === null ? "Unlimited" : left === 0 ? "Come back later" : `${left} of ${limit} left`;
  const full = limit === null ? "No question limit on this account" : `${left} of ${limit} questions left`;
  const fill = left === 1 && limit !== null ? "stroke-danger" : "stroke-primary";

  return (
    <div className="flex w-[76px] shrink-0 flex-col items-center gap-0.5 sm:w-[88px]" role="status" aria-label={full} title={full}>
      <svg viewBox="0 0 100 56" className="h-10 w-[72px]" aria-hidden>
        {Array.from({ length: parts }, (_, i) => {
          const start = i * (size + gap);
          return (
            <path key={i} d={`M ${point(start)} A 42 42 0 0 1 ${point(start + size)}`} fill="none" strokeWidth="11"
              className={`transition-all duration-500 ${i < left ? fill : "stroke-border"}`} />
          );
        })}
        <text x="50" y="52" textAnchor="middle" className="fill-foreground text-[20px] font-extrabold">{limit === null ? "∞" : left}</text>
      </svg>
      <span aria-hidden className={`text-center text-[11px] font-medium leading-tight ${left === 0 ? "text-danger" : "text-muted"}`}>{text}</span>
    </div>
  );
}
