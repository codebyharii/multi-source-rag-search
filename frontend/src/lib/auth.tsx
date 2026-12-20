"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, refreshSession, setAccessToken, setSessionExpiredHandler, type ApiAuthResponse, type ApiUser } from "./api";
import type { User } from "./types";

interface AuthCtx {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (patch: Partial<Pick<User, "name" | "email">>) => void;
}

const Ctx = createContext<AuthCtx | null>(null);
const NAMES_KEY = "rag-profile-names";

/** The API has no display-name field yet, so names are kept per email on this device. */
function readNames(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(NAMES_KEY) ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
}
function saveName(email: string, name: string) {
  localStorage.setItem(NAMES_KEY, JSON.stringify({ ...readNames(), [email.toLowerCase()]: name }));
}
function nameFromEmail(email: string) {
  return email.split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
function toUser(u: ApiUser): User {
  return { id: u.id, email: u.email, name: readNames()[u.email.toLowerCase()] ?? nameFromEmail(u.email) };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  /* Restore the session from the httpOnly refresh cookie (also covers the Google OAuth redirect). */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (await refreshSession()) {
          const me = await api<ApiUser>("/auth/me");
          if (!cancelled) setUser(toUser(me));
        }
      } catch {
        /* backend unreachable or session invalid: stay signed out */
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(() => setUser(null));
    return () => setSessionExpiredHandler(null);
  }, []);

  const finish = (res: ApiAuthResponse) => {
    setAccessToken(res.access_token);
    setUser(toUser(res.user));
  };

  const login = useCallback(async (email: string, password: string) => {
    finish(await api<ApiAuthResponse>("/auth/login", { method: "POST", json: { email, password } }));
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    saveName(email, name);
    finish(await api<ApiAuthResponse>("/auth/register", { method: "POST", json: { email, password } }));
  }, []);

  const logout = useCallback(async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } catch {
      /* clear the local session even if the server call fails */
    }
    setAccessToken(null);
    setUser(null);
  }, []);

  const updateProfile = useCallback((patch: Partial<Pick<User, "name" | "email">>) => {
    setUser((prev) => {
      if (!prev) return prev;
      if (patch.name) saveName(prev.email, patch.name);
      return { ...prev, ...patch };
    });
  }, []);

  return <Ctx.Provider value={{ user, loading, login, register, logout, updateProfile }}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
