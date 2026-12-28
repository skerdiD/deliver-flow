import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { queryClient, updateQueryIdentity } from "@/lib/query-client";
import { featureQuery, getAdminClients } from "./queries";
import { read } from "./query";
import { createClientAction } from "@/features/admin/clients/actions";
import { uploadProjectFileAction } from "@/features/admin/projects/actions";
import { requestChangesAction } from "@/features/client/portal/actions";
import { login, logout } from "./auth";

afterEach(() => {
  queryClient.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
describe("feature REST and cache boundaries", () => {
  it("cancels abandoned loaders without aborting another consumer's shared read", async () => {
    let respond!: (response: Response) => void;
    let transportSignal: AbortSignal | undefined;
    const fetch = vi.fn(
      (_path, options) =>
        new Promise<Response>((resolve) => {
          respond = resolve;
          transportSignal = options.signal;
        }),
    );
    vi.stubGlobal("fetch", fetch);
    const first = new AbortController(),
      second = new AbortController();
    const abandoned = read(
      "/shared-resource",
      z.array(z.string()),
      first.signal,
    );
    const retained = read(
      "/shared-resource",
      z.array(z.string()),
      second.signal,
    );
    first.abort();
    await expect(abandoned).rejects.toThrow();
    expect(transportSignal?.aborted).toBe(false);
    respond(new Response('["retained"]'));
    await expect(retained).resolves.toEqual(["retained"]);
    expect(fetch).toHaveBeenCalledOnce();
  });
  it("uses the configured API prefix once and rejects invalid read DTOs", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(new Response('[{"id":"incomplete"}]'));
    vi.stubGlobal("fetch", fetch);
    await expect(getAdminClients()).rejects.toThrow();
    expect(fetch.mock.calls[0][0]).toBe("/api/admin/clients");
    expect(fetch.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });
  it("cancels a pending query when a different identity replaces it", async () => {
    updateQueryIdentity("first", queryClient);
    let requestSignal: AbortSignal | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url, options) =>
          new Promise((_resolve, reject) => {
            requestSignal = options.signal;
            requestSignal?.addEventListener("abort", () =>
              reject(requestSignal?.reason),
            );
          }),
      ),
    );
    const result = queryClient.fetchQuery(
      featureQuery("/admin/clients", z.array(z.unknown())),
    );
    updateQueryIdentity("second", queryClient);
    await expect(result).rejects.toThrow();
    expect(requestSignal?.aborted).toBe(true);
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });
  it("keeps original field errors, does not invalidate on failure or replay", async () => {
    const fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            code: "VALIDATION_FAILED",
            message: "Please check the form fields.",
            fields: { email: ["Email is invalid."] },
          },
        }),
        { status: 422 },
      ),
    );
    vi.stubGlobal("fetch", fetch);
    queryClient.setQueryData(["private", "clients"], ["unchanged"]);
    const result = await createClientAction({
      name: "Test",
      email: "invalid",
      company: "",
      status: "active",
    });
    expect(result).toMatchObject({
      success: false,
      message: "Please check the form fields.",
      fieldErrors: { email: "Email is invalid." },
    });
    expect(
      queryClient.getQueryState(["private", "clients"])?.isInvalidated,
    ).toBe(false);
    expect(fetch).toHaveBeenCalledOnce();
  });
  it("invalidates aggregates and transmits the explicit client decision", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        new Response('{"success":true,"message":"Changes requested."}'),
      );
    vi.stubGlobal("fetch", fetch);
    queryClient.setQueryData(["private", "dashboard"], {});
    const changed = vi.fn();
    window.addEventListener("deliverflow:data-changed", changed, {
      once: true,
    });
    await requestChangesAction("project-id", "approval-id", {
      responseNote: "Please adjust spacing.",
    });
    expect(fetch.mock.calls[0][0]).toBe(
      "/api/client/projects/project-id/approvals/approval-id/response",
    );
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
      status: "changes_requested",
      responseNote: "Please adjust spacing.",
    });
    expect(
      queryClient.getQueryState(["private", "dashboard"])?.isInvalidated,
    ).toBe(true);
    expect(changed).toHaveBeenCalledOnce();
  });
  it("retains file objects and lets the browser set multipart boundaries", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        new Response('{"success":true,"message":"File uploaded."}'),
      );
    vi.stubGlobal("fetch", fetch);
    const form = new FormData();
    form.set("projectId", "project-id");
    form.set(
      "file",
      new File(["deliverable"], "review.txt", { type: "text/plain" }),
    );
    await uploadProjectFileAction({ success: false, message: "" }, form);
    expect(fetch.mock.calls[0][0]).toBe("/api/admin/projects/project-id/files");
    expect(fetch.mock.calls[0][1].body).toBe(form);
    expect(fetch.mock.calls[0][1].headers.has("Content-Type")).toBe(false);
  });
  it("isolates sessions and removes private data after real logout responses", async () => {
    const session = {
      authenticated: true,
      profile: {
        id: "owner",
        workspaceId: "workspace",
        email: "owner@test.example",
        fullName: null,
        avatarUrl: null,
        role: "owner",
        createdAt: "2026-12-28",
        updatedAt: "2026-12-28",
      },
      redirectTo: "/admin/dashboard",
    };
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(new Response(JSON.stringify(session)))
        .mockResolvedValueOnce(new Response('{"success":true}')),
    );
    queryClient.setQueryData(["private", "previous-user"], "secret");
    await login({ email: "owner@test.example", password: "password" });
    expect(
      queryClient.getQueryData(["private", "previous-user"]),
    ).toBeUndefined();
    queryClient.setQueryData(["private", "current-user"], "secret");
    await logout();
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });
});
