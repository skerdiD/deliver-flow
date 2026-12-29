import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { renderPublic } from "../frontend/.prerender/prerender.js";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const shell = await readFile("frontend/dist/index.html", "utf8");
await writeFile(
  "frontend/dist/app.html",
  shell.replace(
    "</head>",
    '<title data-prerender>DeliverFlow</title><meta data-prerender name="robots" content="noindex, nofollow"></head>',
  ),
);
const pages = [
  [
    "/",
    "Client delivery, made clear",
    "DeliverFlow keeps projects, milestones, files, feedback, approvals, and payments connected in one shared client-delivery workspace.",
  ],
  ["/login", "Sign in"],
  ["/signup", "Create workspace"],
];
for (const [
  path,
  title,
  description = "A client portal and Owner Dashboard for project delivery, updates, approvals, and files.",
] of pages) {
  const html = shell
    .replace(
      "</head>",
      `<title data-prerender>${title} | DeliverFlow</title><meta data-prerender name="description" content="${description}"></head>`,
    )
    .replace(
      '<div id="root"></div>',
      `<div id="root">${renderPublic(path)}</div>`,
    );
  const directory = `frontend/dist${path === "/" ? "" : path}`;
  await mkdir(directory, { recursive: true });
  await writeFile(`${directory}/index.html`, html);
}
await writeFile(
  "frontend/dist/404.html",
  shell
    .replace(
      "</head>",
      '<title data-prerender>DeliverFlow</title><meta data-prerender name="robots" content="noindex"></head>',
    )
    .replace(
      '<div id="root"></div>',
      `<div id="root">${renderPublic("/404")}</div>`,
    ),
);
console.log(
  "Prerendered /, /login, /signup and the 404 fallback with original content and metadata.",
);
