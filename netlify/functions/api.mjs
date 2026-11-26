/* Teacher API: password sign-in, the teacher's data (students, groups, payments, attendance, notes),
   the shared room plan, and which lessons are open for students.
   Storage: one Netlify Blobs store "navclass".
     meta/auth        { salt, hash }   the teacher password (scrypt); set on the first visit to /teacher/
     sessions/<tok>   { t }            signed-in devices (90 days)
     data/main        { v, t, ... }    everything on the dashboard (only the teacher can read it)
     data/room        { v, t, ... }    the room plan (anyone with the link can read it: no student data)
     meta/open        { keys: [] }     lessons open for students ("1", "2", …)
   Telegram (@dilnuraedubot, student sign-in, homework, the bot's teacher panel): netlify/lib/bot.mjs.
   Forgot the password? Set the environment variable RESET_PASSWORD=yes on Netlify, open /teacher/,
   choose a new password, then remove the variable. */
import { getStore } from "@netlify/blobs";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { botRoute } from "../lib/bot.mjs";

const env = k => (globalThis.Netlify && Netlify.env.get(k)) || (globalThis.process && process.env[k]) || "";
const db = () => globalThis.__NAV_DB || getStore({ name: "navclass", consistency: "strong" });
const get = async k => { try { return await db().get(k, { type: "json" }); } catch (e) { return null; } };
const put = (k, v) => db().setJSON(k, v);
const del = k => db().delete(k);
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const DAY = 864e5, SESSION_DAYS = 90;

const hash = (pw, salt) => scryptSync(String(pw), salt, 32).toString("hex");
const same = (a, b) => { const x = Buffer.from(a, "hex"), y = Buffer.from(b, "hex"); return x.length === y.length && timingSafeEqual(x, y); };
async function newSession() { const tok = randomBytes(24).toString("hex"); await put("sessions/" + tok, { t: Date.now() }); return tok; }
async function signedIn(req) {
  const tok = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!/^[0-9a-f]{48}$/.test(tok)) return null;
  const s = await get("sessions/" + tok);
  if (!s || Date.now() - s.t > SESSION_DAYS * DAY) return null;
  return tok;
}
const okPassword = pw => typeof pw === "string" && pw.length >= 6 && pw.length <= 200;
/* a document saved by the dashboard: refuse an older copy so two devices never overwrite each other */
async function save(key, doc, base) {
  const cur = (await get(key)) || { v: 0 };
  if (base != null && Number(base) !== Number(cur.v || 0)) return json({ conflict: true, doc: cur }, 409);
  const next = Object.assign({}, doc, { v: (cur.v || 0) + 1, t: Date.now() });
  const size = JSON.stringify(next).length;
  if (size > 4e6) return json({ error: "Too much data to save." }, 413);
  await put(key, next);
  return json({ ok: true, v: next.v, t: next.t });
}

export default async (req, context) => {
  const url = new URL(req.url), path = url.pathname.replace(/^\/api/, "").replace(/\/$/, "") || "/", method = req.method;
  const body = async () => { try { return await req.json(); } catch (e) { return {}; } };
  try {
    const fromBot = await botRoute(req, context, path, async () => !!(await signedIn(req)));
    if (fromBot) return fromBot;
    /* ---- public ---- */
    if (path === "/open" && method === "GET") return json({ open: (((await get("meta/open")) || {}).keys) || [] });
    if (path === "/room" && method === "GET") { const r = await get("data/room"); return json({ room: r || null }); }
    if (path === "/status") {
      const a = await get("meta/auth");
      return json({ ok: true, hasPassword: !!a && env("RESET_PASSWORD") !== "yes" });
    }
    if (path === "/setup" && method === "POST") {
      const a = await get("meta/auth"), b = await body();
      if (a && env("RESET_PASSWORD") !== "yes") return json({ error: "The password is already set." }, 403);
      if (!okPassword(b.password)) return json({ error: "Use at least 6 letters or numbers." }, 400);
      const salt = randomBytes(16).toString("hex");
      await put("meta/auth", { salt, hash: hash(b.password, salt), t: Date.now() });
      return json({ token: await newSession() });
    }
    if (path === "/login" && method === "POST") {
      const a = await get("meta/auth"), b = await body();
      if (!a) return json({ error: "No password yet. Choose one first.", setup: true }, 400);
      await new Promise(r => setTimeout(r, 300));             /* slow down guessing */
      if (typeof b.password !== "string" || !same(hash(b.password, a.salt), a.hash)) return json({ error: "Wrong password. Try again." }, 403);
      return json({ token: await newSession() });
    }

    /* ---- teacher only ---- */
    const tok = await signedIn(req);
    if (!tok) return json({ error: "Please sign in again." }, 401);
    if (path === "/logout" && method === "POST") { await del("sessions/" + tok); return json({ ok: true }); }
    if (path === "/password" && method === "POST") {
      const a = await get("meta/auth"), b = await body();
      if (!a || typeof b.old !== "string" || !same(hash(b.old, a.salt), a.hash)) return json({ error: "The old password is wrong." }, 403);
      if (!okPassword(b.password)) return json({ error: "Use at least 6 letters or numbers." }, 400);
      const salt = randomBytes(16).toString("hex");
      await put("meta/auth", { salt, hash: hash(b.password, salt), t: Date.now() });
      return json({ ok: true });
    }
    if (path === "/data" && method === "GET") {
      const [data, room, open] = await Promise.all([get("data/main"), get("data/room"), get("meta/open")]);
      return json({ data: data || null, room: room || null, open: (open && open.keys) || [] });
    }
    if (path === "/data" && method === "PUT") { const b = await body(); if (!b.doc || typeof b.doc !== "object") return json({ error: "Nothing to save." }, 400); return save("data/main", b.doc, b.base); }
    if (path === "/room" && method === "PUT") { const b = await body(); if (!b.doc || typeof b.doc !== "object") return json({ error: "Nothing to save." }, 400); return save("data/room", b.doc, b.base); }
    if (path === "/open" && method === "POST") {
      const b = await body(), keys = Array.isArray(b.keys) ? [...new Set(b.keys.map(String).filter(k => /^[0-9a-z]{1,8}$/i.test(k)))] : null;
      if (!keys) return json({ error: "keys must be a list." }, 400);
      await put("meta/open", { keys, t: Date.now() });
      return json({ open: keys });
    }
    return json({ error: "Not found." }, 404);
  } catch (e) {
    console.error(e);
    return json({ error: "Server error. Try again." }, 500);
  }
};

export const config = { path: "/api/*" };
