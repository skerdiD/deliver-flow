import fs from "node:fs";
import ts from "typescript";
import { actionEndpoints, queryEndpoints } from "./migration-operations.mjs";
export function sourceTarget(file) {
  const special = {
    "src/features/auth/actions.ts": "backend/src/services/auth/session.ts",
    "src/features/invitations/actions.ts":
      "backend/src/services/invitations/api.ts",
    "src/lib/supabase/auth.ts": "backend/src/services/auth/identity.ts",
    "src/lib/supabase/middleware.ts":
      "backend/src/middleware/authentication.ts",
    "src/lib/supabase/server.ts": "backend/src/middleware/authentication.ts",
    "src/lib/supabase/admin.ts": "backend/src/lib/supabase.ts",
    "src/lib/supabase/admin-client.ts": "backend/src/lib/supabase.ts",
    "src/lib/app-url.ts": "backend/src/lib/app-url.ts",
    "src/app/login/login-form.tsx": "backend/src/services/auth/session.ts",
    "src/components/layouts/client-project-controls.tsx":
      "frontend/src/routes (Phase 3 URL helper; no database operation)",
    "src/app/api/admin/files/[fileId]/download/route.ts":
      "backend/src/services/files/admin-download.ts",
    "src/app/api/client/files/[fileId]/download/route.ts":
      "backend/src/services/files/client-download.ts",
    "src/app/api/internal/notifications/payments/route.ts":
      "backend/src/controllers/cron.ts",
    "src/db/index.ts": "backend/src/db/index.ts",
  };
  if (special[file]) return special[file];
  if (file.startsWith("src/db/")) return file;
  const shared =
    file.startsWith("src/types/") ||
    file.includes("validation") ||
    file.endsWith("/types.ts") ||
    file === "src/features/projects/file-security.ts" ||
    file === "src/config/routes.ts" ||
    file === "src/lib/supabase/route-protection.ts";
  if (shared) return "shared/src/domain/" + file.slice(4);
  if (file.startsWith("src/features/"))
    return (
      "backend/src/services/" +
      file.slice(13).replace(/actions\.ts$/, "mutations.ts")
    );
  if (["src/lib/demo.ts", "src/lib/format.ts"].includes(file))
    return "backend/" + file;
  return undefined;
}
function walk(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) =>
      e.isDirectory() ? walk(dir + "/" + e.name) : [dir + "/" + e.name],
    );
}
const catalog = JSON.parse(
  fs.readFileSync("docs/migration/source-catalog.json", "utf8"),
);
const endpoints = [];
for (const file of walk("backend/src/routes").filter((f) =>
  f.endsWith(".ts"),
)) {
  const sf = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), 99, true);
  function visit(n) {
    if (
      ts.isCallExpression(n) &&
      ts.isPropertyAccessExpression(n.expression) &&
      n.expression.expression.getText(sf) === "router" &&
      ["get", "post", "patch", "put", "delete"].includes(n.expression.name.text)
    ) {
      if (!ts.isStringLiteral(n.arguments[0]))
        throw Error("Endpoint must be literal");
      const prefix = file.includes("/admin-") ? "/api/admin" : "/api";
      endpoints.push({
        method: n.expression.name.text.toUpperCase(),
        path: prefix + n.arguments[0].text,
        routeFile: file,
        controller: n.arguments.at(-1).getText(sf),
      });
    }
    ts.forEachChild(n, visit);
  }
  visit(sf);
}
const keys = new Set(endpoints.map((e) => e.method + " " + e.path));
if (keys.size !== endpoints.length) throw Error("Duplicate endpoint");
const overrides = {
  signOutAction: "logout",
  demoLoginAction: "demoLogin",
  createOwnerSignupAction: "signup",
  acceptInviteAction: "register",
  acceptSignedInInviteAction: "accept",
};
const actions = catalog.files
  .filter((e) => e.serverActions && !e.path.includes(".test."))
  .flatMap((e) =>
    (e.symbols ?? [])
      .filter((s) => s.exported && actionEndpoints[s.name])
      .map((s) => {
        const endpoint = actionEndpoints[s.name];
        if (!keys.has(endpoint))
          throw Error("Missing action endpoint " + endpoint);
        const target = sourceTarget(e.path);
        const symbol = overrides[s.name] ?? s.name;
        if (
          !target ||
          !fs.readFileSync(target, "utf8").includes("function " + symbol + "(")
        )
          throw Error("Missing service " + s.name);
        return {
          source: e.path,
          name: s.name,
          target,
          symbol,
          endpoint,
          status: "Implemented",
        };
      }),
  );
if (actions.length !== 50) throw Error("Expected all 50 original actions");
const queries = catalog.files
  .filter(
    (e) =>
      !e.path.includes(".test.") &&
      !e.serverActions &&
      e.path.startsWith("src/"),
  )
  .flatMap((e) =>
    (e.symbols ?? [])
      .filter((s) => s.databaseOperations.length || queryEndpoints[s.name])
      .map((s) => {
        const target = sourceTarget(e.path);
        if (!target || (!target.includes("(Phase 3") && !fs.existsSync(target)))
          throw Error("Missing query target " + e.path + " " + s.name);
        return {
          source: e.path,
          name: s.name,
          target,
          endpoint: queryEndpoints[s.name] ?? null,
          status: target.includes("(Phase 3") ? "Pending" : "Implemented",
          note: e.path.includes("client-project-controls")
            ? "Inventory heuristic counted URLSearchParams.set; browser URL helper, no server query."
            : e.path === "src/app/login/login-form.tsx"
              ? "Password login service implemented; original form migration remains Phase 3."
              : e.path.startsWith("src/db/")
                ? "Retained administration CLI; no Next runtime imports."
                : undefined,
        };
      }),
  );
if (queries.length !== 97)
  throw Error("Expected all 97 cataloged query/helper entries");
for (const endpoint of endpoints)
  if (
    !fs
      .readFileSync("docs/migration/api-contract.md", "utf8")
      .includes(endpoint.path)
  )
    throw Error("Undocumented endpoint " + endpoint.path);
const manifest = {
  baseline: catalog.baseline,
  counts: {
    endpoints: endpoints.length,
    methods: Object.fromEntries(
      ["GET", "POST", "PATCH", "PUT", "DELETE"].map((method) => [
        method,
        endpoints.filter((e) => e.method === method).length,
      ]),
    ),
    actions: actions.length,
    queryEntries: queries.length,
  },
  endpoints,
  actions,
  queries,
};
fs.writeFileSync(
  "docs/migration/backend-coverage.json",
  JSON.stringify(manifest, null, 2) + "\n",
);
console.log(JSON.stringify(manifest.counts));
