"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Cookie } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

const KEY = "rag-consent-v1";
interface Consent { necessary: true; analytics: boolean; decidedAt: string }

export function CookieConsent() {
  const [open, setOpen] = useState(false);
  const [customize, setCustomize] = useState(false);
  const [analytics, setAnalytics] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(KEY)) setOpen(true);
      else setAnalytics((JSON.parse(localStorage.getItem(KEY)!) as Consent).analytics);
    } catch {
      setOpen(true);
    }
    const reopen = () => { setCustomize(true); setOpen(true); };
    window.addEventListener("open-cookie-settings", reopen);
    return () => window.removeEventListener("open-cookie-settings", reopen);
  }, []);

  const save = (a: boolean) => {
    const value: Consent = { necessary: true, analytics: a, decidedAt: new Date().toISOString() };
    localStorage.setItem(KEY, JSON.stringify(value));
    setAnalytics(a);
    setOpen(false);
    setCustomize(false);
  };

  if (!open) return null;
  return (
    <div role="dialog" aria-label="Cookie preferences" className="animate-fade-up fixed inset-x-3 bottom-3 z-[90] mx-auto max-w-xl rounded-[14px] border border-border bg-surface p-5 shadow-2xl sm:left-auto sm:right-5 sm:bottom-5 sm:mx-0">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-primary-soft text-primary-soft-fg"><Cookie className="h-4 w-4" /></div>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold">We value your privacy</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-muted">
            We use essential cookies to keep you signed in and remember your theme. Optional analytics help us improve the product and stay off unless you allow them. See our{" "}
            <Link href="/cookies" className="text-primary hover:underline">Cookie Policy</Link> and <Link href="/privacy" className="text-primary hover:underline">Privacy Policy</Link>.
          </p>

          {customize && (
            <div className="mt-4 space-y-3 rounded-[10px] border border-border bg-background p-3">
              <Row title="Essential" text="Authentication and preferences. Always on." checked disabled />
              <Row title="Analytics" text="Anonymous usage statistics to improve features." checked={analytics} onChange={setAnalytics} />
            </div>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            {customize ? (
              <Button size="sm" onClick={() => save(analytics)}>Save preferences</Button>
            ) : (
              <>
                <Button size="sm" onClick={() => save(true)}>Accept all</Button>
                <Button size="sm" variant="secondary" onClick={() => save(false)}>Reject non-essential</Button>
                <Button size="sm" variant="ghost" onClick={() => setCustomize(true)}>Customize</Button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ title, text, checked, disabled, onChange }: { title: string; text: string; checked: boolean; disabled?: boolean; onChange?: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div><p className="text-sm font-medium">{title}</p><p className="text-xs text-muted">{text}</p></div>
      <button type="button" role="switch" aria-checked={checked} aria-label={title} disabled={disabled} onClick={() => onChange?.(!checked)}
        className={cn("relative h-5 w-9 shrink-0 rounded-full transition-colors", checked ? "bg-primary" : "bg-border", disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer")}>
        <span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all", checked ? "left-[18px]" : "left-0.5")} />
      </button>
    </div>
  );
}
