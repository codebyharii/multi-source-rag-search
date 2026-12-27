"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { BarChart3, FileText, LogOut, Menu, MessageSquare, PanelLeftClose, PanelLeftOpen, Plug, Settings, X } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "./theme-toggle";
import { LogoutDialog } from "./logout-dialog";
import { useAuth } from "@/lib/auth";
import { useData } from "@/lib/data-store";
import { cn } from "@/lib/cn";

const NAV = [
  { href: "/chat", label: "Chat", icon: MessageSquare },
  { href: "/documents", label: "Documents", icon: FileText },
  { href: "/sources", label: "Sources", icon: Plug },
  { href: "/eval", label: "Evaluation", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
];

const COLLAPSED_KEY = "rag-sidebar-collapsed";
const HISTORY_KEY = "rag-history-hidden";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const { documents } = useData();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [historyHidden, setHistoryHidden] = useState(false);

  useEffect(() => {
    setCollapsed(localStorage.getItem(COLLAPSED_KEY) === "1");
    setHistoryHidden(localStorage.getItem(HISTORY_KEY) === "1");
  }, []);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      localStorage.setItem(COLLAPSED_KEY, prev ? "0" : "1");
      return !prev;
    });
  }, []);

  const toggleHistory = () => {
    setHistoryHidden((prev) => {
      localStorage.setItem(HISTORY_KEY, prev ? "0" : "1");
      return !prev;
    });
  };

  /* Cmd+B / Ctrl+B, as in editors and dashboards. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleCollapsed();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleCollapsed]);

  useEffect(() => {
    if (!loading && !user) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [loading, user, router, pathname]);

  useEffect(() => setOpen(false), [pathname]);

  if (loading || !user) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" aria-label="Loading" />
      </div>
    );
  }

  const processing = documents.filter((d) => d.status === "queued" || d.status === "processing").length;
  const initials = user.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();

  /* `compact` is the icon-only rail on desktop; the mobile drawer is always full width. */
  const sidebar = (compact: boolean) => (
    <div className="flex h-full flex-col">
      <div className={cn("flex h-16 items-center justify-between", compact ? "justify-center" : "px-5")}>
        <Link href="/chat" aria-label="Home"><Logo compact={compact} /></Link>
        <button className="text-muted lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X className="h-5 w-5" /></button>
      </div>
      <nav className="flex-1 space-y-1 px-3 py-2" aria-label="Main">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(href + "/");
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              aria-label={label}
              title={compact ? label : undefined}
              className={cn(
                "relative flex items-center gap-3 rounded-[8px] px-3 py-2 text-sm font-medium transition-colors",
                compact && "h-10 justify-center px-0",
                active ? "bg-primary-soft text-primary-soft-fg" : "text-muted hover:bg-surface-2 hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!compact && label}
              {href === "/documents" && processing > 0 && (
                <span className={cn(compact ? "absolute right-0.5 top-0.5" : "ml-auto", "rounded-full bg-warning/20 px-1.5 text-[10px] font-semibold text-warning")}>{processing}</span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="hidden px-3 pb-2 lg:block">
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
          title={`${compact ? "Expand" : "Collapse"} sidebar (⌘B / Ctrl+B)`}
          className={cn("flex h-9 w-full cursor-pointer items-center gap-3 rounded-[8px] px-3 text-sm font-medium text-muted transition-colors hover:bg-surface-2 hover:text-foreground", compact && "justify-center px-0")}
        >
          {compact ? <PanelLeftOpen className="h-4 w-4 shrink-0" /> : <PanelLeftClose className="h-4 w-4 shrink-0" />}
          {!compact && "Collapse"}
        </button>
      </div>
      <div className="border-t border-border p-3">
        <div className={cn("flex items-center gap-3 rounded-[8px] py-2", compact ? "flex-col" : "px-2")}>
          <div title={compact ? user.email : undefined} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">{initials}</div>
          <div className={cn("min-w-0 flex-1", compact && "hidden")}>
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
          <button onClick={() => setConfirmLogout(true)} aria-label="Sign out" className="rounded p-1.5 text-muted hover:bg-surface-2 hover:text-danger">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="group/shell flex h-screen overflow-hidden" data-history-hidden={historyHidden || undefined}>
      <LogoutDialog open={confirmLogout} onClose={() => setConfirmLogout(false)} />
      <aside className={cn("hidden shrink-0 border-r border-border bg-surface transition-[width] duration-200 lg:block", collapsed ? "w-16" : "w-60")}>{sidebar(collapsed)}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <aside className="animate-slide-in absolute left-0 top-0 h-full w-64 border-r border-border bg-surface">{sidebar(false)}</aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border bg-surface/80 px-4 backdrop-blur lg:px-6">
          <button className="rounded p-1.5 text-muted hover:bg-surface-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          {/* Controls only the conversation column; the menu has its own button. */}
          {(pathname === "/chat" || pathname.startsWith("/chat/")) && (
            <button
              type="button"
              onClick={toggleHistory}
              aria-label={historyHidden ? "Show chat history" : "Hide chat history"}
              aria-pressed={historyHidden}
              title={historyHidden ? "Show chat history" : "Hide chat history"}
              className="hidden cursor-pointer rounded-[8px] p-1.5 text-muted hover:bg-surface-2 hover:text-foreground md:block"
            >
              {historyHidden ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
            </button>
          )}
          <div className="ml-auto"><ThemeToggle /></div>
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
