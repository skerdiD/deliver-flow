import { afterEach, expect, it, vi } from "vitest";
import { queryClient, updateQueryIdentity } from "@/lib/query-client";
import { requireRole } from "./session";

afterEach(() => {
  updateQueryIdentity(null);
  vi.unstubAllGlobals();
});

it("redirects anonymous nested routes with their query parameters intact", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response('{"authenticated":false}')),
  );
  try {
    await requireRole("owner", "http://localhost/admin/projects?sort=name");
    throw new Error("Expected authentication redirect");
  } catch (error) {
    expect(error).toBeInstanceOf(Response);
    expect((error as Response).headers.get("Location")).toBe(
      "/login?next=%2Fadmin%2Fprojects%3Fsort%3Dname",
    );
  }
});

it("uses the verified server role and drops data from an invalid account", async () => {
  updateQueryIdentity("previous-owner");
  queryClient.setQueryData(["private", "projects"], ["private project"]);
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            code: "CLIENT_MISSING",
            message: "Your account is not linked to an active client yet.",
          },
        }),
        { status: 403 },
      ),
    ),
  );
  await expect(
    requireRole("client", "http://localhost/client/project"),
  ).rejects.toMatchObject({ status: 302 });
  expect(queryClient.getQueryData(["private", "projects"])).toBeUndefined();
});
