import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import ts from "typescript";
import { actionEndpoints } from "./migration-operations.mjs";

const read = (p) => fs.readFileSync(p, "utf8");
function files(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) =>
      e.isDirectory() ? files(`${dir}/${e.name}`) : [`${dir}/${e.name}`],
    );
}
const source = files("src");
const pages = source.filter(
  (p) => p.startsWith("src/app/") && p.endsWith("/page.tsx"),
);
const routes = pages.map((p) => {
  const route = (
    p
      .slice(7)
      .replace(/\/page.tsx$/, "/")
      .replace(/\/$/, "") || "/"
  ).replace(/\[([^\]]+)\]/g, ":$1");
  const redirects = {
    "/admin/tasks": "/admin/milestones",
    "/client/dashboard": "/client/overview",
  };
  const legacyClient =
    /^\/client\/(project|files|feedback|payments)\/:id$/.test(route);
  const target =
    route === "/"
      ? "frontend/src/pages/home.tsx"
      : route.startsWith("/invite/")
        ? "frontend/src/pages/invite/page.tsx"
        : p.replace("src/app/", "frontend/src/pages/");
  if (!redirects[route] && !legacyClient)
    assert.ok(fs.existsSync(target), `Missing page ${p}`);
  return {
    source: p,
    route,
    target:
      redirects[route] || legacyClient
        ? "frontend/src/routes/router.tsx"
        : target,
    redirect:
      redirects[route] ??
      (legacyClient ? route.replace("/:id", "?projectId=:id") : null),
    status: "Implemented",
    verification:
      "Route/capture and journey coverage recorded separately; exhaustive parity Pending",
  };
});
function classes(p) {
  const ast = ts.createSourceFile(
      p,
      read(p),
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    ),
    values = [];
  const printer = ts.createPrinter({ removeComments: true });
  function visit(n) {
    if (ts.isJsxAttribute(n) && n.name.getText(ast) === "className")
      values.push(
        n.initializer && ts.isStringLiteral(n.initializer)
          ? n.initializer.text
          : printer
              .printNode(ts.EmitHint.Unspecified, n.initializer, ast)
              .replace(/\s+/g, " "),
      );
    ts.forEachChild(n, visit);
  }
  visit(ast);
  return values;
}
const components = source
  .filter(
    (p) =>
      p.endsWith(".tsx") &&
      !p.startsWith("src/app/") &&
      !p.endsWith("/page.tsx"),
  )
  .map((p) => {
    const target = `frontend/${p}`;
    assert.ok(fs.existsSync(target), `Missing component ${p}`);
    const originalClasses = classes(p),
      migratedClasses = classes(target);
    assert.deepEqual(
      migratedClasses,
      originalClasses,
      `Changed design classes: ${p}`,
    );
    return {
      source: p,
      target,
      status: "Implemented",
      classAttributes: originalClasses.length,
      classParity:
        "Verified by AST comparison; runtime visual verification scoped to captures",
    };
  });
const actionFiles = files("frontend/src/features").filter((p) =>
  p.endsWith("actions.ts"),
);
const actions = Object.keys(actionEndpoints).map((name) => {
  const target = actionFiles.find((p) =>
    new RegExp(`export async function ${name}\\b`).test(read(p)),
  );
  // Owner signup moved directly into a feature mutation hook.
  assert.ok(
    target || name === "createOwnerSignupAction",
    `Missing API operation ${name}`,
  );
  return {
    name,
    endpoint: actionEndpoints[name],
    target: target ?? "frontend/src/api/auth.ts",
    status: "Implemented",
  };
});
const browserFiles = files("frontend/src").filter((p) => /\.(ts|tsx)$/.test(p));
const states = source
  .filter(
    (p) =>
      p.startsWith("src/app/") &&
      /\/(?:layout|loading|error|global-error|login-form|signup-form)\.tsx$/.test(
        p,
      ),
  )
  .map((p) => {
    const target = p.endsWith("/layout.tsx")
      ? p === "src/app/layout.tsx"
        ? "frontend/src/routes/root.tsx"
        : "frontend/src/layouts/protected-layout.tsx"
      : /\/(global-error|error)\.tsx$/.test(p) && !p.includes("/analytics/")
        ? "frontend/src/components/error-view.tsx"
        : p.replace("src/app/", "frontend/src/pages/");
    assert.ok(fs.existsSync(target), `Missing framework state ${p}`);
    return { source: p, target, status: "Implemented" };
  });
for (const p of browserFiles) {
  assert.doesNotMatch(
    read(p),
    /from\s+["'](?:next(?:\/|["'])|@sentry\/nextjs|drizzle-orm|node:|@legacy|@\/db|@\/lib\/supabase\/(?:browser|server|admin))/,
  );
  assert.doesNotMatch(read(p), /process\.env\./);
}
const catalog = JSON.parse(read("docs/migration/source-catalog.json"));
const preserved = catalog.files.filter(
  (f) =>
    f.path.startsWith("src/") ||
    f.path.startsWith("public/") ||
    f.path.startsWith("drizzle/") ||
    f.path.startsWith("supabase/"),
);
for (const f of preserved)
  assert.equal(
    createHash("sha256").update(fs.readFileSync(f.path)).digest("hex"),
    f.sha256,
    `Original file changed: ${f.path}`,
  );
const result = {
  baseline: catalog.baseline,
  verifiedAt: new Date().toISOString(),
  counts: {
    pages: routes.length,
    reusedComponents: components.length,
    actions: actions.length,
    browserFiles: browserFiles.length,
    preservedOriginalFiles: preserved.length,
    frameworkStates: states.length,
  },
  routes,
  components,
  actions,
  states,
};
fs.writeFileSync(
  "docs/migration/frontend-coverage.json",
  JSON.stringify(result, null, 2) + "\n",
);
console.log(JSON.stringify(result.counts, null, 2));
