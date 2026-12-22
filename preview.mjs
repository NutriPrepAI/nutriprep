import * as http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { extname } from "node:path";
import { runInNewContext } from "node:vm";
const config = {};
runInNewContext(await readFile("cloud-config.js", "utf8"), { window: config });
const { url, key } = config.NP_CONFIG;
// Hosted previews can require HTTPS_PROXY for outbound requests to Supabase.
// Keep Node's certificate checks and NO_PROXY exclusions intact.
http.setGlobalProxyFromEnv?.();
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".mp4": "video/mp4",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
};
const port = Number(process.env.PORT || 3000);
// Only an explicitly configured test build is downloadable in this preview.
const apk = process.env.NP_ANDROID_APK;
const apkSize = apk ? (await stat(apk)).size : 0;
const { createServer } = http;
createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");
  function send(code, text, type = "application/json") {
    res.writeHead(code, { "Content-Type": type });
    res.end(text);
  }
  const path =
    new URL(req.url, "http://localhost").pathname.slice(1) || "index.html";
  if (
    path === "NutriPrep-Android.apk" &&
    apkSize &&
    ["GET", "HEAD"].includes(req.method)
  ) {
    try {
      const { size } = await stat(apk);
      res.writeHead(200, {
        "Content-Type": "application/vnd.android.package-archive",
        "Content-Disposition": 'attachment; filename="NutriPrep-Android.apk"',
        "Content-Length": size,
      });
      if (req.method === "HEAD") return res.end();
      const stream = createReadStream(apk);
      res.on("close", () => stream.destroy());
      stream.on("error", () => res.destroy());
      stream.pipe(res);
      return;
    } catch {
      return send(404, "{}");
    }
  }
  if (
    ["food-scan", "food-text", "fitness-coach", "send-push"].includes(path) &&
    req.method === "POST"
  ) {
    if (
      !req.headers.authorization?.startsWith("Bearer ") ||
      req.headers["content-type"] !== "application/json" ||
      req.headers["sec-fetch-site"] === "cross-site"
    )
      return send(401, '{"error":"Sign in required"}');
    try {
      let body = "",
        limit = path === "food-scan" ? 7000000 : 24000;
      req.setEncoding("utf8");
      for await (const chunk of req) {
        body += chunk;
        if (body.length > limit)
          return send(413, '{"error":"Request too large"}');
      }
      const r = await fetch(url + "/functions/v1/" + path, {
        method: "POST",
        redirect: "error",
        headers: {
          "Content-Type": "application/json",
          authorization: req.headers.authorization,
          apikey: key,
        },
        body,
        signal: AbortSignal.timeout(55000),
      });
      return send(r.status, await r.text());
    } catch {
      return send(502, '{"error":"Unable to reach Supabase."}');
    }
  }
  if (
    !/^(?:(?:assets(?:\/(?:exercises|videos))?|dist)\/[\w.-]+|src\/style.css|(?:studio23|index)\.html|manifest.webmanifest|icon-ocean-(?:192|512)\.png|(?:cloud-config|notifications|sw)\.js)$/.test(
      path,
    ) ||
    !types[extname(path)]
  )
    return send(404, "{}");
  try {
    let file = await readFile(path);
    if (path.endsWith(".mp4")) {
      // Browsers probe video headers and seek with single byte ranges.
      const size = file.length;
      res.setHeader("Accept-Ranges", "bytes");
      res.setHeader("Cache-Control", "private, max-age=86400");
      const range = req.headers.range;
      if (range) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(range);
        const start = match?.[1]
          ? Number(match[1])
          : Math.max(0, size - Number(match?.[2]));
        const end =
          match?.[1] && match[2]
            ? Math.min(size - 1, Number(match[2]))
            : size - 1;
        if (!match || start > end) {
          res.setHeader("Content-Range", "bytes */" + size);
          return send(416, "");
        }
        res.setHeader("Content-Range", `bytes ${start}-${end}/${size}`);
        file = file.subarray(start, end + 1);
      }
      res.setHeader("Content-Length", file.length);
      return send(range ? 206 : 200, file, types[".mp4"]);
    }
    if (path.endsWith(".html"))
      file = file
        .toString()
        .replace(
          "<!-- preview-config -->",
          `<script>window.NP_PREVIEW=true;window.NP_APK_SIZE=${apkSize}</script>`,
        );
    send(200, file, types[extname(path)]);
  } catch {
    send(404, "{}");
  }
}).listen(port, "0.0.0.0", () =>
  console.log("NutriPrep preview on port " + port),
);
