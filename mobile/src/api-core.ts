import { cookieValue } from "./domain.ts";
import type { Session } from "./models.ts";
type Transport = (url: string, init: RequestInit) => Promise<Response>;
type Storage = {
  get: () => Promise<string | null>;
  set: (value: string | null) => Promise<void>;
};
export type ApiMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
export type ApiPayload = Record<string, unknown>;
export type ApiErrorPayload = ApiPayload & {
  error?: string;
  message?: string;
  requestId?: string;
  requiresBoxOpen?: boolean;
  retryAfter?: number;
};
type Envelope<T> = { success: true; data: T };
const PUBLIC_AUTH_PATHS = new Set([
  "/api/auth/signup",
  "/api/auth/signup/start",
  "/api/auth/signup/verify",
  "/api/auth/verification/resend",
  "/api/auth/password-reset/start",
  "/api/auth/password-reset/verify",
  "/api/auth/password-reset/complete",
  "/api/auth/login",
]);
const SESSION_ESTABLISHING_PATHS = new Set([
  "/api/auth/login",
  "/api/auth/signup/verify",
]);

export function unwrapData<T>(payload: T | Envelope<T>): T {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "success" in payload &&
    payload.success === true &&
    "data" in payload
  )
    return payload.data as T;
  return payload as T;
}
export class ApiError extends Error {
  status: number;
  payload: ApiErrorPayload;
  constructor(status: number, payload: ApiErrorPayload) {
    super(
      typeof payload.message === "string"
        ? payload.message
        : typeof payload.error === "string"
          ? payload.error
          : `HTTP ${status}`,
    );
    this.status = status;
    this.payload = payload;
  }
}
export class ApiClient {
  generation = 0;
  origin: string;
  fetcher: Transport;
  storage: Storage;
  expired: () => void;
  browser: boolean;
  constructor(
    origin: string,
    fetcher: Transport,
    storage: Storage,
    expired: () => void,
    browser = false,
  ) {
    this.origin = origin;
    this.fetcher = fetcher;
    this.storage = storage;
    this.expired = expired;
    this.browser = browser;
  }
  async login(email: string, password: string): Promise<Session> {
    await this.request("/api/auth/login", "POST", { email, password });
    const session = await this.request<Session>("/api/auth/me");
    if (!session?.user || !session.permissions || !("store" in session))
      throw new ApiError(0, { error: "invalidResponse" });
    return session;
  }
  async request<T = ApiPayload>(
    path: string,
    method: ApiMethod = "GET",
    body?: unknown,
  ): Promise<T> {
    const generation = this.generation;
    const cookie = await this.storage.get();
    const controller = new AbortController();
    const timeoutMs = path === "/api/uploads/temp" ? 90000 : 30000;
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await this.fetcher(this.origin + path, {
        method,
        credentials: this.browser ? "include" : "omit",
        headers: {
          Accept: "application/json",
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
          ...(!this.browser && cookie ? { Cookie: cookie } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
        redirect: "error",
      });
      if (generation !== this.generation)
        throw new ApiError(0, { error: "sessionExpired" });
      // Browsers manage the HTTP-only session cookie. Native clients persist the
      // cookie header themselves because their fetch implementation has no jar.
      const nextCookie = this.browser ? null : cookieValue(response.headers.get("set-cookie"));
      if (nextCookie !== null) {
        this.generation++;
        await this.storage.set(nextCookie === "session=" ? null : nextCookie);
      }
      if (response.status === 204) {
        if (path === "/api/auth/signout") {
          if (nextCookie === null) this.generation++;
          await this.storage.set(null);
        }
        return undefined as T;
      }
      const raw = await response.text();
      let payload: ApiPayload;
      if (nextCookie === null && generation !== this.generation)
        throw new ApiError(0, { error: "sessionExpired" });
      try {
        const parsed: unknown = raw ? JSON.parse(raw) : {};
        if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed))
          throw new Error("invalid payload");
        payload = parsed as ApiPayload;
      } catch {
        throw new ApiError(response.status, { error: "invalidResponse" });
      }
      if (!response.ok) {
        if (
          response.status === 401 &&
          !PUBLIC_AUTH_PATHS.has(path)
        ) {
          this.generation++;
          await this.storage.set(null);
          this.expired();
        }
        throw new ApiError(response.status, payload);
      }
      if (SESSION_ESTABLISHING_PATHS.has(path) && !nextCookie && !this.browser)
        throw new ApiError(0, { error: "missingCookie" });
      return payload as T;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(0, {
        error: method === "GET" ? "networkError" : "uncertainWrite",
      });
    } finally {
      clearTimeout(timer);
    }
  }
}
