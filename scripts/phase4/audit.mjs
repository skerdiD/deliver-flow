import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  readFileSync,
  readdirSync,
  mkdirSync,
  writeFileSync,
} from "node:fs";
import { parse } from "dotenv";

const read = (path) => readFileSync(path, "utf8");
const hash = (value) => createHash("sha256").update(value).digest("hex");
const baseline = "9da3818d20eb0671e17c7bb7b9ae467d2bcb182b";
const original = execFileSync(
  "git",
  ["ls-tree", "-r", "--name-only", baseline],
  { encoding: "utf8" },
)
  .trim()
  .split("\n");
const catalog = JSON.parse(read("docs/migration/source-catalog.json"));
const frontend = JSON.parse(read("docs/migration/frontend-coverage.json"));
const backend = JSON.parse(read("docs/migration/backend-coverage.json"));
const preserved = original.filter((path) =>
  /^(src|public|drizzle|supabase)\//.test(path),
);
// Read Git blobs in one process; per-file git invocations are slow on Windows.
const blobStream = execFileSync("git", ["cat-file", "--batch"], {
  input: preserved.map((path) => `${baseline}:${path}\n`).join(""),
  maxBuffer: 20_000_000,
});
const baselineFiles = new Map();
let offset = 0;
for (const path of preserved) {
  const end = blobStream.indexOf(10, offset);
  const header = blobStream.subarray(offset, end).toString("utf8").split(" ");
  assert.equal(header[1], "blob");
  const size = Number(header[2]);
  baselineFiles.set(path, blobStream.subarray(end + 1, end + 1 + size));
  offset = end + 1 + size + 1;
}
const lineEndingOnlyDifferences = [];
const additionalBaselineFiles = [];
for (const path of preserved) {
  assert.ok(existsSync(path), `Missing original ${path}`);
  const expected = baselineFiles.get(path);
  const catalogEntry = catalog.files.find((entry) => entry.path === path);
  const current = readFileSync(path);
  if (catalogEntry)
    assert.equal(
      hash(current),
      catalogEntry.sha256,
      `Changed preserved source ${path}`,
    );
  else
    additionalBaselineFiles.push({
      source: path,
      target: path,
      migration: "Implemented",
      verification: "Verified",
      evidence: "Compared against the recorded Git baseline by this audit",
    });
  if (hash(current) !== hash(expected)) {
    assert.match(path, /\.(?:ts|tsx|css|sql|toml|json)$/);
    assert.equal(
      current.toString("utf8").replaceAll("\r\n", "\n"),
      expected.toString("utf8").replaceAll("\r\n", "\n"),
      `Changed baseline content ${path}`,
    );
    lineEndingOnlyDifferences.push(path);
  }
}
const mappings = [
  ...frontend.routes,
  ...frontend.components,
  ...frontend.states,
  ...backend.actions,
  ...backend.queries,
];
for (const entry of mappings)
  assert.ok(existsSync(entry.target), `Missing target ${entry.target}`);
let section = "";
const rows = [];
for (const [index, line] of read("docs/migration/inventory.md")
  .split("\n")
  .entries()) {
  if (line.startsWith("## ")) section = line.slice(3).trim();
  if (!line.startsWith("|") || /^\|\s*-/.test(line)) continue;
  const sources = [
    ...line.matchAll(/`([^`]+)`/g),
    ...line.matchAll(/\]\(\.\.\/\.\.\/([^)]*)\)/g),
  ]
    .map((match) => match[1].split("#")[0])
    .filter((value) => catalog.files.some((file) => file.path === value));
  const targets = [
    ...new Set(
      sources.flatMap((source) =>
        mappings
          .filter((entry) => entry.source === source)
          .map((entry) => entry.target),
      ),
    ),
  ];
  rows.push({
    line: index + 1,
    section,
    rowHash: hash(line),
    sources,
    targets,
    recordedMigration: /\|\s*Implemented\s*\|/.test(line)
      ? "Implemented"
      : /\|\s*Verified\s*\|/.test(line)
        ? "Verified"
        : "Pending",
    verification:
      "See scoped checks in verification.md; source mapping alone does not verify behavior",
  });
}
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? files(`${dir}/${entry.name}`)
      : [`${dir}/${entry.name}`],
  );
}
const output = files("frontend/dist").filter((path) =>
  /\.(?:js|css|html|map)$/.test(path),
);
const built = output.map(read).join("\n");
const secretKeys =
  /^(?:DATABASE_URL|DIRECT_URL|SUPABASE_SERVICE_ROLE_KEY|ARCJET_KEY|SENTRY_AUTH_TOKEN|CRON_SECRET|NOTIFICATIONS_CRON_SECRET)$/;
const configuredSecretNames = new Set();
for (const path of [
  ".env",
  ".env.local",
  "backend/.env",
  "frontend/.env",
  "frontend/.env.local",
]) {
  if (!existsSync(path)) continue;
  for (const [key, value] of Object.entries(parse(read(path)))) {
    if (secretKeys.test(key) && value.length >= 12) {
      configuredSecretNames.add(key);
      assert.ok(
        !built.includes(value),
        `Server-only value present in browser output: ${key}`,
      );
    }
  }
}
assert.doesNotMatch(built, /(?:postgres(?:ql)?:\/\/|sb_secret_)/);
const result = {
  auditedAt: new Date().toISOString(),
  baseline,
  originalTreeFiles: original.length,
  preservedOriginalFiles: preserved.length,
  lineEndingOnlyDifferences,
  additionalBaselineFiles,
  baselinePages: original.filter((path) =>
    /^src\/app\/(?:.*\/)?page\.tsx$/.test(path),
  ).length,
  implementedPages: frontend.routes.length,
  componentMappings: frontend.components.length,
  actionMappings: backend.actions.length,
  queryMappings: backend.queries.length,
  endpoints: backend.endpoints.length,
  inventoryRowsRead: rows.length,
  inventorySections: [...new Set(rows.map((row) => row.section))],
  builtBrowserFilesScanned: output.length,
  serverSecretNamesChecked: [...configuredSecretNames].sort(),
  secretValuesFound: 0,
  scope:
    "Fresh Git tree/source hash and implementation target audit plus all inventory table rows and built-output secret scan. Behavioral and visual claims require separate executed tests.",
  rows,
};
mkdirSync("docs/migration/evidence/phase4", { recursive: true });
writeFileSync(
  "docs/migration/evidence/phase4/source-audit.json",
  JSON.stringify(result, null, 2) + "\n",
);
console.log(JSON.stringify({ ...result, rows: undefined }, null, 2));
