import { build } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";

const result = await build({
  entryPoints: { app: "src/main.jsx", importWorker: "src/importWorker.js" },
  outdir: "dist",
  bundle: true,
  format: "esm",
  target: "es2022",
  minify: true,
  jsx: "automatic",
  splitting: true,
  chunkNames: "[name]",
  legalComments: "eof",
  metafile: true,
});
writeFileSync("studio23.html", readFileSync("index.html"));
const assets = readdirSync("assets", { recursive: true })
  .map((path) => "assets/" + path.replaceAll("\\", "/"))
  .sort();
const files = [
  "index.html",
  "studio23.html",
  "manifest.webmanifest",
  "src/style.css",
  "cloud-config.js",
  "notifications.js",
  ...Object.keys(result.metafile.outputs).sort(),
  ...assets.filter((path) => /\.(jpg|svg|png|woff2)$/.test(path)),
];
const worker = readFileSync("src/worker.js", "utf8");
const version = createHash("sha256").update(worker);
for (const f of files) version.update(f).update(readFileSync(f));
writeFileSync(
  "sw.js",
  'const CACHE="nutriprep-pwa-v23-' +
    version.digest("hex").slice(0, 12) +
    '";\nconst FILES=' +
    JSON.stringify(files) +
    ";\n" +
    worker,
);

if (process.argv.includes("--release")) {
  // Package the public app only. Video is streamed on demand, outside the shell cache.
  const release = [
    ...files,
    "sw.js",
    ".nojekyll",
    "health-import-example.csv",
    "assets/credits.txt",
    "assets/exercise-LICENSE.txt",
    "assets/inter-LICENSE.txt",
    "assets/videos/CREDITS.md",
    ...assets.filter((path) => /^assets\/videos\/[\w-]+\.mp4$/.test(path)),
  ];
  const archive = execFileSync("zip", ["-q", "-X", "-", ...release], {
    maxBuffer: 100 * 1024 * 1024,
  });
  mkdirSync("release", { recursive: true });
  writeFileSync("release/NutriPrep-V23.zip", archive);
  console.log(
    "Built release/NutriPrep-V23.zip with " + release.length + " public files.",
  );
}
