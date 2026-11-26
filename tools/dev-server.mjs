/* Local preview: node tools/dev-server.mjs  →  http://localhost:8811
   Serves the files and runs netlify/functions/api.mjs with an in-memory store (data is lost on exit). */
import http from "node:http";
import { readFile } from "node:fs/promises";
import { join, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = join(fileURLToPath(import.meta.url), "../..");
const memStore = () => { const mem = new Map(); return {
  async get(k) { return mem.has(k) ? JSON.parse(mem.get(k)) : null; },
  async setJSON(k, v) { mem.set(k, JSON.stringify(v)); },
  async delete(k) { mem.delete(k); },
  async list({ prefix = "" } = {}) { return { blobs: [...mem.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key })) }; }
}; };
globalThis.__NAV_DB = memStore();          /* teacher data */
globalThis.__NAV_BOTDB = memStore();       /* Telegram students (netlify/lib/bot.mjs) */
const api = (await import("../netlify/functions/api.mjs")).default;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".json": "application/json", ".pdf": "application/pdf", ".mp3": "audio/mpeg", ".webmanifest": "application/manifest+json" };
const PORT = +(process.env.PORT || 8811);
http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname.startsWith("/api/")) {
    const chunks = []; for await (const c of req) chunks.push(c);
    const r = await api(new Request(url, { method: req.method, headers: req.headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks) }));
    res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer())); return;
  }
  let p = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
  if (p.endsWith("/")) p += "index.html";
  try { const b = await readFile(join(ROOT, p)); res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }); res.end(b); }
  catch (e) { res.writeHead(404); res.end("not found"); }
}).listen(PORT, () => console.log("http://localhost:" + PORT));
