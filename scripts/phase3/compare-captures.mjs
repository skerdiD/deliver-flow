import { readFile, readdir, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const browser = await chromium.launch();
const page = await browser.newPage();
const comparisons = [];
try {
  for (const [scope, originalDir, migratedDir] of [
    [
      "authenticated",
      "docs/migration/baseline/authenticated",
      "docs/migration/evidence/phase3/authenticated",
    ],
    [
      "public",
      "docs/migration/baseline",
      "docs/migration/evidence/phase3/public",
    ],
  ]) {
    for (const file of (await readdir(migratedDir))
      .filter((name) => name.endsWith(".png"))
      .sort()) {
      const [original, migrated] = await Promise.all([
        readFile(`${originalDir}/${file}`),
        readFile(`${migratedDir}/${file}`),
      ]);
      const result = await page.evaluate(
        async ({ original, migrated }) => {
          async function pixels(data) {
            const image = new Image();
            image.src = `data:image/png;base64,${data}`;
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
          const a = await pixels(original),
            b = await pixels(migrated);
          if (a.width !== b.width || a.height !== b.height)
            return {
              dimensionsMatch: false,
              originalSize: [a.width, a.height],
              migratedSize: [b.width, b.height],
            };
          let changedPixels = 0;
          for (let i = 0; i < a.data.length; i += 4)
            if (
              Math.max(
                Math.abs(a.data[i] - b.data[i]),
                Math.abs(a.data[i + 1] - b.data[i + 1]),
                Math.abs(a.data[i + 2] - b.data[i + 2]),
              ) > 16
            )
              changedPixels++;
          return {
            dimensionsMatch: true,
            width: a.width,
            height: a.height,
            changedPixels,
            changedFraction: changedPixels / (a.width * a.height),
          };
        },
        {
          original: original.toString("base64"),
          migrated: migrated.toString("base64"),
        },
      );
      comparisons.push({ scope, file, ...result });
    }
  }
  const summary = {
    captures: comparisons.length,
    matchingDimensions: comparisons.filter((c) => c.dimensionsMatch).length,
    exactAtThreshold: comparisons.filter((c) => c.changedPixels === 0).length,
  };
  await writeFile(
    "docs/migration/evidence/phase3/pixel-comparison.json",
    JSON.stringify(
      {
        comparedAt: new Date().toISOString(),
        method:
          "Absolute RGB difference greater than 16 in any channel; raw PNG captures without masking or time normalization",
        summary,
        comparisons,
        note: "Dates, fixture IDs/slugs and initial creation-relative content differ. The original desktop/mobile empty-state captures show loading skeletons. This raw comparison is scoped evidence, not full parity certification.",
      },
      null,
      2,
    ) + "\n",
  );
  console.log(JSON.stringify(summary));
} finally {
  await browser.close();
}
