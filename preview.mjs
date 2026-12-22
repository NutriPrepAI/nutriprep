import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { runInNewContext } from "node:vm";
const config = {};
runInNewContext(await readFile("cloud-config.js", "utf8"), { window: config });
const { url, key } = config.NP_CONFIG;
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
};
const port = Number(process.env.PORT || 3000);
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
    ["food-scan", "fitness-coach", "send-push"].includes(path) &&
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
    !/^(?:(?:assets(?:\/exercises)?|dist)\/[\w.-]+|src\/style.css|(?:studio23|index)\.html|manifest.webmanifest|icon-ocean-(?:192|512)\.png|(?:cloud-config|notifications|sw)\.js)$/.test(
      path,
    ) ||
    !types[extname(path)]
  )
    return send(404, "{}");
  try {
    let file = await readFile(path);
    if (path.endsWith(".html"))
      file = file
        .toString()
        .replace(
          "<!-- preview-config -->",
          "<script>window.NP_PREVIEW=true</script>",
        );
    send(200, file, types[extname(path)]);
  } catch {
    send(404, "{}");
  }
}).listen(port, "0.0.0.0", () =>
  console.log("NutriPrep preview on port " + port),
);
