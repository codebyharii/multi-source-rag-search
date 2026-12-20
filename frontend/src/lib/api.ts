export interface HealthStatus {
  status: string;
  service: string;
  version: string;
  environment: string;
}

export interface UserProfile {
  id: string;
  email: string;
  role: string;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: UserProfile;
}

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = (await response.json()) as {
        error?: { message?: string };
        detail?: string;
      };
      message = body.error?.message ?? body.detail ?? message;
    } catch {
      // Ignore JSON parse errors on non-JSON error responses
    }
    throw new ApiError(message, response.status);
  }

  return (await response.json()) as T;
}

export async function fetchHealthStatus(): Promise<HealthStatus> {
  return apiRequest<HealthStatus>("/api/v1/health", { cache: "no-store" });
}
