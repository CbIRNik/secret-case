import type {
  AdminCredentialsAuthRequest,
  AuthSessionResponse,
  AdminAntiFraudSignalsResponse,
  AdminAuditResponse,
  AdminConfigResponse,
  AdminDashboardResponse,
  AdminExperimentReportResponse,
  AdminExperimentsResponse,
  AdminUserDto,
} from "./contracts";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "";

export class ApiError extends Error {
  readonly status?: number;
  readonly code: "network" | "http" | "invalid-response";
  readonly path: string;
  readonly redirected: boolean;

  constructor(
    message: string,
    options: {
      code: "network" | "http" | "invalid-response";
      path: string;
      status?: number;
      redirected?: boolean;
    },
  ) {
    super(message);
    this.name = "ApiError";
    this.code = options.code;
    this.path = options.path;
    this.status = options.status;
    this.redirected = Boolean(options.redirected);
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined") {
    return null;
  }

  const encodedName = `${encodeURIComponent(name)}=`;
  for (const chunk of document.cookie.split(";")) {
    const value = chunk.trim();
    if (!value.startsWith(encodedName)) {
      continue;
    }
    return decodeURIComponent(value.slice(encodedName.length));
  }

  return null;
}

async function request<T>(path: string, init?: RequestInit) {
  const method = (init?.method ?? "GET").toUpperCase();
  const csrfToken = ["POST", "PUT", "PATCH", "DELETE"].includes(method)
    ? readCookie("sb_csrf")
    : null;
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      credentials: "include",
      headers: {
        "content-type": "application/json",
        ...(csrfToken ? { "x-csrf-token": csrfToken } : {}),
        ...(init?.headers ?? {}),
      },
      ...init,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Network request failed";
    throw new ApiError(message, {
      code: "network",
      path,
    });
  }

  if (!response.ok) {
    const text = await response.text();
    throw new ApiError(text || `${response.status} ${response.statusText}`, {
      code: "http",
      path,
      status: response.status,
      redirected: response.redirected,
    });
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("application/json")) {
    throw new ApiError(`Unexpected response format (${contentType || "unknown"})`, {
      code: "invalid-response",
      path,
      status: response.status,
      redirected: response.redirected,
    });
  }

  try {
    return await response.json() as T;
  } catch {
    throw new ApiError("Invalid JSON response", {
      code: "invalid-response",
      path,
      status: response.status,
      redirected: response.redirected,
    });
  }
}

function buildQuery(params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "undefined" || value === "") {
      continue;
    }
    search.set(key, String(value));
  }

  const query = search.toString();
  return query ? `?${query}` : "";
}

export const adminApi = {
  session() {
    return request<AuthSessionResponse>("/api/v1/auth/session");
  },
  login(payload: AdminCredentialsAuthRequest) {
    return request<{ ok: boolean }>("/api/v1/auth/admin/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  register(payload: AdminCredentialsAuthRequest & { name?: string }) {
    return request<{ ok: boolean }>("/api/v1/auth/admin/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  logout() {
    return request<{ ok: boolean }>("/api/v1/auth/logout", {
      method: "POST",
    });
  },
  health() {
    return request<{
      status: string;
      checks: {
        db: { status: string; message?: string };
        redis: { status: string; message?: string };
      };
      timestamp: string;
    }>("/api/health");
  },
  healthLive() {
    return request<{
      status: string;
      uptimeSec: number;
      timestamp: string;
    }>("/api/health/live");
  },
  antiFraudSignals(limit?: number) {
    return request<AdminAntiFraudSignalsResponse>(
      `/api/v1/admin/anti-fraud/signals${buildQuery({ limit })}`,
    );
  },
  audit(query: { action?: string; entity?: string; search?: string }) {
    return request<AdminAuditResponse>(
      `/api/v1/admin/audit${buildQuery(query)}`,
    );
  },
  blockUser(userId: string) {
    return request<{ user: AdminUserDto }>(`/api/v1/admin/users/${userId}/block`, {
      method: "POST",
    });
  },
  config() {
    return request<AdminConfigResponse>("/api/v1/admin/config");
  },
  dashboard() {
    return request<AdminDashboardResponse>("/api/v1/admin/dashboard");
  },
  deleteConfigKey(key: string) {
    return request<{ ok: boolean }>(`/api/v1/admin/config/${key}`, {
      method: "DELETE",
    });
  },
  experimentAction(id: string, action: "start" | "pause" | "resume" | "close") {
    return request(`/api/v1/admin/experiments/${id}/action`, {
      method: "POST",
      body: JSON.stringify({ action }),
    });
  },
  experimentReport(id: string) {
    return request<AdminExperimentReportResponse>(`/api/v1/admin/experiments/${id}/report`);
  },
  experiments(query: { search?: string; status?: string }) {
    return request<AdminExperimentsResponse>(
      `/api/v1/admin/experiments${buildQuery(query)}`,
    );
  },
  patchConfig(patch: Record<string, unknown>) {
    return request<AdminConfigResponse>("/api/v1/admin/config", {
      method: "PATCH",
      body: JSON.stringify({ patch }),
    });
  },
  createExperiment(payload: {
    key: string;
    name: string;
    description?: string;
    flagKey: string;
    trafficBp: number;
    variants: Array<{
      name: string;
      value: string | number | boolean;
      weightBp: number;
      isControl: boolean;
    }>;
  }) {
    return request("/api/v1/admin/experiments", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  users() {
    return request<AdminUserDto[]>("/api/v1/admin/users");
  },
};
