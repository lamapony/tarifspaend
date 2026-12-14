#!/usr/bin/env node
// Minimal static server for out/ (used by e2e tests and Lighthouse; mirrors a static host incl. gzip). Usage: node scripts/serve-out.mjs [port]
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "out");
const PORT = Number(process.argv[2] ?? 3100);
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".txt": "text/plain", ".xml": "application/xml",
  ".woff2": "font/woff2",
};

// Path rules from public/_headers (the same file Cloudflare Pages reads). Host rules (https://...) are skipped.
function loadHeaderRules() {
  const rules = [];
  let current = null;
  let text = "";
  try {
    text = readFileSync(path.join(ROOT, "_headers"), "utf8");
  } catch {
    return rules;
  }
  for (const line of text.split("\n")) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      current = line.startsWith("/") ? { pattern: line.trim(), headers: {} } : null;
      if (current) rules.push(current);
    } else if (current) {
      const i = line.indexOf(":");
      current.headers[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
    }
  }
  return rules;
}
const RULES = loadHeaderRules();
const matches = (pattern, p) =>
  new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`).test(p);
const headersFor = (urlPath) =>
  Object.assign({}, ...RULES.filter((r) => matches(r.pattern, urlPath.split("?")[0])).map((r) => r.headers));

async function resolve(urlPath) {
  const clean = path.normalize(decodeURIComponent(urlPath.split("?")[0])).replace(/^(\.\.[/\\])+/, "");
  for (const candidate of [clean, `${clean}.html`, path.join(clean, "index.html")]) {
    const file = path.join(ROOT, candidate);
    if (!file.startsWith(ROOT)) return null;
    try {
      if ((await stat(file)).isFile()) return file;
    } catch {}
  }
  return null;
}

createServer(async (req, res) => {
  // Everything inside one try: a malformed URL (e.g. "/%E0%A4%A") makes decodeURIComponent throw, which must answer
  // 400, not crash the server with an unhandled rejection.
  try {
    let file;
    try {
      file = await resolve(req.url ?? "/");
    } catch {
      res.writeHead(400, { "content-type": "text/plain" }).end("Bad request");
      return;
    }
    const target = file ?? path.join(ROOT, "404.html");
    let body = await readFile(target);
    const type = TYPES[path.extname(target)] ?? "application/octet-stream";
    const headers = { ...headersFor(req.url ?? "/"), "content-type": type };
    // Compress text like Cloudflare Pages does, so local Lighthouse numbers are realistic.
    if (/text|javascript|json|xml|svg/.test(type) && /gzip/.test(req.headers["accept-encoding"] ?? "")) {
      body = gzipSync(body);
      headers["content-encoding"] = "gzip";
    }
    res.writeHead(file ? 200 : 404, headers);
    res.end(body);
  } catch {
    if (!res.headersSent) res.writeHead(404).end("Not found");
  }
}).listen(PORT, () => console.log(`Serving out/ on http://localhost:${PORT}`));
