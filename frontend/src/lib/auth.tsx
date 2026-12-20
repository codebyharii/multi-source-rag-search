"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { User } from "./types";

/**
 * Demo auth. Swap the bodies of login/register/logout with calls to
 * POST /api/v1/auth/* when the FastAPI auth milestone (M1) lands.
 * The component-facing contract (useAuth) stays the same.
 */
interface AuthCtx {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  updateProfile: (patch: Partial<Pick<User, "name" | "email">>) => void;
}

const Ctx = createContext<AuthCtx | null>(null);
const KEY = "rag-user";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setUser(JSON.parse(raw) as User);
    } catch {
      /* ignore corrupt storage */
    }
    setLoading(false);
  }, []);

  const persist = (u: User | null) => {
    setUser(u);
    if (u) localStorage.setItem(KEY, JSON.stringify(u));
    else localStorage.removeItem(KEY);
  };

  const login = useCallback(async (email: string, password: string) => {
    await wait(700);
    if (password.length < 8) throw new Error("Invalid email or password.");
    const name = email.split("@")[0].replace(/[._]/g, " ");
    persist({ id: "usr_demo", name: name.replace(/\b\w/g, (c) => c.toUpperCase()), email });
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    await wait(800);
    if (password.length < 8) throw new Error("Password must be at least 8 characters.");
    persist({ id: "usr_demo", name, email });
  }, []);

  const logout = useCallback(() => persist(null), []);

  const updateProfile = useCallback((patch: Partial<Pick<User, "name" | "email">>) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  return <Ctx.Provider value={{ user, loading, login, register, logout, updateProfile }}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
