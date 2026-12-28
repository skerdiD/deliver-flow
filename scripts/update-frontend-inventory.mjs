import fs from "node:fs";
const coverage = JSON.parse(
  fs.readFileSync("docs/migration/frontend-coverage.json", "utf8"),
);
const catalog = JSON.parse(
  fs.readFileSync("docs/migration/source-catalog.json", "utf8"),
);
const targets = new Map(
  [...coverage.routes, ...coverage.components, ...(coverage.states ?? [])].map(
    (item) => [item.source, item.target],
  ),
);
for (const file of catalog.files) {
  let target = targets.get(file.path);
  if (!target && fs.existsSync(`frontend/${file.path}`))
    target = `frontend/${file.path}`;
  if (file.path === "src/app/layout.tsx")
    target = "frontend/src/main.tsx; frontend/src/routes/root.tsx";
  if (
    file.path === "src/app/admin/layout.tsx" ||
    file.path === "src/app/client/layout.tsx"
  )
    target = "frontend/src/layouts/protected-layout.tsx";
  if (
    file.path === "src/app/error.tsx" ||
    file.path === "src/app/global-error.tsx"
  )
    target =
      "frontend/src/routes/root.tsx; frontend/src/components/error-view.tsx";
  if (file.path === "src/app/globals.css")
    target = "frontend/src/styles/globals.css";
  if (file.path === "src/app/favicon.ico" || file.path.startsWith("public/"))
    target = `${file.path} reused through Vite`;
  if (file.path === "src/features/admin/dashboard/page.tsx")
    target = "frontend/src/pages/admin/dashboard/page.tsx";
  if (file.path.startsWith("src/app/") && !target) {
    const candidate = file.path.replace("src/app/", "frontend/src/pages/");
    if (fs.existsSync(candidate)) target = candidate;
  }
  if (target) {
    file.frontendTarget = target;
    file.frontendMigrationStatus = "Implemented";
    file.migrationStatus = "Implemented";
    file.frontendVerificationStatus = "Pending";
    file.frontendEvidence =
      "frontend-coverage.json; verification.md Phase 3 (scoped checks, not exhaustive parity)";
  }
}
fs.writeFileSync(
  "docs/migration/source-catalog.json",
  JSON.stringify(catalog, null, 2) + "\n",
);
let inventory = fs.readFileSync("docs/migration/inventory.md", "utf8");
inventory = inventory.replace(
  "Backend and shared implementations are marked Implemented below; frontend migration and complete product parity remain Pending.",
  "Backend, shared and frontend implementations are marked Implemented below. Full product parity verification remains Pending; scoped Phase 3 evidence is recorded in verification.md and frontend-coverage.json.",
);
let section = "";
inventory = inventory
  .split("\n")
  .map((line) => {
    if (line.startsWith("## ")) section = line;
    if (!line.startsWith("|")) return line;
    const file = catalog.files.find(
      (f) => f.frontendTarget && line.includes(`](${"../../" + f.path})`),
    );
    if (!file) return line;
    const cells = line.split("|");
    if (
      cells.length === 7 &&
      (section.includes("Complete component") ||
        section.includes("Layouts, loading"))
    ) {
      cells[3] = ` ${file.frontendTarget} `;
      cells[4] = " Implemented ";
      return cells.join("|");
    }
    // Page rows have explicit target/migration/verification columns.
    if (
      file.path.startsWith("src/app/") &&
      file.path.endsWith("/page.tsx") &&
      cells.length === 8
    ) {
      cells[4] = ` ${file.frontendTarget} `;
      cells[5] = " Implemented ";
      return cells.join("|");
    }
    return line.replace(
      /\| Pending\s*\| Pending\s*\|\s*$/,
      "| Implemented | Pending |",
    );
  })
  .join("\n");
const marker = "\n## Phase 3 frontend implementation coverage\n";
inventory =
  inventory.split(marker)[0] +
  marker +
  `\nAll ${coverage.counts.pages} baseline page files have implemented React Router equivalents, including six compatibility redirects. All ${coverage.counts.reusedComponents} original feature/shared/UI/layout components are reused, and all ${coverage.counts.actions} action entry points have Fetch adapters. See [frontend-coverage.json](frontend-coverage.json) for per-item paths, statuses and exact AST class checks. The source catalog includes frontendTarget and frontendMigrationStatus for every ported file. Original files and migration history remain available.\n\nMigration: **Implemented**. Exhaustive functional/visual verification: **Pending**, with passing scoped checks recorded in [verification.md](verification.md). Backend-only operations, policies, jobs and integrations retain their Phase 2 targets; no fake frontend equivalents are introduced.\n`;
fs.writeFileSync("docs/migration/inventory.md", inventory);
