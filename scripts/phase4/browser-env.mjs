import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join, resolve, sep } from "node:path";
import { readdir, readFile, writeFile } from "node:fs/promises";

const require = createRequire(import.meta.url);
const directory = resolve("test-results/env-boundary");
assert.ok(directory.startsWith(resolve("test-results") + sep));
const canary = "deliverflow-phase4-private-build-canary";
await new Promise((done, reject) => {
  const child = spawn(
    process.execPath,
    [
      join(dirname(require.resolve("vite/package.json")), "bin/vite.js"),
      "build",
      "--outDir",
      directory,
      "--emptyOutDir",
    ],
    {
      cwd: "frontend",
      env: {
        ...process.env,
        VITE_PHASE4_PRIVATE_CANARY: canary,
        VITE_SENTRY_DSN: "",
      },
      stdio: "ignore",
      windowsHide: true,
    },
  );
  child.once("error", reject);
  child.once("exit", (code) =>
    code === 0
      ? done()
      : reject(new Error("Isolated browser environment build failed.")),
  );
});
async function files(directory) {
  const paths = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    paths.push(...(entry.isDirectory() ? await files(path) : [path]));
  }
  return paths;
}
const output = (await files(directory)).filter((path) =>
  /\.(?:js|css|html|map)$/.test(path),
);
let leaked = false;
for (const path of output)
  if ((await readFile(path, "utf8")).includes(canary)) leaked = true;
const result = {
  verifiedAt: new Date().toISOString(),
  browserFilesScanned: output.length,
  unknownViteCanaryBundled: leaked,
  realSecretsUsed: false,
};
await writeFile(
  "docs/migration/evidence/phase4/browser-environment.json",
  JSON.stringify(result, null, 2) + "\n",
);
console.log(JSON.stringify(result));
assert.equal(
  leaked,
  false,
  "Unknown VITE_ configuration was embedded in the browser bundle.",
);
