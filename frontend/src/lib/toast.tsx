"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, Info, XCircle, X } from "lucide-react";
import { cn, uid } from "./cn";

type Tone = "success" | "error" | "info";
interface ToastItem { id: string; title: string; description?: string; tone: Tone }

const Ctx = createContext<(t: Omit<ToastItem, "id" | "tone"> & { tone?: Tone }) => void>(() => {});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const push = useCallback((t: Omit<ToastItem, "id" | "tone"> & { tone?: Tone }) => {
    const id = uid("toast");
    setItems((prev) => [...prev, { id, tone: "info", ...t }]);
    setTimeout(() => setItems((prev) => prev.filter((x) => x.id !== id)), 4000);
  }, []);

  const icon = { success: CheckCircle2, error: XCircle, info: Info };
  const color = { success: "text-success", error: "text-danger", info: "text-primary" };

  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2" aria-live="polite">
        {items.map((t) => {
          const Icon = icon[t.tone];
          return (
            <div key={t.id} className="animate-fade-up pointer-events-auto flex items-start gap-3 rounded-[10px] border border-border bg-surface p-3 shadow-lg">
              <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", color[t.tone])} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{t.title}</p>
                {t.description && <p className="mt-0.5 text-xs text-muted">{t.description}</p>}
              </div>
              <button aria-label="Dismiss" onClick={() => setItems((p) => p.filter((x) => x.id !== t.id))} className="text-muted hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
