import { build } from "esbuild";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
await build({
  entryPoints: { app: "src/main.jsx" },
  outdir: "dist",
  bundle: true,
  format: "esm",
  target: "es2022",
  minify: true,
  jsx: "automatic",
  splitting: true,
  chunkNames: "[name]",
  legalComments: "eof",
});
writeFileSync("studio23.html", readFileSync("index.html"));
const files = [
  "index.html",
  "studio23.html",
  "manifest.webmanifest",
  "icon-ocean-192.png",
  "icon-ocean-512.png",
  "src/style.css",
  "cloud-config.js",
  "notifications.js",
  ...["dist", "assets"].flatMap((dir) =>
    readdirSync(dir, { recursive: true })
      .filter((f) => /\.(js|jpg|svg|png|woff2)$/.test(f))
      .map((f) => dir + "/" + f),
  ),
];
const version = createHash("sha256");
for (const f of files) version.update(readFileSync(f));
writeFileSync(
  "sw.js",
  'const CACHE="nutriprep-pwa-v23-' +
    version.digest("hex").slice(0, 12) +
    '";\nconst FILES=' +
    JSON.stringify(files) +
    ";\n" +
    readFileSync("src/worker.js", "utf8"),
);
