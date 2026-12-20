import { useId } from "react";
import { cn } from "@/lib/cn";
import { BRAND } from "@/lib/brand";

/** Brand mark: search lens + retrieved text lines + AI sparkle. Keep in sync with src/app/icon.svg. */
export function LogoMark({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 64 64" fill="none" className={cn("h-8 w-8 shrink-0", className)} aria-hidden>
      <defs>
        <linearGradient id={id} x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4f8dff" />
          <stop offset="1" stopColor="#1d4ed8" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${id})`} />
      <circle cx="28" cy="29" r="14" stroke="#fff" strokeWidth="5" />
      <path d="m39 40 11 11" stroke="#fff" strokeWidth="5.5" strokeLinecap="round" />
      <path d="M21 25h14" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".55" />
      <path d="M21 32h8" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      <path d="M47 8.5c.4 3.4 1.6 4.6 5 5-3.4.4-4.6 1.6-5 5-.4-3.4-1.6-4.6-5-5 3.4-.4 4.6-1.6 5-5Z" fill="#fff" />
    </svg>
  );
}

export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className="drop-shadow-sm" />
      {!compact && <span className="font-[family-name:var(--font-manrope)] text-[19px] font-extrabold tracking-tight">{BRAND.name}</span>}
    </span>
  );
}
