import { afterEach, expect, it, vi } from "vitest";
import { createApiClient } from "./client";
import { mutate } from "./mutations";
import { queryClient } from "@/lib/query-client";

afterEach(() => {
  vi.unstubAllGlobals();
  queryClient.clear();
});

it("returns the standard form failure when the response body is interrupted", async () => {
  const response = new Response();
  vi.spyOn(response, "text").mockRejectedValue(
    new TypeError("internal connection details"),
  );
  const fetch = vi.fn().mockResolvedValue(response);
  vi.stubGlobal("fetch", fetch);
  queryClient.setQueryData(["private", "notes"], ["Saved note"]);
  await expect(
    mutate("/admin/notes", "POST", { content: "New note" }),
  ).resolves.toEqual({
    success: false,
    message: "We could not connect. Please try again.",
    fieldErrors: undefined,
  });
  expect(queryClient.getQueryState(["private", "notes"])?.isInvalidated).toBe(
    false,
  );
  expect(fetch).toHaveBeenCalledOnce();
});

it("preserves cancellation when the body read is aborted", async () => {
  const controller = new AbortController();
  const response = new Response();
  const reason = new DOMException("Navigation abandoned", "AbortError");
  vi.spyOn(response, "text").mockImplementation(async () => {
    controller.abort(reason);
    throw reason;
  });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
  await expect(
    createApiClient("/api")("/admin/notes", { signal: controller.signal }),
  ).rejects.toBe(reason);
});
