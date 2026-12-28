import fs from "node:fs";
import { sourceTarget } from "./verify-backend-coverage.mjs";
const catalogPath = "docs/migration/source-catalog.json";
const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
const implemented = new Map();
for (const entry of catalog.files) {
  const target = /^(drizzle|supabase)\//.test(entry.path)
    ? entry.path
    : sourceTarget(entry.path);
  if (
    target &&
    fs.existsSync(target) &&
    !entry.path.endsWith(".tsx") &&
    !entry.path.includes(".test.")
  ) {
    entry.migrationStatus = "Implemented";
    entry.target = target;
    entry.verificationStatus = "Pending";
    entry.verificationEvidence =
      "docs/migration/verification.md (Phase 2: automated checks; full product parity awaits Phase 3)";
    implemented.set(entry.path, target);
  }
}
fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2) + "\n");
let text = fs.readFileSync("docs/migration/inventory.md", "utf8");
text = text.replace(
  "They describe **legacy product items**, whose migration and parity verification are Pending.",
  "They describe **legacy product items**. Backend and shared implementations are marked Implemented below; frontend migration and complete product parity remain Pending.",
);
text = text
  .split("\n")
  .map((line) => {
    if (!line.startsWith("|")) return line;
    const match = line.match(
      /\[((?:src|drizzle|supabase)\/[^\]]+?)(?::\d+)?\]\(/,
    );
    if (!match) return line;
    const target = implemented.get(match[1]);
    if (!target) return line;
    return line.replace(
      /\| Pending\s*\| Pending\s*\|\s*$/,
      `| Implemented | Pending |`,
    );
  })
  .join("\n");
const marker = "\n## Phase 2 backend coverage\n";
text =
  text.split(marker)[0] +
  marker +
  `\nAll **50 original actions** and all required backend operations have standalone implementations. [backend-coverage.json](backend-coverage.json) maps every action, all 97 cataloged query/helper entries, and all **82 REST endpoints** to concrete files. Run \`npm run verify:backend\` to check endpoint/service coverage against the baseline catalog. The original query heuristic included a browser URLSearchParams helper; its Phase 3 status does not represent a missing database operation. Retained seed/reset/screenshot administration CLIs contain no Next runtime imports. Their source remains in place alongside the canonical schema during transition.\n\n�Implemented� records available code, not universal runtime parity. Actual local tests and remaining external gaps are in [verification.md](verification.md). Original React components/pages were Pending at the Phase 2 handoff; Phase 3 status is recorded below. Backend HTTP routes supersede Next handlers without deleting those baseline files.\n`;
fs.writeFileSync("docs/migration/inventory.md", text);
console.log(
  "Updated backend/shared inventory statuses without marking frontend parity verified.",
);
