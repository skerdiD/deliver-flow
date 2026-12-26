import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, createApiClient } from "./client";

afterEach(() => vi.unstubAllGlobals());
describe("Fetch API boundary", () => {
  it("sends credentials, JSON, CSRF header and the AbortSignal", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(new Response('{"id":"result"}', { status: 201 }));
    vi.stubGlobal("fetch", fetch);
    const controller = new AbortController();
    const api = createApiClient("/api/");
    expect(
      await api("/projects", {
        method: "POST",
        body: { name: "Test" },
        signal: controller.signal,
      }),
    ).toEqual({ id: "result" });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("/api/projects");
    expect(init.credentials).toBe("include");
    expect(init.signal).toBe(controller.signal);
    expect(init.headers.get("X-Requested-With")).toBe("DeliverFlow");
    expect(init.headers.get("Content-Type")).toBe("application/json");
  });
  it("preserves multipart boundaries and handles empty responses", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetch);
    const form = new FormData();
    form.set("file", new Blob(["data"]), "test.txt");
    expect(
      await createApiClient("/api")("/files", {
        method: "POST",
        body: form,
        headers: { "Content-Type": "application/json" },
      }),
    ).toBeUndefined();
    expect(fetch.mock.calls[0][1].headers.has("Content-Type")).toBe(false);
    expect(fetch.mock.calls[0][1].body).toBe(form);
  });
  it("reports structured errors, expires sessions and never replays mutations", async () => {
    const expired = vi.fn();
    const fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            code: "AUTH_REQUIRED",
            message: "Sign in",
            requestId: "req-1",
          },
        }),
        { status: 401 },
      ),
    );
    vi.stubGlobal("fetch", fetch);
    await expect(
      createApiClient("/api", expired)("/projects", {
        method: "POST",
        body: {},
      }),
    ).rejects.toMatchObject({
      status: 401,
      code: "AUTH_REQUIRED",
      requestId: "req-1",
    });
    expect(expired).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledOnce();
  });
  it("keeps aborts distinguishable from network failures", async () => {
    const controller = new AbortController();
    controller.abort();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(controller.signal.reason));
    await expect(
      createApiClient("/api")("/health", { signal: controller.signal }),
    ).rejects.toBe(controller.signal.reason);
    await expect(createApiClient("/api")("/health")).rejects.toMatchObject({
      code: "NETWORK_ERROR",
    });
  });
  it("rejects malformed server responses and non-local paths", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("<html>failure</html>")),
    );
    await expect(createApiClient("/api")("/health")).rejects.toBeInstanceOf(
      ApiError,
    );
    for (const path of [
      "https://evil.test",
      "//evil.test",
      "/../secret",
      "/\\evil.test",
    ])
      await expect(createApiClient("/api")(path)).rejects.toThrow(
        "local paths",
      );
  });
});
