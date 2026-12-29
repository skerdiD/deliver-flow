import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const directory = "docs/migration/evidence/phase4/parity";
const manifest = JSON.parse(
  await readFile(`${directory}/captures.json`, "utf8"),
);
if (existsSync(`${directory}/state-captures.json`)) {
  const states = JSON.parse(
    await readFile(`${directory}/state-captures.json`, "utf8"),
  );
  manifest.captures.push(...states.captures);
}
const browser = await chromium.launch();
const comparisons = [];
try {
  const page = await browser.newPage();
  for (const entry of manifest.captures.filter(
    (capture) => capture.app === "original",
  )) {
    const migrated = manifest.captures.find(
      (capture) =>
        capture.app === "react" &&
        capture.label === entry.label &&
        capture.viewport === entry.viewport,
    );
    assert.ok(migrated, `Missing pair ${entry.file}`);
    const [a, b] = await Promise.all([
      readFile(`${directory}/${entry.file}`),
      readFile(`${directory}/${migrated.file}`),
    ]);
    const result = await page.evaluate(
      async ({ a, b }) => {
        async function pixels(base64) {
          const image = new Image();
          image.src = `data:image/png;base64,${base64}`;
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = image.width;
          canvas.height = image.height;
          const context = canvas.getContext("2d");
          context.drawImage(image, 0, 0);
          return {
            width: image.width,
            height: image.height,
            data: context.getImageData(0, 0, image.width, image.height).data,
          };
        }
        const original = await pixels(a),
          migrated = await pixels(b);
        if (
          original.width !== migrated.width ||
          original.height !== migrated.height
        )
          return {
            dimensionsMatch: false,
            originalSize: [original.width, original.height],
            migratedSize: [migrated.width, migrated.height],
          };
        let changedPixels = 0;
        let x0 = original.width,
          y0 = original.height,
          x1 = 0,
          y1 = 0;
        for (let i = 0; i < original.data.length; i += 4) {
          if (
            Math.max(
              Math.abs(original.data[i] - migrated.data[i]),
              Math.abs(original.data[i + 1] - migrated.data[i + 1]),
              Math.abs(original.data[i + 2] - migrated.data[i + 2]),
            ) > 16
          ) {
            changedPixels++;
            const x = (i / 4) % original.width,
              y = Math.floor(i / 4 / original.width);
            x0 = Math.min(x0, x);
            y0 = Math.min(y0, y);
            x1 = Math.max(x1, x);
            y1 = Math.max(y1, y);
          }
        }
        return {
          dimensionsMatch: true,
          width: original.width,
          height: original.height,
          changedPixels,
          changedFraction: changedPixels / (original.width * original.height),
          bounds: changedPixels ? [x0, y0, x1, y1] : null,
        };
      },
      { a: a.toString("base64"), b: b.toString("base64") },
    );
    comparisons.push({
      label: entry.label,
      viewport: entry.viewport,
      original: entry.file,
      migrated: migrated.file,
      ...result,
    });
  }
} finally {
  await browser.close();
}
const summary = {
  pairs: comparisons.length,
  matchingDimensions: comparisons.filter((entry) => entry.dimensionsMatch)
    .length,
  exactAtThreshold: comparisons.filter((entry) => entry.changedPixels === 0)
    .length,
};
await writeFile(
  `${directory}/comparison.json`,
  JSON.stringify(
    {
      comparedAt: new Date().toISOString(),
      method:
        "Same fixtures and fixed browser Date; absolute RGB difference >16 in any channel, unchanged from Phase 3; no masks or accepted screenshot replacement",
      summary,
      comparisons,
    },
    null,
    2,
  ) + "\n",
);
console.log(JSON.stringify(summary));
console.log(
  JSON.stringify(
    comparisons
      .filter((entry) => entry.changedPixels || !entry.dimensionsMatch)
      .map(
        ({
          label,
          viewport,
          changedPixels,
          changedFraction,
          bounds,
          originalSize,
          migratedSize,
        }) => ({
          label,
          viewport,
          changedPixels,
          changedFraction,
          bounds,
          originalSize,
          migratedSize,
        }),
      ),
    null,
    2,
  ),
);
assert.equal(
  summary.matchingDimensions,
  summary.pairs,
  "Screenshot dimensions differ; inspect comparison.json",
);
assert.equal(
  summary.exactAtThreshold,
  summary.pairs,
  "Paired screenshots differ; inspect comparison.json",
);
