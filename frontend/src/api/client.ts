import { env } from "@/lib/env";
import type { FieldErrors } from "@deliverflow/shared";
import { apiErrorSchema } from "@deliverflow/shared";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly fields?: FieldErrors,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
type ApiOptions = Omit<RequestInit, "body" | "credentials"> & {
  body?: unknown;
};
export function createApiClient(
  baseUrl: string,
  onSessionExpired: () => void = () => {},
) {
  return async function request<T>(
    path: string,
    options: ApiOptions = {},
  ): Promise<T> {
    if (
      !path.startsWith("/") ||
      path.startsWith("//") ||
      path.includes("\\") ||
      path.includes("..")
    )
      throw new Error("API paths must be local paths.");
    const headers = new Headers(options.headers);
    headers.set("Accept", "application/json");
    headers.set("X-Requested-With", "DeliverFlow");
    const form = options.body instanceof FormData;
    if (form) headers.delete("Content-Type");
    if (options.body !== undefined && !form)
      headers.set("Content-Type", "application/json");
    let response: Response;
    try {
      response = await fetch(`${baseUrl.replace(/\/$/, "")}${path}`, {
        ...options,
        headers,
        credentials: "include",
        body:
          options.body === undefined
            ? undefined
            : form
              ? (options.body as FormData)
              : JSON.stringify(options.body),
      });
    } catch (error) {
      if (options.signal?.aborted) throw error;
      throw new ApiError(
        0,
        "NETWORK_ERROR",
        "We could not connect. Please try again.",
      );
    }
    // Backend owns cookie refresh. Never replay a mutation after an auth error.
    if (response.status === 401) onSessionExpired();
    let text: string;
    try {
      text = response.status === 204 ? "" : await response.text();
    } catch (error) {
      if (options.signal?.aborted) throw error;
      throw new ApiError(
        0,
        "NETWORK_ERROR",
        "We could not connect. Please try again.",
      );
    }
    let payload: unknown;
    try {
      payload = text ? JSON.parse(text) : undefined;
    } catch {
      throw new ApiError(
        response.status,
        "INVALID_RESPONSE",
        "We could not read the server response.",
      );
    }
    if (!response.ok) {
      const parsed = apiErrorSchema.safeParse(payload);
      if (parsed.success) {
        const error = parsed.data.error;
        throw new ApiError(
          response.status,
          error.code,
          error.message,
          error.fields,
          error.requestId,
        );
      }
      throw new ApiError(
        response.status,
        "REQUEST_FAILED",
        "We could not complete that request.",
      );
    }
    // Feature adapters validate untrusted JSON with their response schemas.
    return payload as T;
  };
}
export const api = createApiClient(env.VITE_API_BASE_URL, () =>
  window.dispatchEvent(new Event("deliverflow:session-expired")),
);

// Native download navigation must reach Express rather than the SPA router.
export function apiHref(path: string) {
  if (
    !path.startsWith("/") ||
    path.startsWith("//") ||
    path.includes("\\") ||
    path.includes("..")
  )
    throw new Error("API paths must be local paths.");
  return `${env.VITE_API_BASE_URL.replace(/\/$/, "")}${path}`;
}
