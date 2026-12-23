import { messages } from "./src/goals.js";
import { build } from "esbuild";
import { dirname } from "node:path";
import {
  mkdirSync,
  rmSync,
  copyFileSync,
  readFileSync,
  writeFileSync,
  readdirSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";

const result = await build({
  entryPoints: {
    app: "src/main.jsx",
    importWorker: "src/importWorker.js",
    maps: "node_modules/leaflet/dist/leaflet.css",
  },
  loader: { ".png": "dataurl" },
  banner: {
    css:
      "/*! " +
      readFileSync("node_modules/leaflet/LICENSE", "utf8").replaceAll(
        "\r",
        "",
      ) +
      " */",
  },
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
const worker = readFileSync("src/worker.js", "utf8").replace(
  "/*daily-rotation*/ []",
  JSON.stringify(messages),
);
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

if (process.argv.includes("--release") || process.argv.includes("--mobile")) {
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
  if (process.argv.includes("--mobile")) {
    const target = "widgets/android/app/src/main/assets/www";
    // Clean only generated assets. Never package the repo, credentials or preview proxy.
    rmSync(target, { recursive: true, force: true });
    for (const path of release) {
      if (
        [
          ".nojekyll",
          "studio23.html",
          "manifest.webmanifest",
          "sw.js",
        ].includes(path)
      )
        continue;
      const out = target + "/" + path;
      mkdirSync(dirname(out), { recursive: true });
      if (path === "index.html") {
        const html = readFileSync(path, "utf8")
          .replace('<link rel="manifest" href="./manifest.webmanifest" />', "")
          .replace(
            "<!-- preview-config -->",
            '<script src="./platform.js"></script>',
          )
          .replace(
            "<head>",
            `<head><meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; img-src 'self' data: blob: https://tile.openstreetmap.org; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' https://ufugramwiamgoupgnqbn.supabase.co https://world.openfoodfacts.org; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'">`,
          );
        writeFileSync(out, html);
        writeFileSync(target + "/platform.js", 'window.NP_NATIVE="android";');
      } else copyFileSync(path, out);
    }
    console.log("Bundled Android app at " + target);
  }
  if (process.argv.includes("--release")) {
    const archive = execFileSync("zip", ["-q", "-X", "-", ...release], {
      maxBuffer: 100 * 1024 * 1024,
    });
    mkdirSync("release", { recursive: true });
    writeFileSync("release/NutriPrep-V23.zip", archive);
    console.log(
      "Built release/NutriPrep-V23.zip with " +
        release.length +
        " public files.",
    );
  }
}
