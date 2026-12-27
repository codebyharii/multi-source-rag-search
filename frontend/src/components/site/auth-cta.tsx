"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";

/** Public-page buttons that follow the session instead of always offering "Sign in". */

export function HeaderCta() {
  const { user, loading } = useAuth();
  // `invisible` while the session is being restored avoids flashing the wrong buttons.
  return (
    <div className={cn("flex items-center gap-1.5 sm:gap-2", loading && "invisible")}>
      {user ? (
        <Link href="/chat" title={user.email} className="rounded-[8px] bg-primary px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-primary-hover">Open app</Link>
      ) : (
        <>
          <Link href="/login" className="rounded-[8px] px-3 py-2 text-sm font-medium transition-colors hover:bg-surface-2">Sign in</Link>
          <Link href="/register" className="rounded-[8px] bg-primary px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-primary-hover">Get started</Link>
        </>
      )}
    </div>
  );
}

const PRIMARY = "inline-flex h-12 items-center justify-center gap-2 rounded-[10px] bg-primary px-7 text-sm font-semibold text-white transition-colors hover:bg-primary-hover";

export function HeroCta() {
  const { user } = useAuth();
  return (
    <>
      <Link href={user ? "/chat" : "/register"} className={cn(PRIMARY, "w-full shadow-sm sm:w-auto")}>{user ? "Open app" : "Start free"}<ArrowRight className="h-4 w-4" /></Link>
      {!user && <Link href="/login" className="inline-flex h-12 w-full items-center justify-center rounded-[10px] border border-border bg-surface px-7 text-sm font-semibold transition-colors hover:bg-surface-2 sm:w-auto">Sign in</Link>}
    </>
  );
}

export function BandCta() {
  const { user } = useAuth();
  return <Link href={user ? "/chat" : "/register"} className={cn(PRIMARY, "mt-8")}>{user ? "Open app" : "Get started free"}<ArrowRight className="h-4 w-4" /></Link>;
}
