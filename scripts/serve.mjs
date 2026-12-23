// Локальный просмотр собранного сайта: npm run preview → http://localhost:4173
import { createServer } from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { loadConfig } from "../src/config.mjs";

const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2",
  ".xml": "application/xml; charset=utf-8", ".txt": "text/plain; charset=utf-8",
};

export function createPreviewServer(distDir) {
return createServer((req, res) => {
  // Локальный просмотр всегда показывает последнюю собранную версию.
  res.setHeader("Cache-Control", "no-store");
  let url;
  try { url = decodeURIComponent(new URL(req.url, "http://x").pathname); }
  catch { return res.writeHead(400).end("Bad request"); }
  let file = normalize(join(distDir, url));
  if (file !== resolve(distDir) && !file.startsWith(resolve(distDir) + sep)) return res.writeHead(403).end();
  try {
    if (statSync(file).isDirectory()) {
      if (!url.endsWith("/")) {
        const target = new URL(req.url, "http://x");
        return res.writeHead(308, { location: `${target.pathname}/${target.search}` }).end();
      }
      file = join(file, "index.html");
    }
  }
  catch (error) { if (error.code !== "ENOENT") return res.writeHead(503).end("Temporarily unavailable"); }
  if (!existsSync(file)) {
    const fallback = join(distDir, "404.html");
    if (!existsSync(fallback)) return res.writeHead(503, { "Retry-After": "1" }).end("Site is rebuilding");
    res.writeHead(404, { "content-type": TYPES[".html"] });
    return createReadStream(fallback).on("error", () => res.end()).pipe(res);
  }
  res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream" });
  createReadStream(file).on("error", () => res.end()).pipe(res);
});
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const { distDir } = loadConfig();
  const server = createPreviewServer(distDir);
  server.listen(Number(process.env.PORT || 4173), () => console.log(`Сайт: http://localhost:${server.address().port}/`));
}
