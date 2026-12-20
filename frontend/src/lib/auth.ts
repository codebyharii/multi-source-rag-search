import {
  apiRequest,
  type AuthResponse,
  type UserProfile,
} from "@/lib/api";

let inMemoryAccessToken: string | null = null;

const SESSION_COOKIE = "rag_session";

function setSessionCookie(): void {
  if (typeof document !== "undefined") {
    document.cookie = `${SESSION_COOKIE}=1; path=/; SameSite=Lax; max-age=${7 * 24 * 60 * 60}`;
  }
}

function clearSessionCookie(): void {
  if (typeof document !== "undefined") {
    document.cookie = `${SESSION_COOKIE}=; path=/; SameSite=Lax; max-age=0`;
  }
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
  if (token) {
    setSessionCookie();
  } else {
    clearSessionCookie();
  }
}

export async function registerUser(
  email: string,
  password: string,
): Promise<AuthResponse> {
  const data = await apiRequest<AuthResponse>("/api/v1/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  setAccessToken(data.access_token);
  return data;
}

export async function loginUser(
  email: string,
  password: string,
): Promise<AuthResponse> {
  const data = await apiRequest<AuthResponse>("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  setAccessToken(data.access_token);
  return data;
}

export async function refreshSession(): Promise<AuthResponse> {
  const data = await apiRequest<AuthResponse>("/api/v1/auth/refresh", {
    method: "POST",
  });
  setAccessToken(data.access_token);
  return data;
}

export async function fetchCurrentUser(): Promise<UserProfile> {
  if (!inMemoryAccessToken) {
    await refreshSession();
  }
  return apiRequest<UserProfile>("/api/v1/auth/me", {
    headers: {
      Authorization: `Bearer ${inMemoryAccessToken ?? ""}`,
    },
  });
}

export async function logoutUser(): Promise<void> {
  try {
    if (inMemoryAccessToken) {
      await apiRequest<{ status: string }>("/api/v1/auth/logout", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${inMemoryAccessToken}`,
        },
      });
    }
  } finally {
    setAccessToken(null);
  }
}
