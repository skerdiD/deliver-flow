import { afterEach, expect, it, vi } from "vitest";
import { ownerLoader, clientLoader } from "./protected-layout";
import { queryClient } from "@/lib/query-client";

vi.mock("@/routes/session", () => ({
  requireRole: vi.fn(async () => ({ id: "verified-user" })),
}));
afterEach(() => {
  queryClient.clear();
  vi.unstubAllGlobals();
});

it.each([ownerLoader, clientLoader])(
  "cancels abandoned shell reads including notifications (%#)",
  async (loader) => {
    const signals: AbortSignal[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url, options) =>
          new Promise((_resolve, reject) => {
            const signal = options.signal as AbortSignal;
            signals.push(signal);
            signal.addEventListener("abort", () => reject(signal.reason), {
              once: true,
            });
          }),
      ),
    );
    const controller = new AbortController();
    const pending = loader({
      request: new Request("http://localhost/dashboard", {
        signal: controller.signal,
      }),
      params: {},
      context: {},
      url: new URL("http://localhost/dashboard"),
      pattern: "/dashboard",
    });
    const rejected = expect(pending).rejects.toThrow();
    await vi.waitFor(() => expect(signals).toHaveLength(2));
    controller.abort();
    await rejected;
    expect(signals.every((signal) => signal.aborted)).toBe(true);
  },
);
