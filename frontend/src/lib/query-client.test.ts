import { describe, expect, it } from "vitest";
import { createQueryClient, updateQueryIdentity } from "./query-client";
describe("identity cache isolation", () => {
  it("clears user-specific data on identity change and signout", () => {
    const client = createQueryClient();
    updateQueryIdentity("owner-1", client);
    client.setQueryData(["private", "projects"], ["private data"]);
    updateQueryIdentity("owner-1", client);
    expect(client.getQueryData(["private", "projects"])).toBeDefined();
    updateQueryIdentity("client-2", client);
    expect(client.getQueryCache().getAll()).toHaveLength(0);
    client.setQueryData(["private"], "client data");
    updateQueryIdentity(null, client);
    expect(client.getQueryCache().getAll()).toHaveLength(0);
  });
});
