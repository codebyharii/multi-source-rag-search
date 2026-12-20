"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, MessageSquare, User as UserIcon } from "lucide-react";
import { type UserProfile } from "@/lib/api";
import { fetchCurrentUser, logoutUser, setAccessToken } from "@/lib/auth";

export default function ChatPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCurrentUser()
      .then((profile) => setUser(profile))
      .catch(() => {
        setAccessToken(null);
        router.replace("/login");
      })
      .finally(() => setLoading(false));
  }, [router]);

  async function handleLogout() {
    await logoutUser();
    router.push("/login");
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-[1200px] px-6 py-12">
        <p className="font-mono text-sm text-[var(--muted)]">
          Verifying session...
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-[1200px] px-6 py-10">
      <header className="flex items-center justify-between border-b border-[var(--border)] pb-5">
        <div className="flex items-center gap-3">
          <MessageSquare className="h-6 w-6 text-[var(--primary)]" />
          <div>
            <h1 className="text-xl font-bold">Workspace Chat</h1>
            <p className="text-xs text-[var(--muted)]">
              Protected route · Streaming Q&amp;A and citations arrive in M3
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {user && (
            <span className="inline-flex items-center gap-2 font-mono text-xs text-[var(--muted)]">
              <UserIcon className="h-4 w-4" />
              {user.email}
            </span>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-medium transition-colors hover:border-[var(--danger)] hover:text-[var(--danger)]"
          >
            <LogOut className="h-4 w-4" />
            <span>Logout</span>
          </button>
        </div>
      </header>

      <section className="mt-8 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
        <h2 className="text-lg font-semibold">Authentication Active (M1)</h2>
        <p className="mx-auto mt-2 max-w-lg text-sm text-[var(--muted)]">
          You are signed in with a short-lived JWT access token and a rotating
          httpOnly refresh token. Document upload UI will be added in M2, and
          streaming RAG chat in M3.
        </p>
      </section>
    </main>
  );
}
