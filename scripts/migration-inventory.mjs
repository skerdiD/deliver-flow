import { readdirSync, readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import ts from "typescript";
import { actionEndpoints, queryEndpoints } from "./migration-operations.mjs";

function files(directory) {
  return readdirSync(directory, { withFileTypes: true })
    .flatMap((entry) =>
      entry.isDirectory()
        ? files(`${directory}/${entry.name}`)
        : [`${directory}/${entry.name}`],
    )
    .sort();
}
const roots = [
  "src",
  "tests",
  "e2e",
  "scripts",
  "supabase",
  "drizzle",
  "public",
  ".github",
  "docs",
];
const paths = [
  ...roots
    .flatMap(files)
    .filter(
      (path) =>
        !path.includes("/.temp/") &&
        !path.includes("/.branches/") &&
        !path.endsWith(".json") &&
        !path.startsWith("docs/migration/") &&
        !path.startsWith("scripts/baseline/") &&
        !path.includes("migration-") &&
        !path.includes("capture-migration"),
    ),
  ...[
    "package.json",
    "package-lock.json",
    "next.config.ts",
    "middleware.ts",
    "instrumentation.ts",
    "instrumentation-client.ts",
    "sentry.server.config.ts",
    "sentry.edge.config.ts",
    "tsconfig.json",
    "eslint.config.mjs",
    "postcss.config.mjs",
    "vitest.config.mts",
    "vitest.integration.config.mts",
    "playwright.config.ts",
    "drizzle.config.ts",
    "vercel.json",
    "components.json",
    ".env.example",
    ".nvmrc",
    ".gitignore",
    "README.md",
  ],
].sort();
const catalog = paths.map((path) => {
  const buffer = readFileSync(path);
  const entry = {
    path,
    sha256: createHash("sha256").update(buffer).digest("hex"),
    migrationStatus: "Pending",
    verificationStatus: "Pending",
  };
  if (!/\.(ts|tsx|mts)$/.test(path)) return entry;
  const source = buffer.toString("utf8");
  const ast = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true);
  const line = (node) =>
    ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1;
  const text = (node) => node.getText(ast).replace(/\s+/g, " ");
  entry.client = /^['"]use client['"]/.test(source);
  entry.serverActions = /^['"]use server['"]/.test(source);
  entry.imports = ast.statements
    .filter(ts.isImportDeclaration)
    .map((node) => node.moduleSpecifier.text);
  entry.environmentKeys = [
    ...new Set(
      [...source.matchAll(/process\.env\.([A-Z0-9_]+)/g)].map(
        (match) => match[1],
      ),
    ),
  ];
  entry.symbols = [];
  for (const statement of ast.statements) {
    const exported =
      statement.modifiers?.some(
        (modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword,
      ) ?? false;
    const nodes = ts.isVariableStatement(statement)
      ? statement.declarationList.declarations
      : [statement];
    for (const node of nodes) {
      const name = node.name ? text(node.name) : undefined;
      if (!name) continue;
      const calls = [];
      function visit(child) {
        if (ts.isCallExpression(child)) calls.push(child);
        ts.forEachChild(child, visit);
      }
      visit(node);
      const async = ts.isFunctionDeclaration(node)
        ? node.modifiers?.some(
            (modifier) => modifier.kind === ts.SyntaxKind.AsyncKeyword,
          )
        : /\basync\b/.test(text(node).slice(0, 130));
      const databaseOperations = calls
        .filter((call) =>
          /\.(select|insert|update|delete|transaction|execute)$/.test(
            text(call.expression),
          ),
        )
        .map((call) => text(call.expression));
      entry.symbols.push({
        name,
        line: line(node),
        exported,
        async: Boolean(async),
        signature: ts.isFunctionDeclaration(node)
          ? text(node).split(" {")[0]
          : undefined,
        calls: [
          ...new Set(
            calls
              .map((call) => text(call.expression))
              .filter((value) => !value.includes("(") && value.length < 100),
          ),
        ],
        databaseOperations,
        predicates: calls
          .filter(
            (call) =>
              /\.where$/.test(text(call.expression).split("(")[0]) ||
              (ts.isPropertyAccessExpression(call.expression) &&
                call.expression.name.text === "where"),
          )
          .map((call) => call.arguments.map(text).join(", ")),
        validations: calls
          .filter((call) => /\.(safeParse|parse)$/.test(text(call.expression)))
          .map(text),
        redirects: calls
          .filter((call) =>
            ["redirect", "notFound"].includes(text(call.expression)),
          )
          .map(text),
        target:
          actionEndpoints[name] ??
          (queryEndpoints[name] ? `GET ${queryEndpoints[name]}` : undefined),
      });
    }
  }
  entry.testCases = [
    ...source.matchAll(/(?:test|it)\(\s*["'`]([^"'`]+)["'`]/g),
  ].map((match) => match[1]);
  return entry;
});
const pages = catalog.filter(
  (entry) =>
    /src\/app\/.*\/page\.tsx$/.test(entry.path) ||
    entry.path === "src/app/page.tsx",
);
const actions = catalog
  .filter((entry) => entry.serverActions)
  .flatMap((entry) =>
    entry.symbols
      .filter((symbol) => symbol.exported && symbol.async)
      .map((symbol) => ({ ...symbol, path: entry.path })),
  );
for (const action of actions)
  if (!action.target)
    throw new Error(`Missing endpoint mapping: ${action.name}`);
const handlers = catalog.filter((entry) => /\/route\.ts$/.test(entry.path));
const queries = catalog
  .filter(
    (entry) =>
      !entry.path.includes(".test.") &&
      !entry.serverActions &&
      entry.path.startsWith("src/"),
  )
  .flatMap((entry) =>
    (entry.symbols ?? [])
      .filter(
        (symbol) =>
          symbol.databaseOperations.length > 0 || queryEndpoints[symbol.name],
      )
      .map((symbol) => ({ ...symbol, path: entry.path })),
  );
const counts = {
  pages: pages.length,
  serverActions: actions.length,
  routeHandlers: handlers.length,
  handlerMethods: handlers.reduce(
    (count, entry) =>
      count +
      entry.symbols.filter(
        (symbol) =>
          symbol.exported &&
          ["GET", "POST", "PATCH", "PUT", "DELETE"].includes(symbol.name),
      ).length,
    0,
  ),
  dataOperations: queries.length,
  sourceFiles: catalog.filter((entry) => entry.path.startsWith("src/")).length,
  legacyUnitSuites: catalog.filter(
    (entry) =>
      entry.path.endsWith(".test.ts") && !entry.path.includes("/integration/"),
  ).length,
  integrationSuites: catalog.filter(
    (entry) =>
      entry.path.includes("/integration/") && entry.path.endsWith(".test.ts"),
  ).length,
};
mkdirSync("docs/migration", { recursive: true });
writeFileSync(
  "docs/migration/source-catalog.json",
  JSON.stringify(
    {
      baseline: "9da3818d20eb0671e17c7bb7b9ae467d2bcb182b",
      counts,
      files: catalog,
    },
    null,
    2,
  ) + "\n",
);
const escape = (value) =>
  String(value ?? "")
    .replace(/\|/g, "\\|")
    .replace(/\n/g, " ");
function table(headers, rows) {
  return `| ${headers.join(" | ")} |\n| ${headers.map(() => "---").join(" | ")} |\n${rows.map((row) => `| ${row.map(escape).join(" | ")} |`).join("\n")}\n`;
}
function link(path, line) {
  return `[${path}${line ? `:${line}` : ""}](../../${path}${line ? `#L${line}` : ""})`;
}
function target(entry) {
  if (entry.path === "next.config.ts")
    return "Vite build/static hosting + Express security headers; remove Next config only in final cleanup";
  if (entry.path === "middleware.ts")
    return "Express authentication and React Router access guards; preserve redirects";
  if (/^(instrumentation|sentry\.)/.test(entry.path))
    return "React/Node Sentry initialization and shared privacy filter";
  if (entry.path === "vercel.json")
    return "Retain current deployment until cutover; standalone scheduler preserves payment cron";
  if (entry.path === ".env.example")
    return "frontend/.env.example public values + backend/.env.example secrets";
  if (entry.path.startsWith("docs/"))
    return "Retain documentation and update alongside migration records";
  if (entry.path.startsWith("src/app/"))
    return `frontend/src/routes + pages/${entry.path.slice(8).replace(/\.tsx$/, ".tsx")} (same URL)`;
  if (entry.path.startsWith("src/components/"))
    return `frontend/src/${entry.path.slice(4)}; reuse markup/styles`;
  if (entry.path.startsWith("src/features/"))
    return entry.path.endsWith(".tsx")
      ? `frontend/src/${entry.path.slice(4)}`
      : `backend/src/services/${entry.path.slice(13)}; browser-safe validation/types to shared`;
  if (entry.path.startsWith("src/db/"))
    return "backend/src/db; retain canonical schema/history during transition";
  if (/^(supabase|drizzle)\//.test(entry.path))
    return "Keep existing database/storage configuration and migration history";
  if (entry.path.startsWith("public/"))
    return "Existing public directory served by Vite; same absolute URLs";
  if (/\.test\.|\.e2e\./.test(entry.path))
    return "Retain legacy tests; port framework adapters in later phases";
  return "Retain implementation; split frontend/backend imports at migration boundary";
}
let output = `# DeliverFlow migration inventory\n\nBaseline: \`9da3818d20eb0671e17c7bb7b9ae467d2bcb182b\`, branch \`refactor/react-express-migration\`. Initial Git status: \` M AGENTS.md\` (existing user change preserved). No previous migration documents existed.\n\nGenerated source tables: \`npm run migration:inventory\`. They describe **legacy product items**, whose migration and parity verification are Pending. Foundation implementation/evidence is tracked separately in [progress.md](progress.md) and [verification.md](verification.md). Regeneration does not certify parity. [source-catalog.json](source-catalog.json) records all imports, symbols, query predicates, validation calls, source hashes, and test titles for detailed follow-up.\n\n${table(["Category", "Count"], Object.entries(counts))}\n## Pages and URLs\n\nAll original pages remain available through \`legacy:dev\`/\`legacy:start\`. Next's generated \`/_not-found\` is additional framework behavior to retain as React Router's 404 boundary.\n\n`;
output += table(
  [
    "URL",
    "Original",
    "Responsibility / dependencies",
    "Target",
    "Migration",
    "Verification",
  ],
  pages.map((entry) => {
    const route =
      entry.path.replace(/^src\/app/, "").replace(/\/page.tsx$/, "") || "/";
    const dependencies = entry.imports
      .filter((value) => value.startsWith("@/"))
      .join(", ");
    const redirects = entry.symbols
      .flatMap((symbol) => symbol.redirects)
      .join("; ");
    return [
      route,
      link(entry.path),
      `${dependencies}; ${redirects}`,
      `React Router ${route.replace(/\[([^\]]+)\]/g, ":$1")}; reuse original page body`,
      "Pending",
      "Pending",
    ];
  }),
);
output +=
  "\n## Layouts, loading and error states\n\n" +
  table(
    ["Original", "Responsibility", "Target", "Migration", "Verification"],
    catalog
      .filter((entry) =>
        /\/(layout|loading|error|global-error)\.tsx$/.test(entry.path),
      )
      .map((entry) => [
        link(entry.path),
        entry.imports?.join(", "),
        target(entry),
        "Pending",
        "Pending",
      ]),
  );
output +=
  "\n## Server Actions (every exported async action)\n\nTarget endpoints below are a design contract, not implemented business endpoints. Preserve each action's messages, side effects, validation and cache invalidation.\n\n" +
  table(
    [
      "Original / operation",
      "Current responsibility / calls",
      "Target endpoint",
      "Migration",
      "Verification",
    ],
    actions.map((action) => [
      link(action.path, action.line) + ` ${action.name}`,
      action.calls
        .filter((call) =>
          /require|Admin|Project|Client|Feedback|Notification|Invite|revalidate|Schema|sign|log|Workspace/.test(
            call,
          ),
        )
        .join(", "),
      action.target,
      "Pending",
      "Pending",
    ]),
  );
output +=
  "\n## Route Handlers\n\n" +
  table(
    [
      "Original",
      "Methods / responsibility",
      "Target",
      "Migration",
      "Verification",
    ],
    handlers.map((entry) => [
      link(entry.path),
      entry.path.includes("internal")
        ? "GET, POST: constant-time cron-secret check; due/overdue notification scan"
        : "GET: role/workspace/resource authorization; private signed URL; no-store 302; client view tracking",
      `Express ${entry.path
        .replace(/^src\/app/, "")
        .replace(/\/route\.ts$/, "")
        .replace(/\[([^\]]+)\]/g, ":$1")}`,
      "Pending",
      "Pending",
    ]),
  );
output +=
  "\n## Server queries and database operations\n\nIncludes private query helpers as well as public data services. Transaction and resource authorization predicates are recorded per symbol in source-catalog.json. Helpers map to their owning service, not automatically to public endpoints.\n\n" +
  table(
    [
      "Original / symbol",
      "Database responsibility",
      "Target",
      "Migration",
      "Verification",
    ],
    queries.map((query) => [
      link(query.path, query.line) + ` ${query.name}`,
      query.databaseOperations.join(", ") ||
        "compose authorized server queries",
      query.target ??
        `backend service preserving ${query.name} (internal helper)`,
      "Pending",
      "Pending",
    ]),
  );
output +=
  "\n## Complete component and implementation file register\n\nEach component file is retained individually, including form controls, dialogs, charts, mobile navigation and notifications. Type/schema and supporting implementation files are included so no functionality is lost between groups. Files are source-of-truth implementations, not generated replacements.\n\n" +
  table(
    ["Original", "Responsibility", "Target", "Migration", "Verification"],
    catalog
      .filter(
        (entry) =>
          entry.path.startsWith("src/") && !/\.test\./.test(entry.path),
      )
      .map((entry) => [
        link(entry.path),
        `${entry.client ? "Client Component; " : ""}${entry.serverActions ? "Server Actions; " : ""}${
          entry.symbols
            ?.filter((symbol) => symbol.exported)
            .map((symbol) => symbol.name)
            .join(", ") ?? "static asset"
        }`,
        target(entry),
        "Pending",
        "Pending",
      ]),
  );
output +=
  "\n## Database, storage, jobs, test and asset file register\n\nAll SQL files and policies remain unchanged. Drizzle snapshots and journal JSON are preserved in Git; no migration is applied by the foundation.\n\n" +
  table(
    ["Original", "Target / responsibility", "Migration", "Verification"],
    catalog
      .filter(
        (entry) =>
          !entry.path.startsWith("src/") || /\.test\./.test(entry.path),
      )
      .map((entry) => [link(entry.path), target(entry), "Pending", "Pending"]),
  );
output +=
  "\n## SQL functions, triggers and policies\n\nEvery declaration across historical Supabase and Drizzle SQL is listed; later migrations supersede earlier definitions. The effective RLS baseline is Supabase 0007 plus 0008.\n\n";
const sqlRows = [];
for (const entry of catalog.filter((item) => item.path.endsWith(".sql"))) {
  const sql = readFileSync(entry.path, "utf8");
  for (const match of sql.matchAll(
    /(?:create\s+(?:or\s+replace\s+)?(?:function|trigger|policy))\s+(?:"[^"]+"|[^\s(]+)/gi,
  )) {
    sqlRows.push([
      link(entry.path, sql.slice(0, match.index).split("\n").length),
      match[0],
      "Retain database definition and grants; services preserve caller restrictions",
      "Pending",
      "Pending",
    ]);
  }
}
output += table(
  ["Original", "Declaration", "Target", "Migration", "Verification"],
  sqlRows,
);
output +=
  "\n## Workflows, authentication, security and integrations\n\nSee [workflow-inventory.md](workflow-inventory.md) for the individually tracked workflows, role rules, integration constraints, observed baseline discrepancies and next-phase acceptance requirements.\n";
writeFileSync("docs/migration/inventory.md", output);
console.log(JSON.stringify(counts, null, 2));
