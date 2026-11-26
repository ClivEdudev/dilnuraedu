/* Telegram bot (@dilnuraedubot) and student accounts, the same way clivedu.me works:
   students sign in on the website with Telegram, their points sync between phones, homework and
   messages from the teacher arrive in Telegram, they can quiz themselves, and anything they write
   to the bot goes to the teacher with a Reply button. The teacher has a panel in the bot.

   Storage: its own Netlify Blobs store "navbot" (so student sign-ins can never open the dashboard).
     users/<tgId>      Telegram profile + display name, group, notify flag, lastSeen
     progress/<tgId>   points, picks, awarded, settings, mistakes, games, days (points per day)
     sessions/<token>  { uid, t }   a student's (or the teacher's) Telegram sign-in on the website
     logins/<code>     { t } → { t, token, uid } once the student pressed START in the bot
     tlinks/<code>     { t }        "Connect my Telegram" from the dashboard (teacher only)
     meta/teacher      { uid, name, username }   the teacher's Telegram account
     meta/homework     [ { id, t, text, to, file? } ]   file.id = Telegram file_id
     meta/webhook      { url, v }
     meta/tstate       the teacher's bot conversation state (what the next message is for)
     meta/quizzes      [ quiz ids ]
     quizzes/<id>      { id, t, title, to, items, sent: [uid], res: { uid: {...} } }
     runs/<tgId>       the quiz a student is answering now
     polls/<pollId>    { uid, qz, i }
   From the main store "navclass" it reads data/main (groups, and which student is which Telegram account)
   and reads/writes meta/open (lessons open for students), so the bot and the dashboard agree.
   The bot token lives only in the TELEGRAM_BOT_TOKEN environment variable. */
import { getStore } from "@netlify/blobs";
import { createHmac, randomBytes } from "node:crypto";

const env = k => (globalThis.Netlify && Netlify.env.get(k)) || (globalThis.process && process.env[k]) || "";
const TOKEN = () => env("TELEGRAM_BOT_TOKEN");
const BOT_NAME = () => (env("TELEGRAM_BOT_USERNAME") || "dilnuraedubot").replace(/^@/, "");
const NAME = () => env("SITE_NAME") || "Dilnura Edu";
const db = () => globalThis.__NAV_BOTDB || getStore({ name: "navbot", consistency: "strong" });
const main = () => globalThis.__NAV_DB || getStore({ name: "navclass", consistency: "strong" });
const tg = (method, body) => (globalThis.__NAV_TG || defaultTg)(method, body);
async function defaultTg(method, body) {
  const r = await fetch(`https://api.telegram.org/bot${TOKEN()}/${method}`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body || {})
  });
  return r.json().catch(() => ({ ok: false }));
}
async function tgUpload(method, fields, file, fileField) {
  if (globalThis.__NAV_TGUP) return globalThis.__NAV_TGUP(method, fields, file);
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.append(k, typeof v === "string" ? v : JSON.stringify(v));
  f.append(fileField, file, file.name || "file");
  const r = await fetch(`https://api.telegram.org/bot${TOKEN()}/${method}`, { method: "POST", body: f });
  return r.json().catch(() => ({ ok: false }));
}
const MAX_FILE = 5 * 1024 * 1024;          /* Netlify functions take about 6 MB per request */

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const rid = n => randomBytes(n).toString("hex");
const esc = s => String(s == null ? "" : s).replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
const day = (t = Date.now()) => new Date(t + 5 * 3600e3).toISOString().slice(0, 10);        /* Tashkent date */
const get = async k => { try { return await db().get(k, { type: "json" }); } catch (e) { return null; } };
const put = (k, v) => db().setJSON(k, v);
const del = k => Promise.resolve(db().delete(k)).catch(() => {});
const mget = async k => { try { return await main().get(k, { type: "json" }); } catch (e) { return null; } };
const SESSION_DAYS = 180, LOGIN_MIN = 15;

/* ---------- progress merging (same rules on every device) ---------- */
const PREF = ["clv-picks-", "clv-awarded-"];
const PLAIN = ["clv-points", "clv-settings", "clv-name", "clv-mistakes", "clv-games", "clv-daily"];
const tracked = k => PLAIN.includes(k) || PREF.some(p => k.startsWith(p) && k.length < 80);
const byId = (a, b, cap) => {
  const m = new Map();
  [...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])].forEach(x => {
    if (!x || typeof x !== "object" || !x.id) return;
    const o = m.get(x.id); m.set(x.id, o ? Object.assign({}, o, x, { fx: o.fx || x.fx }) : x);
  });
  return [...m.values()].sort((x, y) => (x.t || 0) - (y.t || 0)).slice(-cap);
};
function mergeKey(k, a, b) {
  if (b === undefined) return a;
  if (a === undefined || a === null) a = undefined;
  if (k === "clv-points") {
    const o = Object.assign({}, a || {});
    for (const [l, v] of Object.entries(b || {})) if (typeof v === "number" && v >= 0 && v < 1e5) o[l] = Math.max(o[l] || 0, v);
    return o;
  }
  if (k.startsWith("clv-picks-")) return Object.assign({}, a || {}, b || {});
  if (k.startsWith("clv-awarded-")) return [...new Set([...(a || []), ...(Array.isArray(b) ? b : [])])].slice(0, 500);
  if (k === "clv-mistakes") return byId(a, b, 200);
  if (k === "clv-games") return byId(a, b, 100);
  if (k === "clv-daily") {
    const o = Object.assign({}, a || {}, (b && typeof b === "object") ? b : {});
    return Object.fromEntries(Object.entries(o).filter(([d]) => /^\d{4}-\d\d-\d\d$/.test(d)).sort().slice(-120));
  }
  return b;                                                    /* settings, name: newest wins */
}
const total = d => Object.values((d && d["clv-points"]) || {}).reduce((s, v) => s + (+v || 0), 0);
function mergeProgress(p, incoming) {
  p = p || { data: {}, days: {} };
  p.data = p.data || {}; p.days = p.days || {};
  const before = total(p.data);
  for (const [k, v] of Object.entries(incoming || {})) if (tracked(k)) p.data[k] = mergeKey(k, p.data[k], v);
  const gain = total(p.data) - before;
  if (gain > 0) { const d = day(); p.days[d] = (p.days[d] || 0) + gain; }
  if (JSON.stringify(p).length > 400000) p.data["clv-mistakes"] = (p.data["clv-mistakes"] || []).slice(-60);
  return p;
}
function streak(days) {
  let n = 0, t = Date.now();
  if (!days[day(t)]) t -= 864e5;
  while (days[day(t)]) { n++; t -= 864e5; }
  return n;
}
const AV = /^[gb]\d\d$/;

/* ---------- groups come from the dashboard (data/main) ---------- */
let CLASS = { groups: [], byTg: {} };
async function loadClass() {
  const d = (await mget("data/main")) || {};
  const groups = (d.groups || []).filter(g => g && g.id).map(g => ({ id: String(g.id), name: String(g.name || "Group") }));
  const byTg = {};
  (d.students || []).forEach(s => { if (s && s.tg && s.active !== false) byTg[String(s.tg)] = { sid: s.id, gid: s.gid || "", name: s.name || "" }; });
  CLASS = { groups, byTg };
  return CLASS;
}
const gname = g => (CLASS.groups.find(x => x.id === g) || {}).name || "no group";
/* a student's group: what they chose themselves, else the group of the dashboard student they are linked to */
const groupOf = u => (u.group && CLASS.groups.some(g => g.id === u.group)) ? u.group : ((CLASS.byTg[String(u.id)] || {}).gid || "");
const toLabel = to => to === "all" ? "everyone" : to === "one" ? "one student" : gname(String(to).replace(/^group:/, ""));
const inTarget = (to, g) => to === "all" || "group:" + (g || "") === to;
const target = x => x === "all" ? "all" : CLASS.groups.some(g => g.id === x) ? "group:" + x : null;

function summary(user, p) {
  const d = (p && p.data) || {}, pts = d["clv-points"] || {};
  const mistakes = (d["clv-mistakes"] || []).filter(m => !m.fx);
  const games = d["clv-games"] || [];
  const g = groupOf(user), link = CLASS.byTg[String(user.id)];
  return {
    id: user.id, name: user.name || user.first || "Student", username: user.username || "", group: g, groupName: g ? gname(g) : "",
    sid: link ? link.sid : "", avatar: AV.test(user.avatar || "") ? user.avatar : "",
    quizzes: (user.quizzes || []).length, lastQuiz: (user.quizzes || []).slice(-1)[0] || null,
    lastSeen: user.lastSeen || 0, joined: user.joined || 0, notify: user.notify !== false,
    points: total(d), today: ((p && p.days) || {})[day()] || 0, lessons: Object.keys(pts).filter(l => pts[l] > 0).length,
    perLesson: pts, open: mistakes.length, streak: streak((p && p.days) || {}), games: games.length,
    bestGame: games.reduce((b, x) => Math.max(b, x.score || 0), 0)
  };
}

/* ---------- auth ---------- */
async function who(req) {
  const h = req.headers.get("authorization") || "";
  const tok = h.startsWith("Bearer ") ? h.slice(7).trim() : "";
  if (!/^[a-f0-9]{48}$/.test(tok)) return null;
  const s = await get("sessions/" + tok);
  if (!s || Date.now() - s.t > SESSION_DAYS * 864e5) return null;
  const user = await get("users/" + s.uid);
  if (!user) return null;
  return { tok, uid: String(s.uid), user };
}
async function teacherUid() { const t = await get("meta/teacher"); return t ? String(t.uid) : ""; }
async function isTeacher(uid) { const t = await teacherUid(); return !!t && t === String(uid); }
const pub = (u, teacher) => ({ id: u.id, name: u.name || u.first, first: u.first, username: u.username || "", group: groupOf(u), groupName: groupOf(u) ? gname(groupOf(u)) : "", notify: u.notify !== false, teacher: !!teacher, avatar: AV.test(u.avatar || "") ? u.avatar : "" });

/* ---------- Telegram webhook setup ---------- */
const secret = () => createHmac("sha256", TOKEN()).update("navclass-webhook").digest("hex").slice(0, 48);
const PUBLIC = () => (env("PUBLIC_URL") || "https://dilnuraedu.netlify.app").replace(/\/$/, "");
let INTERNAL = "";
function siteUrl(req, context) {
  const u = (context && context.site && context.site.url) || new URL(req.url).origin;
  return (/^http:\/\/(localhost|127\.)/.test(u) ? u : u.replace(/^http:\/\//, "https://")).replace(/\/$/, "");
}
const HOOK_V = 1;
async function ensureWebhook(req, context, force) {
  if (!TOKEN()) return { ok: false, why: "no token" };
  const prod = !context || !context.deploy || !context.deploy.context || context.deploy.context === "production";
  if (!prod) return { ok: false, why: "not production" };
  const url = siteUrl(req, context) + "/api/tg";
  const have = await get("meta/webhook");
  if (!force && have && have.url === url && have.v === HOOK_V) return { ok: true, url };
  const r = await tg("setWebhook", { url, secret_token: secret(), allowed_updates: ["message", "callback_query", "poll_answer"], drop_pending_updates: false });
  if (r && r.ok) {
    await put("meta/webhook", { url, v: HOOK_V, t: Date.now() });
    await tg("setMyCommands", { commands: STUDENT_CMDS() });
    const t = await teacherUid(); if (t) await teacherCommands(t);
  }
  return { ok: !!(r && r.ok), url, why: r && r.description };
}
const STUDENT_CMDS = () => [
  { command: "quiz", description: "Quiz yourself · Test ishlash" },
  { command: "me", description: "My points and progress · Ballarim" },
  { command: "homework", description: "Latest homework · Uy vazifasi" },
  { command: "site", description: `Open ${NAME()} · Saytni ochish` },
  { command: "stop", description: "Pause messages · Xabarlarni to‘xtatish" },
  { command: "help", description: "Help · Yordam" }
];
const teacherCommands = uid => tg("setMyCommands", { scope: { type: "chat", chat_id: Number(uid) }, commands: [
  { command: "panel", description: "Teacher panel: everything in one place" },
  { command: "report", description: "Today's class report" },
  { command: "students", description: "Students and their progress" },
  { command: "quiz", description: "Send a quiz to the class" },
  { command: "cancel", description: "Cancel what I'm doing" }
] });

/* ---------- bot ---------- */
const kb = (text, url) => ({ inline_keyboard: [[{ text, url }]] });
const say = (chat, text, extra) => tg("sendMessage", Object.assign({ chat_id: chat, text, parse_mode: "HTML", disable_web_page_preview: true }, extra || {}));
async function upsertUser(f) {
  const id = String(f.id), old = (await get("users/" + id)) || {};
  const u = Object.assign({ joined: Date.now(), notify: true }, old, {
    id, first: f.first_name || "", last: f.last_name || "", username: f.username || "", lang: f.language_code || "", lastSeen: Date.now()
  });
  if (!u.name) u.name = [f.first_name, f.last_name].filter(Boolean).join(" ").trim() || f.username || "Student";
  await put("users/" + id, u);
  return { u, isNew: !old.id };
}
const hwAll = async () => (await get("meta/homework")) || [];
async function myHomework(u) { return (await hwAll()).filter(h => inTarget(h.to, groupOf(u)) || (h.to === "one" && (h.uids || []).includes(String(u.id)))).slice(-5); }
const KINDS = { document: ["sendDocument", "document"], photo: ["sendPhoto", "photo"], audio: ["sendAudio", "audio"], voice: ["sendVoice", "voice"], video: ["sendVideo", "video"] };
function fileOf(m) {
  if (m.document) return { id: m.document.file_id, name: m.document.file_name || "file", size: m.document.file_size || 0, type: m.document.mime_type || "", kind: "document" };
  if (m.photo && m.photo.length) { const p = m.photo[m.photo.length - 1]; return { id: p.file_id, name: "photo.jpg", size: p.file_size || 0, type: "image/jpeg", kind: "photo" }; }
  if (m.audio) return { id: m.audio.file_id, name: m.audio.file_name || "audio.mp3", size: m.audio.file_size || 0, type: m.audio.mime_type || "audio/mpeg", kind: "audio" };
  if (m.voice) return { id: m.voice.file_id, name: "voice.ogg", size: m.voice.file_size || 0, type: m.voice.mime_type || "audio/ogg", kind: "voice" };
  if (m.video) return { id: m.video.file_id, name: m.video.file_name || "video.mp4", size: m.video.file_size || 0, type: m.video.mime_type || "video/mp4", kind: "video" };
  return null;
}
async function sendHomework(chat, head, h, markup) {
  const text = h.text ? `${head}\n\n${esc(h.text)}` : head;
  const extra = markup ? { reply_markup: markup } : {};
  if (!h.file) return say(chat, text, extra);
  const kind = KINDS[h.file.kind] ? h.file.kind : "document", [method, field] = KINDS[kind];
  if (text.length <= 1000) return tg(method, Object.assign({ chat_id: chat, [field]: h.file.id, caption: text, parse_mode: "HTML" }, extra));
  const r = await say(chat, text, extra);
  if (!r || !r.ok) return r;
  return tg(method, { chat_id: chat, [field]: h.file.id });
}
const openSite = () => kb(`\u{1F4DA} Open ${NAME()}`, PUBLIC() + "/");

async function onUpdate(up) {
  await loadClass();
  if (up && up.callback_query) return onCallback(up.callback_query);
  if (up && up.poll_answer) return onPollAnswer(up.poll_answer, PUBLIC());
  const m = up && up.message;
  if (!m || !m.from || !m.chat || m.chat.type !== "private" || m.from.is_bot) return;
  const text = String(m.text || "").trim(), chat = m.chat.id, site = PUBLIC();
  const [cmd0, arg = ""] = text.split(/\s+/, 2);
  const cmd = cmd0.replace(/@\w+$/, "").toLowerCase();
  if (cmd === "/start" && arg.startsWith("teach_")) {              /* "Connect my Telegram" on the dashboard */
    const code = arg.slice(6);
    const L = /^[a-f0-9]{12}$/.test(code) ? await get("tlinks/" + code) : null;
    if (!L || Date.now() - L.t > LOGIN_MIN * 60e3) return say(chat, "⌛ This link is old. Open the dashboard and press <b>Connect my Telegram</b> again.");
    const { u } = await upsertUser(m.from);
    await put("meta/teacher", { uid: u.id, name: u.name, username: u.username || "", t: Date.now() });
    await put("tlinks/" + code, { t: L.t, done: true, uid: u.id });
    await teacherCommands(u.id);
    await say(chat, `✅ <b>Done, ${esc(u.name)}!</b> This Telegram is now the teacher of ${esc(NAME())}.\n\n• Students’ messages come here, with a Reply button.\n• /panel: homework, messages, quizzes, students, lessons.\n• /report: today’s class report.`);
    return panelHome(chat);
  }
  if (cmd === "/start" && arg.startsWith("login_")) {
    const code = arg.slice(6);
    const L = /^[a-f0-9]{12}$/.test(code) ? await get("logins/" + code) : null;
    if (!L || Date.now() - L.t > LOGIN_MIN * 60e3) return say(chat, "⌛ This sign-in link is old. Go back to the website and tap <b>Sign in with Telegram</b> again.\n\nBu havola eskirgan. Saytga qaytib, qaytadan bosing.");
    const { u, isNew } = await upsertUser(m.from);
    u.notify = true; await put("users/" + u.id, u);
    const token = rid(24);
    await put("sessions/" + token, { uid: u.id, t: Date.now() });
    await put("logins/" + code, { t: L.t, token, uid: u.id });
    await say(chat, `✅ <b>You are signed in, ${esc(u.name)}!</b>\nGo back to the website — it opens by itself.\n\nKirdingiz! Saytga qayting. Ballaringiz endi saqlanadi va uy vazifalari shu yerga keladi.`, { reply_markup: kb(`↩️ Back to ${NAME()}`, site + "/") });
    if (isNew) { const t = await teacherUid(); if (t && t !== u.id) say(t, `\u{1F44B} New student signed in: <b>${esc(u.name)}</b>${u.username ? " @" + esc(u.username) : ""}`, { reply_markup: { inline_keyboard: [[btn("\u{1F464} Profile · choose the group", "p:s:" + u.id)]] } }); }
    return;
  }
  const { u } = await upsertUser(m.from);
  const teacher = await isTeacher(u.id);
  if (teacher) {
    if (cmd === "/cancel") { await setState(null); return panelHome(chat); }
    if (cmd === "/panel" || cmd === "/start" || cmd === "/menu") { await setState(null); return panelHome(chat); }
    if (cmd === "/students") return panelStudents(chat, null, 0);
    if (cmd === "/quiz") return panelQuizTopics(chat, null, site);
    if (cmd === "/report") return sendReport(u.id, site);
    if (!cmd.startsWith("/") || !text) {
      const st = await getState();
      if (st) return teacherInput(m, st);
      return say(chat, "Tap a button to tell me what to do. · /panel", { reply_markup: { inline_keyboard: [[btn("\u{1F39B} Teacher panel", "p:home")]] } });
    }
  }
  if (cmd === "/quiz") return quizMenu(chat, site);
  /* a student wrote to the bot: pass it on to the teacher, who can answer with one tap */
  if (!teacher && !cmd.startsWith("/") && (text || fileOf(m) || m.sticker)) {
    const t = await teacherUid();
    if (t) {
      const g = groupOf(u), who = `${esc(u.name)}${u.username ? " @" + esc(u.username) : ""}${g ? " · " + esc(gname(g)) : ""}`;
      const buttons = { inline_keyboard: [[btn("↩️ Reply", "p:dm:" + u.id), btn("\u{1F464} Profile", "p:s:" + u.id)]] };
      if (text && !m.caption && !fileOf(m)) await say(t, `\u{1F4AC} <b>${who}</b> wrote:\n\n${esc(text.slice(0, 3500))}`, { reply_markup: buttons });
      else { await tg("copyMessage", { chat_id: t, from_chat_id: chat, message_id: m.message_id }); await say(t, `\u{1F4AC} From <b>${who}</b> ↑`, { reply_markup: buttons }); }
      return say(chat, "✓ Sent to your teacher. The answer comes here.\nO‘qituvchingizga yuborildi. Javob shu yerga keladi.");
    }
  }
  if (cmd === "/start") {
    if (u.notify === false) { u.notify = true; await put("users/" + u.id, u); }
    return say(chat, `\u{1F44B} <b>Hello, ${esc(u.name)}!</b> This is the ${esc(NAME())} bot.\n\n• Sign in on the website with Telegram to save your points.\n• Homework from your teacher comes here.\n• /quiz — quiz yourself any time.\n• /me shows your points.\n• Write here and your teacher gets your message.\n\nSalom! Saytga Telegram orqali kiring — ballaringiz saqlanadi, uy vazifalari shu yerga keladi.`, { reply_markup: openSite() });
  }
  if (cmd === "/me") {
    const s = summary(u, await get("progress/" + u.id));
    return say(chat, `⭐ <b>${esc(s.name)}</b>${s.groupName ? " · " + esc(s.groupName) : ""}\nPoints · Ballar: <b>${s.points}</b>\nToday · Bugun: <b>${s.today}</b>\nLessons · Darslar: <b>${s.lessons}</b>\n\u{1F525} Streak · Ketma-ket kunlar: <b>${s.streak}</b>\n\u{1F3AF} Mistakes to fix · Xatolar: <b>${s.open}</b>\n\u{1F3AE} Games: <b>${s.games}</b>`, { reply_markup: kb("\u{1F464} My profile", site + "/me/") });
  }
  if (cmd === "/homework") {
    const hw = await myHomework(u);
    if (!hw.length) return say(chat, "No homework yet. \u{1F389}\nHozircha uy vazifasi yo‘q.");
    const h = hw[hw.length - 1];
    return sendHomework(chat, `\u{1F4DD} <b>Homework · Uy vazifasi</b> (${day(h.t)})`, h, null);
  }
  if (cmd === "/site") return say(chat, `\u{1F4DA} ${esc(NAME())}`, { reply_markup: kb("Open · Ochish", site + "/") });
  if (cmd === "/stop") { u.notify = false; await put("users/" + u.id, u); return say(chat, "\u{1F515} OK, no more messages from me. Send /start to turn them on again.\nXabarlar to‘xtatildi. Qayta yoqish: /start"); }
  return say(chat, `I am the ${esc(NAME())} bot \u{1F916}\n/quiz — quiz yourself · test ishlash\n/me — my points · ballarim\n/homework — homework · uy vazifasi\n/site — open the website\n/stop — pause messages\n\nWrite me a message and your teacher gets it. · Yozing — o‘qituvchingiz oladi.`, { reply_markup: openSite() });
}

/* ---------- teacher ---------- */
async function allStudents() {
  const { blobs } = await db().list({ prefix: "users/" });
  const t = await teacherUid();
  const rows = await Promise.all(blobs.map(async b => {
    const u = await get(b.key); if (!u) return null;
    const p = await get("progress/" + u.id);
    return { u, p, teacher: !!t && t === String(u.id) };
  }));
  return rows.filter(Boolean);
}
function commonMistakes(rows, since = 0) {
  const m = new Map();
  rows.forEach(({ u, p }) => (((p && p.data) || {})["clv-mistakes"] || []).forEach(x => {
    if ((x.t || 0) < since) return;
    const k = (x.l || "") + "|" + (x.q || "") + "|" + (x.c || "");
    const o = m.get(k) || { l: x.l, lt: x.lt || x.l, q: x.q, c: x.c, who: new Set(), wrong: {} };
    o.who.add(u.name || u.first); if (x.a) o.wrong[x.a] = (o.wrong[x.a] || 0) + 1; m.set(k, o);
  }));
  return [...m.values()].map(o => ({ l: o.l, lt: o.lt, q: o.q, c: o.c, n: o.who.size, who: [...o.who].slice(0, 12),
    top: (Object.entries(o.wrong).sort((a, b) => b[1] - a[1])[0] || [])[0] || "" })).sort((a, b) => b.n - a.n).slice(0, 30);
}
async function sendReport(chat, site) {
  const rows = (await allStudents()).filter(r => !r.teacher);
  const today = day(), startToday = Date.parse(today + "T00:00:00+05:00");
  const active = rows.map(r => ({ r, s: summary(r.u, r.p) })).filter(x => x.s.today > 0 || x.s.lastSeen >= startToday).sort((a, b) => b.s.today - a.s.today);
  const quiet = rows.length - active.length;
  const cm = commonMistakes(rows, startToday).slice(0, 5);
  let t = `\u{1F4CA} <b>Class report · ${today}</b>\n\n<b>Active today: ${active.length}</b> of ${rows.length}\n`;
  t += active.slice(0, 30).map((x, i) => `${i + 1}. ${esc(x.s.name)} — ⭐${x.s.today} today (${x.s.points} total)${x.s.open ? ` · ${x.s.open} to fix` : ""}`).join("\n") || "Nobody yet.";
  if (quiet) t += `\n\n\u{1F634} Not active today: ${quiet}`;
  if (cm.length) t += `\n\n<b>Most common mistakes today</b>\n` + cm.map(c => `• ${esc(c.q || c.lt)} → <b>${esc(c.c)}</b> (${c.n} student${c.n > 1 ? "s" : ""}${c.top ? `, said “${esc(c.top)}”` : ""})`).join("\n");
  return say(chat, t.slice(0, 4000), { reply_markup: kb("\u{1F4CA} Open the dashboard", site + "/teacher/#telegram") });
}
async function each(list, fn, n = 8) {
  const out = [];
  for (let i = 0; i < list.length; i += n) out.push(...await Promise.all(list.slice(i, i + n).map(x => fn(x).catch(e => (console.error(e), null)))));
  return out;
}
async function recipients(to) {
  return (await allStudents()).filter(r => !r.teacher && r.u.notify !== false && inTarget(to, groupOf(r.u)));
}
async function broadcast({ text, file, to, isHw, site }) {
  const rows = await recipients(to);
  const head = isHw ? "\u{1F4DD} <b>Homework · Uy vazifasi</b>" : "\u{1F4E2} <b>From your teacher · O‘qituvchidan</b>";
  const item = { id: rid(4), t: Date.now(), text: text || "", to };
  if (file) item.file = file;
  if (isHw) { const hw = await hwAll(); hw.push(item); await put("meta/homework", hw.slice(-50)); }
  let sent = 0; const failed = [];
  await each(rows, async r => {
    const res = await sendHomework(r.u.id, head, item, kb(`\u{1F4DA} Open ${NAME()}`, site + "/"));
    if (res && res.ok) sent++; else failed.push(r.u.name || r.u.first);
  });
  return { sent, failed, of: rows.length, file: !!item.file };
}
async function announce(to, text, button) {
  const rows = await recipients(to); let sent = 0;
  await each(rows, async r => { const x = await say(r.u.id, text, button ? { reply_markup: button } : {}); if (x && x.ok) sent++; });
  return { sent, of: rows.length };
}

/* ---------- the website's own files: lesson plan and question bank ---------- */
let siteCache = null;
async function siteData() {
  const site = INTERNAL || PUBLIC();
  if (siteCache && Date.now() - siteCache.t < 600e3) return siteCache;
  const load = async path => { try { const r = await fetch(site + "/" + path); return r.ok ? await r.text() : ""; } catch (e) { return ""; } };
  const run = (src, w) => { try { new Function("window", "localStorage", "fetch", "location", src)(w, { getItem: () => null, setItem() {} }, undefined, undefined); } catch (e) { console.error("site file", e.message); } return w; };
  const [plan, sets, qb] = await Promise.all([load("lessons/plan.js"), load("lessons/live-sets.js"), load("lessons/qbank.js")]);
  const W = {}; run(plan, W); run(sets, W); run(qb, W);
  const LIVE = W.LIVE_SETS || [], B = W.CLV_QBANK;
  const vocab = [];                                            /* [{ lesson, rows }] */
  if (B) for (const s of LIVE.filter(x => x.path)) {
    const src = await load(s.path); if (!/"t":\s*"words"|t:\s*"words"/.test(src)) continue;
    const w = {}; run(src, w); try { vocab.push({ lesson: s.lesson, rows: B.vocab(B.words(w.LESSON)) }); } catch (e) {}
  }
  siteCache = { t: Date.now(), plan: W.PLAN || null, sets: LIVE, vocab };
  return siteCache;
}
function pollItems(rows, n) {
  const out = [];
  for (const r0 of shuffleArr(rows)) {
    const r = Array.isArray(r0) ? { q: r0[0], o: r0.slice(1) } : r0;
    if (!r || !r.q || !Array.isArray(r.o) || r.o.length < 2 || r.audio) continue;
    const q = plain(r.q), o = r.o.map(plain);
    if (q.length > 290 || o.some(x => !x || x.length > 100) || new Set(o).size !== o.length) continue;
    const order = shuffleArr(o.map((t, i) => ({ t, ok: i === 0 })));
    out.push({ q, o: order.map(x => x.t), c: order.findIndex(x => x.ok) });
    if (out.length >= n) break;
  }
  return out;
}
const plain = s => String(s == null ? "" : s).replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const shuffleArr = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
/* students only get quiz topics from lessons that are open; the teacher sees them all */
async function quizTopics(forTeacher) {
  const d = await siteData(), open = await openKeys();
  const P = d.plan, isOpen = n => forTeacher || open.includes(String(n)) || !!(P && (P.lessons || []).find(l => l.n === n && l.openNow));
  const sets = d.sets.filter(s => (s.qs || []).some(q => !q.audio) && (s.lesson == null || isOpen(s.lesson)));
  const vocab = d.vocab.filter(v => v.lesson == null || isOpen(v.lesson)).flatMap(v => v.rows);
  const t = [];
  if (sets.length > 1) t.push({ id: "all", title: "Everything · Hammasi" });
  if (vocab.length) t.push({ id: "vocab", title: "Vocabulary · So‘zlar" });
  sets.forEach(s => t.push({ id: s.id, title: plain((s.lesson ? "Lesson " + s.lesson + " · " : "") + s.title) }));
  return { topics: t, sets, vocab };
}
async function quizQuestions(topic, n, forTeacher) {
  const { sets, vocab } = await quizTopics(forTeacher);
  let rows;
  if (topic === "vocab") rows = vocab.slice();
  else if (topic === "all") rows = sets.flatMap(s => s.qs || []).concat(shuffleArr(vocab).slice(0, 40));
  else rows = ((sets.find(s => s.id === topic) || {}).qs || []).slice();
  return pollItems(rows, n);
}

/* ---------- quizzes in Telegram ---------- */
async function startRun(uid, quiz) {
  await put("runs/" + uid, { qz: quiz.id, title: quiz.title, items: quiz.items, i: 0, right: 0, t: Date.now() });
  return sendPollFor(uid);
}
async function sendPollFor(uid) {
  const run = await get("runs/" + uid); if (!run) return null;
  const it = run.items[run.i]; if (!it) return null;
  const r = await tg("sendPoll", { chat_id: uid, question: `${run.i + 1}/${run.items.length} · ${it.q}`.slice(0, 300), options: it.o.map(text => ({ text })),
    type: "quiz", correct_option_id: it.c, is_anonymous: false, explanation: ("✓ " + it.o[it.c]).slice(0, 200) });
  if (r && r.ok && r.result && r.result.poll) await put("polls/" + r.result.poll.id, { uid: String(uid), qz: run.qz, i: run.i, t: Date.now() });
  return r;
}
async function onPollAnswer(pa, site) {
  const P = await get("polls/" + pa.poll_id); if (!P) return;
  await del("polls/" + pa.poll_id);
  const uid = P.uid, run = await get("runs/" + uid);
  if (!run || run.qz !== P.qz || run.i !== P.i) return;
  const it = run.items[run.i];
  if ((pa.option_ids || [])[0] === it.c) run.right++;
  run.i++;
  const done = run.i >= run.items.length;
  await put("runs/" + uid, run);
  if (run.qz !== "self") {
    const qz = await get("quizzes/" + run.qz);
    if (qz) {
      const u = await get("users/" + uid);
      qz.res = qz.res || {}; qz.res[uid] = { name: (u && (u.name || u.first)) || "Student", i: run.i, right: run.right, done };
      await put("quizzes/" + run.qz, qz);
      if (done && qz.sent && qz.sent.every(id => qz.res[id] && qz.res[id].done) && !qz.told) {
        qz.told = true; await put("quizzes/" + run.qz, qz);
        const t = await teacherUid(); if (t) await say(t, quizResultText(qz), { reply_markup: { inline_keyboard: [[btn("\u{1F39B} Panel", "p:home")]] } });
      }
    }
  }
  if (!done) return sendPollFor(uid);
  await del("runs/" + uid);
  const u = await get("users/" + uid);
  if (u) { u.quizzes = (u.quizzes || []).concat({ t: Date.now(), title: run.title, right: run.right, of: run.items.length, cls: run.qz !== "self" }).slice(-30); await put("users/" + uid, u); }
  const pct = Math.round(run.right / run.items.length * 100);
  return say(uid, `\u{1F3C1} <b>${run.right} / ${run.items.length}</b> · ${pct}%\n${pct >= 90 ? "Excellent! 🏆" : pct >= 70 ? "Well done! 👏" : pct >= 50 ? "Good try! 💪" : "Keep practising! 📚"}\n\n${esc(run.title)}`,
    { reply_markup: { inline_keyboard: [[btn("\u{1F501} Another quiz · Yana", "q:menu")], [{ text: "\u{1F3AE} Play a game on the website", url: site + "/play/?solo=1" }]] } });
}
function quizResultText(qz) {
  const rows = Object.values(qz.res || {}).sort((a, b) => b.right - a.right);
  const waiting = (qz.sent || []).length - rows.length;
  return `\u{1F4C8} <b>Quiz results</b> · ${esc(qz.title)}\n${day(qz.t)} · ${qz.items.length} questions · ${toLabel(qz.to)}\n\n` +
    (rows.map((r, k) => `${k + 1}. ${esc(r.name)} — <b>${r.right}/${qz.items.length}</b>${r.done ? "" : ` (answering: ${r.i}/${qz.items.length})`}`).join("\n") || "Nobody has answered yet.") +
    (waiting > 0 ? `\n\n⏳ Not started: ${waiting}` : "");
}

/* ---------- teacher panel in Telegram ---------- */
const btn = (text, data) => ({ text, callback_data: data });
const ubtn = (text, url) => ({ text, url });
async function setState(st) { if (st) await put("meta/tstate", Object.assign({ t: Date.now() }, st)); else await del("meta/tstate"); }
async function getState() { const s = await get("meta/tstate"); return s && Date.now() - s.t < 3 * 3600e3 ? s : null; }
const screen = (chat, msgId, text, rows) => msgId
  ? tg("editMessageText", { chat_id: chat, message_id: msgId, text, parse_mode: "HTML", disable_web_page_preview: true, reply_markup: { inline_keyboard: rows } }).then(r => r && r.ok ? r : say(chat, text, { reply_markup: { inline_keyboard: rows } }))
  : say(chat, text, { reply_markup: { inline_keyboard: rows } });
const ago = t => { if (!t) return "never"; const m = Math.round((Date.now() - t) / 60e3); return m < 2 ? "just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " days ago"; };
async function openKeys() { return (((await mget("meta/open")) || {}).keys || []).map(String); }
async function setOpen(keys) { await main().setJSON("meta/open", { keys: [...new Set(keys.map(String))], t: Date.now() }); }
async function lessonList() {
  const P = (await siteData()).plan; if (!P) return [];
  const forced = await openKeys(), pad = n => String(n).padStart(2, "0");
  return (P.lessons || []).map(l => ({ key: String(l.n), title: plain(`Lesson ${l.n} · ${l.title}`), units: l.units || "", path: `lessons/${pad(l.n)}/`,
    ready: !!l.ready, open: !!l.openNow || forced.includes(String(l.n)) }));
}
/* rows of group buttons: Everyone first, then each group from the dashboard (Telegram allows 64 bytes of data per button) */
function groupRows(prefix, extra) {
  const all = [btn("\u{1F465} Everyone", prefix + "all"), ...CLASS.groups.map(g => btn(g.name.slice(0, 24), prefix + g.id))].filter(b => b.callback_data.length <= 64);
  const rows = []; for (let i = 0; i < all.length; i += 3) rows.push(all.slice(i, i + 3));
  return rows.concat(extra || [[btn("✖️ Cancel", "p:cancel")]]);
}

async function panelHome(chat, msgId) {
  const rows = (await allStudents()).filter(r => !r.teacher), today = day(), start = Date.parse(today + "T00:00:00+05:00");
  const active = rows.filter(r => { const s = summary(r.u, r.p); return s.today > 0 || s.lastSeen >= start; }).length;
  const hw = (await hwAll()).slice(-1)[0];
  const st = await getState();
  const text = `\u{1F39B} <b>Teacher panel</b> · ${today}\n\n\u{1F465} Students on Telegram: <b>${rows.length}</b> · active today: <b>${active}</b>\n\u{1F4DD} Last homework: ${hw ? day(hw.t) + (hw.file ? " \u{1F4CE}" : "") : "none"}` +
    (st ? `\n\n⏳ Waiting for: <b>${esc(stateName(st))}</b> · /cancel to stop` : "");
  return screen(chat, msgId, text, [
    [btn("\u{1F4CA} Report today", "p:rep"), btn("\u{1F465} Students", "p:stu:0")],
    [btn("\u{1F4DD} Send homework", "p:hw"), btn("\u{1F4E2} Message class", "p:msg")],
    [btn("❓ Class quiz", "p:qz"), btn("\u{1F4C8} Quiz results", "p:qr")],
    [btn("\u{1F3AE} Live game", "p:live"), btn("\u{1F4C5} Lessons", "p:les")],
    [btn("\u{1F4DA} Homework list", "p:hwl"), ubtn("\u{1F5C2} Dashboard", PUBLIC() + "/teacher/")]
  ]);
}
const stateName = s => ({ hw: "the homework (text or a file)", msg: "a message for the class", dm: "a message for " + (s.name || "a student"), code: "the live game code" }[s.mode] || s.mode);
const PER = 8;
async function panelStudents(chat, msgId, page) {
  const rows = (await allStudents()).filter(r => !r.teacher).map(r => summary(r.u, r.p)).sort((a, b) => (b.today - a.today) || (b.points - a.points));
  const pages = Math.max(1, Math.ceil(rows.length / PER)); page = Math.min(Math.max(0, page), pages - 1);
  const list = rows.slice(page * PER, page * PER + PER);
  const kbRows = list.map(s => [btn(`${s.name}${s.groupName ? " · " + s.groupName : ""} · ⭐${s.today}/${s.points}`.slice(0, 60), "p:s:" + s.id)]);
  const nav = []; if (page > 0) nav.push(btn("← Back", "p:stu:" + (page - 1))); if (page < pages - 1) nav.push(btn("More →", "p:stu:" + (page + 1)));
  if (nav.length) kbRows.push(nav);
  kbRows.push([btn("\u{1F39B} Panel", "p:home")]);
  return screen(chat, msgId, `\u{1F465} <b>Students</b> (${rows.length}) · page ${page + 1}/${pages}\n⭐ today / total. Tap a name for details.\n<i>Only you can see this.</i>`, kbRows);
}
async function panelStudent(chat, msgId, id) {
  const u = await get("users/" + id); if (!u) return panelStudents(chat, msgId, 0);
  const p = await get("progress/" + id), s = summary(u, p), d = (p && p.data) || {};
  const mist = (d["clv-mistakes"] || []).filter(m => !m.fx).slice(-3).reverse();
  const qz = (u.quizzes || []).slice(-3).reverse();
  let t = `\u{1F464} <b>${esc(s.name)}</b>${s.username ? " · @" + esc(s.username) : ""}\nGroup: <b>${s.groupName ? esc(s.groupName) : "none"}</b> · seen ${ago(s.lastSeen)}${s.notify ? "" : " · \u{1F515} messages off"}\n\n` +
    `⭐ Points: <b>${s.points}</b> (today ${s.today})\n\u{1F525} Streak: ${s.streak} days · \u{1F4DA} Lessons: ${s.lessons}\n\u{1F3AE} Games: ${s.games} (best ${s.bestGame}) · ❓ Bot quizzes: ${s.quizzes}\n\u{1F3AF} Mistakes to fix: ${s.open}`;
  if (mist.length) t += `\n\n<b>Latest mistakes</b>\n` + mist.map(m => `• ${esc(plain(m.q).slice(0, 80))} → <b>${esc(plain(m.c))}</b>${m.a ? ` (said “${esc(plain(m.a))}”)` : ""}`).join("\n");
  if (qz.length) t += `\n\n<b>Latest quizzes</b>\n` + qz.map(q => `• ${day(q.t)} ${esc(q.title)} · ${q.right}/${q.of}`).join("\n");
  const gbtns = CLASS.groups.map(g => btn((s.group === g.id ? "✓ " : "") + g.name.slice(0, 20), `p:g:${id}:${g.id}`)).filter(b => b.callback_data.length <= 64);
  gbtns.push(btn((!s.group ? "✓ " : "") + "No group", `p:g:${id}:n`));
  const grows = []; for (let i = 0; i < gbtns.length; i += 3) grows.push(gbtns.slice(i, i + 3));
  return screen(chat, msgId, t.slice(0, 4000), grows.concat([
    [btn("✉️ Message " + s.name.split(" ")[0].slice(0, 20), "p:dm:" + id), btn("❓ Send a quiz", "p:qs1:" + id)],
    [btn("← Students", "p:stu:0"), btn("\u{1F39B} Panel", "p:home")]
  ]));
}
async function panelQuizTopics(chat, msgId, site, forUid) {
  const { topics } = await quizTopics(true);
  const rows = []; for (let i = 0; i < topics.length; i += 2) rows.push(topics.slice(i, i + 2).map(t => btn(t.title.slice(0, 30), `p:qn:${t.id}:${forUid || ""}`)));
  rows.push([btn("\u{1F39B} Panel", "p:home")]);
  return screen(chat, msgId, forUid ? `❓ <b>Quiz for one student</b>\nChoose the topic:` : `❓ <b>Class quiz</b>\nStudents answer in Telegram. You get the results.\nChoose the topic:`, rows);
}
async function panelLessons(chat, msgId) {
  const L = await lessonList();
  const ready = L.filter(l => l.ready), notReady = L.filter(l => !l.ready);
  let t = `\u{1F4C5} <b>Lessons</b>\n\n` + (ready.map(l => `${l.open ? "✅" : "\u{1F512}"} ${esc(l.title)} <i>(${esc(l.units)})</i>`).join("\n") || "No lessons ready yet.");
  if (notReady.length) t += `\n\nComing next: ${esc(notReady[0].title)}`;
  t += `\n\n✅ open for students · \u{1F512} closed`;
  const rows = ready.map(l => l.open
    ? [btn("\u{1F4E3} Tell students: " + l.key, "p:la:" + l.key), btn("\u{1F512} Close " + l.key, "p:lc:" + l.key)]
    : [btn("\u{1F513} Open lesson " + l.key + " for students", "p:lo:" + l.key)]);
  rows.push([btn("\u{1F39B} Panel", "p:home")]);
  return screen(chat, msgId, t.slice(0, 4000), rows);
}

async function onCallback(cq) {
  const data = String(cq.data || ""), chat = cq.message && cq.message.chat && cq.message.chat.id, msgId = cq.message && cq.message.message_id;
  const site = PUBLIC(), uid = String(cq.from.id);
  const ack = (text, alert) => tg("answerCallbackQuery", { callback_query_id: cq.id, text: text || "", show_alert: !!alert });
  if (!chat) return ack();
  if (data === "q:menu") { await ack(); return quizMenu(chat, site); }
  if (data.startsWith("q:")) {
    await ack("Starting… · Boshlanmoqda");
    const { topics } = await quizTopics(false), tp = topics.find(t => t.id === data.slice(2)) || topics[0];
    if (!tp) return say(chat, "No quizzes yet. Your teacher opens them after the lesson.\nHali test yo‘q.");
    const items = await quizQuestions(tp.id, 10, false);
    if (!items.length) return say(chat, "No questions for that topic yet.");
    return startRun(uid, { id: "self", title: tp.title, items });
  }
  if (!data.startsWith("p:")) return ack();
  if (!(await isTeacher(uid))) return ack("Teacher only.", true);
  const [, a, b, c, d] = data.split(":");
  if (a === "home") { await ack(); return panelHome(chat, msgId); }
  if (a === "cancel") { await setState(null); await ack("Cancelled"); return panelHome(chat, msgId); }
  if (a === "rep") { await ack(); return sendReport(chat, site); }
  if (a === "stu") { await ack(); return panelStudents(chat, msgId, +b || 0); }
  if (a === "s") { await ack(); return panelStudent(chat, msgId, b); }
  if (a === "g") {
    const u = await get("users/" + b); if (u) { u.group = c === "n" ? "" : c; await put("users/" + b, u); }
    await ack(u ? "Saved" : "Not found"); return panelStudent(chat, msgId, b);
  }
  if (a === "dm") {
    const u = await get("users/" + b); if (!u) return ack("Not found", true);
    await setState({ mode: "dm", uid: b, name: u.name || u.first }); await ack();
    return say(chat, `✉️ Send your message for <b>${esc(u.name || u.first)}</b> now: text, a photo, a file, a voice note…\nOnly ${esc(u.name || u.first)} gets it.`, { reply_markup: { inline_keyboard: [[btn("✖️ Cancel", "p:cancel")]] } });
  }
  if (a === "hw" || a === "msg") {
    await setState({ mode: a }); await ack();
    return say(chat, a === "hw" ? "\u{1F4DD} <b>Send the homework now.</b>\nText, or a file (PDF, Word, photo, audio…) with the task in the caption. Then I ask who gets it."
      : "\u{1F4E2} <b>Send the message for the class now.</b> Text, a photo or a file. Then I ask who gets it.", { reply_markup: { inline_keyboard: [[btn("✖️ Cancel", "p:cancel")]] } });
  }
  if (a === "to") {
    const st = await getState(), to = target(b);
    if (!st || !st.draft || !to) return ack("Nothing to send. Start again.", true);
    await ack("Sending…");
    await setState(null);
    if (st.mode === "code") {
      const r = await announce(to, `\u{1F3AE} <b>Class game! · Sinf o‘yini!</b>\nCode · Kod: <b>${esc(st.draft.code)}</b>\nTap the button to join. · Qo‘shilish uchun bosing.`, { inline_keyboard: [[ubtn("\u{1F3AE} Join the game", `${site}/play/?code=${st.draft.code}`)]] });
      return screen(chat, msgId, `✓ Game code sent to <b>${r.sent}</b> of ${r.of} (${esc(toLabel(to))}).`, [[btn("\u{1F39B} Panel", "p:home")]]);
    }
    const r = await broadcast({ text: st.draft.text, file: st.draft.file, to, isHw: st.mode === "hw", site });
    return screen(chat, msgId, `✓ ${st.mode === "hw" ? "Homework" : "Message"} sent to <b>${r.sent}</b> of ${r.of} (${esc(toLabel(to))})${r.file ? " with the file" : ""}.` + (r.failed.length ? `\nNot delivered: ${esc(r.failed.join(", "))}` : ""), [[btn("\u{1F39B} Panel", "p:home")]]);
  }
  if (a === "hwl") {
    await ack();
    const hw = (await hwAll()).slice(-6).reverse();
    return screen(chat, msgId, `\u{1F4DA} <b>Latest homework</b>\n\n` + (hw.map(h => `• ${day(h.t)} · ${esc(toLabel(h.to))}${h.file ? " · \u{1F4CE} " + esc(h.file.name) : ""}\n  ${esc((h.text || "").slice(0, 120))}`).join("\n") || "None yet."),
      hw.map(h => [btn(`\u{1F5D1} Delete ${day(h.t)} ${(h.text || (h.file && h.file.name) || "").slice(0, 18)}`, "p:hwd:" + h.id)]).concat([[btn("\u{1F39B} Panel", "p:home")]]));
  }
  if (a === "hwd") {
    await put("meta/homework", (await hwAll()).filter(h => h.id !== b));
    await ack("Deleted from the website and /homework"); return onCallback(Object.assign({}, cq, { data: "p:hwl", id: cq.id + "x" }));
  }
  if (a === "qz") { await ack(); return panelQuizTopics(chat, msgId, site); }
  if (a === "qs1") { await ack(); return panelQuizTopics(chat, msgId, site, b); }
  if (a === "qn") {
    await ack();
    return screen(chat, msgId, `❓ How many questions?`, [[5, 10, 15].map(n => btn(n + " questions", `p:qc:${b}:${n}:${c || ""}`)), [btn("\u{1F39B} Panel", "p:home")]]);
  }
  if (a === "qc") {
    if (d) return sendClassQuiz(chat, msgId, b, +c, { uid: d }, ack);
    await ack();
    return screen(chat, msgId, `❓ Who gets the quiz?`, groupRows(`p:qt:${b}:${c}:`, [[btn("\u{1F39B} Panel", "p:home")]]));
  }
  if (a === "qt") return sendClassQuiz(chat, msgId, b, +c, { to: target(d) || "all" }, ack);
  if (a === "qr") {
    await ack();
    if (b) { const qz = await get("quizzes/" + b); return screen(chat, msgId, qz ? quizResultText(qz) : "Not found.", [[btn("\u{1F504} Refresh", "p:qr:" + b), btn("← Quizzes", "p:qr")], [btn("\u{1F39B} Panel", "p:home")]]); }
    const ids = ((await get("meta/quizzes")) || []).slice(-6).reverse();
    const list = (await Promise.all(ids.map(id => get("quizzes/" + id)))).filter(Boolean);
    return screen(chat, msgId, `\u{1F4C8} <b>Quiz results</b>\n` + (list.length ? "Tap a quiz:" : "No class quizzes yet. Send one with ❓ Class quiz."),
      list.map(q => [btn(`${day(q.t)} · ${q.title.slice(0, 22)} · ${Object.values(q.res || {}).filter(r => r.done).length}/${(q.sent || []).length} done`, "p:qr:" + q.id)]).concat([[btn("\u{1F39B} Panel", "p:home")]]));
  }
  if (a === "live") {
    await ack();
    return screen(chat, msgId, `\u{1F3AE} <b>Live game</b>\n\n1. Open the host page on the classroom computer and create a game.\n2. Tap <b>Send the code</b> and type the code from the board: every student gets a Join button.\n\nStudents can also play <b>by themselves</b> any time (solo).`, [
      [ubtn("\u{1F5A5} Open the host page", site + "/live/")], [btn("\u{1F4E3} Send the code to students", "p:code")],
      [btn("\u{1F9D1}‍\u{1F393} Invite students to play solo", "p:solo")], [btn("\u{1F39B} Panel", "p:home")]]);
  }
  if (a === "code") { await setState({ mode: "code" }); await ack(); return say(chat, "\u{1F3AE} Type the game code from the board (like <b>ABCDE1</b>).", { reply_markup: { inline_keyboard: [[btn("✖️ Cancel", "p:cancel")]] } }); }
  if (a === "solo") {
    await ack("Sending…");
    const r = await announce("all", "\u{1F9D1}‍\u{1F393} <b>Practise by yourself!</b> · Yakka mashq qiling!\nQuiz, word order, right or wrong, vocabulary… no teacher needed.", { inline_keyboard: [[ubtn("\u{1F3AE} Play now · O‘ynash", site + "/play/?solo=1")]] });
    return screen(chat, msgId, `✓ Sent to ${r.sent} of ${r.of} students.`, [[btn("\u{1F39B} Panel", "p:home")]]);
  }
  if (a === "les") { await ack(); return panelLessons(chat, msgId); }
  if (a === "lo" || a === "lc") {
    const keys = await openKeys();
    await setOpen(a === "lo" ? keys.concat(b) : keys.filter(k => k !== b));
    await ack(a === "lo" ? "Opened for students" : "Closed");
    return panelLessons(chat, msgId);
  }
  if (a === "la") {
    const l = (await lessonList()).find(x => x.key === b && x.open); if (!l) return ack("That lesson is not open.", true);
    await ack("Sending…");
    const r = await announce("all", `\u{1F4DA} <b>New lesson · Yangi dars</b>\n${esc(l.title)}`, { inline_keyboard: [[ubtn("Open the lesson · Darsni ochish", site + "/" + l.path)]] });
    return screen(chat, msgId, `✓ Told ${r.sent} of ${r.of} students about “${esc(l.title)}”.`, [[btn("\u{1F4C5} Lessons", "p:les"), btn("\u{1F39B} Panel", "p:home")]]);
  }
  return ack();
}
async function sendClassQuiz(chat, msgId, topic, n, tgt, ack) {
  const { topics } = await quizTopics(true), tp = topics.find(t => t.id === topic) || topics[0];
  if (!tp) return ack("No questions yet.", true);
  const items = await quizQuestions(tp.id, n || 10, true);
  if (!items.length) return ack("No questions for that topic.", true);
  await ack("Sending the quiz…");
  let rows;
  if (tgt.uid) { const u = await get("users/" + tgt.uid); rows = u ? [{ u }] : []; }
  else rows = await recipients(tgt.to);
  const qz = { id: rid(4), t: Date.now(), title: tp.title, to: tgt.uid ? "one" : tgt.to, items, sent: [], res: {} };
  await each(rows, async r => {
    await say(r.u.id, `❓ <b>Quiz from your teacher · O‘qituvchidan test</b>\n${esc(tp.title)} · ${items.length} questions. Tap your answers below. · Javoblarni bosing.`);
    const x = await startRun(r.u.id, qz); if (x && x.ok) qz.sent.push(String(r.u.id));
  });
  await put("quizzes/" + qz.id, qz);
  const ids = (await get("meta/quizzes")) || []; ids.push(qz.id); await put("meta/quizzes", ids.slice(-30));
  return screen(chat, msgId, `✓ Quiz “${esc(tp.title)}” (${items.length} questions) sent to <b>${qz.sent.length}</b> student${qz.sent.length === 1 ? "" : "s"}.\nI send you the results when everyone has finished.`, [[btn("\u{1F4C8} Results now", "p:qr:" + qz.id)], [btn("\u{1F39B} Panel", "p:home")]]);
}
async function quizMenu(chat) {
  const { topics } = await quizTopics(false);
  if (!topics.length) return say(chat, "No quizzes yet: they open after your lesson. · Testlar darsdan keyin ochiladi.");
  const rows = []; for (let i = 0; i < topics.length; i += 2) rows.push(topics.slice(i, i + 2).map(t => btn(t.title.slice(0, 30), "q:" + t.id)));
  return say(chat, "❓ <b>Quiz yourself · O‘zingizni sinang</b>\n10 questions. Choose a topic: · Mavzuni tanlang:", { reply_markup: { inline_keyboard: rows } });
}
async function teacherInput(m, st) {
  const chat = m.chat.id, text = String(m.text || m.caption || "").trim(), file = fileOf(m);
  if (st.mode === "dm") {
    const r = await tg("copyMessage", { chat_id: st.uid, from_chat_id: chat, message_id: m.message_id });
    if (r && r.ok) await tg("sendMessage", { chat_id: st.uid, text: "✉️ From your teacher · O‘qituvchingizdan", reply_to_message_id: r.result.message_id });
    await setState(null);
    return say(chat, r && r.ok ? `✓ Sent to <b>${esc(st.name)}</b>.` : `✗ Not delivered (${esc((r && r.description) || "error")}). They may have blocked the bot.`, { reply_markup: { inline_keyboard: [[btn("← " + String(st.name).slice(0, 20), "p:s:" + st.uid), btn("\u{1F39B} Panel", "p:home")]] } });
  }
  if (st.mode === "code") {
    const code = text.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!/^[A-Z]{5}[1-9]$/.test(code)) return say(chat, "The code has 5 letters and 1 number, like <b>ABCDE1</b>. Try again, or /cancel.");
    await setState({ mode: "code", draft: { code } });
    return say(chat, `\u{1F3AE} Code <b>${code}</b>. Who gets it?`, { reply_markup: { inline_keyboard: groupRows("p:to:") } });
  }
  if (st.mode === "hw" || st.mode === "msg") {
    if (!text && !file) return say(chat, "Send text or a file, or /cancel.");
    if (file && file.size > 20 * 1024 * 1024) return say(chat, "That file is over 20 MB: students could not download it on the website. Send a smaller one, or /cancel.");
    await setState({ mode: st.mode, draft: { text: text.slice(0, 3500), file } });
    return say(chat, `${st.mode === "hw" ? "\u{1F4DD} Homework" : "\u{1F4E2} Message"} ready${file ? " with \u{1F4CE} " + esc(file.name) : ""}. Who gets it?`, { reply_markup: { inline_keyboard: groupRows("p:to:") } });
  }
}

/* ---------- HTTP ----------
   Called by api.mjs before its own routes. Returns a Response, or null when the path is not the bot's.
   dashboardSignedIn(): true when the request carries the teacher's dashboard (password) sign-in. */
export async function botRoute(req, context, path, dashboardSignedIn) {
  const url = new URL(req.url), method = req.method;
  const body = async () => { try { return await req.json(); } catch (e) { return {}; } };
  const BOT_PATHS = /^\/(health|tg|groups|login\/(start|status)|me|sync|profile|logout|homework(\/file|\/telegram)?|teacher\/.+|bot\/.+)$/;
  if (!BOT_PATHS.test(path)) return null;
  INTERNAL = siteUrl(req, context);
  await loadClass();

  if (path === "/health") {
    const hook = url.searchParams.get("fix") ? await ensureWebhook(req, context, true) : await get("meta/webhook");
    return json({ ok: true, bot: !!TOKEN(), botName: BOT_NAME(), webhook: hook && hook.url ? hook.url : null, teacher: !!(await teacherUid()) });
  }
  if (path === "/tg" && method === "POST") {
    if (!TOKEN() || req.headers.get("x-telegram-bot-api-secret-token") !== secret()) return json({ ok: false }, 403);
    const up = await body();
    const work = onUpdate(up).catch(e => console.error("bot", e));
    if (context && typeof context.waitUntil === "function") { context.waitUntil(work); return json({ ok: true }); }
    await work;
    return json({ ok: true });
  }
  if (path === "/groups") return json({ groups: CLASS.groups });       /* names only, for "My group" on the profile page */
  if (path === "/login/start" && method === "POST") {
    if (!TOKEN()) return json({ error: "The bot is not set up yet (TELEGRAM_BOT_TOKEN is missing on Netlify)." }, 503);
    const hook = await ensureWebhook(req, context);
    if (!hook.ok) console.error("webhook", hook);
    const code = rid(6);
    await put("logins/" + code, { t: Date.now() });
    return json({ code, link: `https://t.me/${BOT_NAME()}?start=login_${code}`, bot: BOT_NAME(), minutes: LOGIN_MIN });
  }
  if (path === "/login/status") {
    const code = url.searchParams.get("code") || "";
    if (!/^[a-f0-9]{12}$/.test(code)) return json({ error: "bad code" }, 400);
    const L = await get("logins/" + code);
    if (!L || Date.now() - L.t > LOGIN_MIN * 60e3) { if (L) await del("logins/" + code); return json({ state: "expired" }); }
    if (!L.token) return json({ state: "waiting" });
    await del("logins/" + code);
    const u = await get("users/" + L.uid);
    return json({ state: "done", token: L.token, user: pub(u, await isTeacher(L.uid)) });
  }

  /* ---- the teacher's Telegram, from the dashboard (password sign-in) ---- */
  if (path.startsWith("/bot/")) {
    if (!(await dashboardSignedIn())) return json({ error: "Please sign in again." }, 401);
    if (path === "/bot/status") {
      const t = await get("meta/teacher"), hook = await get("meta/webhook");
      return json({ bot: !!TOKEN(), botName: BOT_NAME(), webhook: hook && hook.url ? hook.url : null, teacher: t ? { name: t.name, username: t.username } : null });
    }
    if (path === "/bot/link" && method === "POST") {
      if (!TOKEN()) return json({ error: "Add TELEGRAM_BOT_TOKEN on Netlify first." }, 503);
      await ensureWebhook(req, context);
      const code = rid(6);
      await put("tlinks/" + code, { t: Date.now() });
      return json({ code, link: `https://t.me/${BOT_NAME()}?start=teach_${code}`, bot: BOT_NAME(), minutes: LOGIN_MIN });
    }
    if (path === "/bot/link/status") {
      const code = url.searchParams.get("code") || "";
      const L = /^[a-f0-9]{12}$/.test(code) ? await get("tlinks/" + code) : null;
      if (!L || Date.now() - L.t > LOGIN_MIN * 60e3) return json({ state: "expired" });
      if (!L.done) return json({ state: "waiting" });
      await del("tlinks/" + code);
      const t = await get("meta/teacher");
      return json({ state: "done", teacher: t ? { name: t.name, username: t.username } : null });
    }
    if (path === "/bot/unlink" && method === "POST") {
      const t = await teacherUid();
      if (t) await tg("deleteMyCommands", { scope: { type: "chat", chat_id: Number(t) } });
      await del("meta/teacher"); await del("meta/tstate");
      return json({ ok: true });
    }
    if (path === "/bot/webhook" && method === "POST") return json(await ensureWebhook(req, context, true));
    return json({ error: "Not found" }, 404);
  }

  /* ---- teacher pages: the dashboard password, or the teacher's own Telegram sign-in ---- */
  if (path.startsWith("/teacher/")) {
    const me = await who(req);
    const ok = (me && await isTeacher(me.uid)) || await dashboardSignedIn();
    if (!ok) return json({ error: "Teacher only." }, 403);
    const tUid = await teacherUid();
    if (path === "/teacher/students") {
      const rows = (await allStudents()).filter(r => !r.teacher);
      const students = rows.map(r => summary(r.u, r.p)).sort((a, b) => b.points - a.points);
      return json({ students, common: commonMistakes(rows), homework: (await hwAll()).slice(-10).reverse(), today: day(), groups: CLASS.groups });
    }
    if (path === "/teacher/student") {
      const id = url.searchParams.get("id") || "";
      const u = await get("users/" + id); if (!u) return json({ error: "Not found" }, 404);
      const p = await get("progress/" + id), d = (p && p.data) || {};
      return json({ summary: summary(u, p), days: (p && p.days) || {}, mistakes: (d["clv-mistakes"] || []).slice(-60).reverse(), games: (d["clv-games"] || []).slice(-20).reverse(), quizzes: (u.quizzes || []).slice().reverse() });
    }
    if (path === "/teacher/group" && method === "POST") {
      const b = await body(), u = await get("users/" + String(b.id || ""));
      if (!u) return json({ error: "Not found" }, 404);
      u.group = CLASS.groups.some(g => g.id === b.group) ? b.group : "";
      await put("users/" + u.id, u);
      return json({ ok: true, student: summary(u, await get("progress/" + u.id)) });
    }
    if (path === "/teacher/send" && method === "POST") {
      /* JSON { text, to, homework } or multipart with the same fields plus "file" */
      let b, file = null;
      if ((req.headers.get("content-type") || "").includes("multipart/form-data")) {
        const f = await req.formData();
        b = { text: f.get("text") || "", to: f.get("to") || "all", homework: f.get("homework") !== "false" };
        const x = f.get("file");
        if (x && typeof x === "object" && x.size) file = x;
      } else b = await body();
      const text = String(b.text || "").trim().slice(0, 3500), to = String(b.to || "all");
      if (!text && !file) return json({ error: "Write the message or attach a file first." }, 400);
      if (file && file.size > MAX_FILE) return json({ error: "The file is too big. The limit is 5 MB." }, 413);
      if (to !== "all" && !(to.startsWith("group:") && CLASS.groups.some(g => "group:" + g.id === to))) return json({ error: "Choose who gets it." }, 400);
      let fileRec = null;
      if (file) {
        if (!tUid) return json({ error: "Connect your Telegram first (a file goes through your chat with the bot)." }, 400);
        const up = await tgUpload("sendDocument", { chat_id: tUid, caption: `\u{1F4CE} Your copy · ${toLabel(to)}` }, file, "document");
        const d = up && up.ok && up.result && up.result.document;
        if (!d) return json({ error: "Telegram did not accept the file: " + ((up && up.description) || "error") + "." }, 502);
        fileRec = { id: d.file_id, name: file.name || d.file_name || "homework", size: file.size, type: file.type || d.mime_type || "", kind: "document" };
      }
      return json(await broadcast({ text, file: fileRec, to, isHw: b.homework !== false, site: PUBLIC() }));
    }
    if (path === "/teacher/dm" && method === "POST") {                 /* one message to a few students (payment reminders…) */
      const b = await body(), ids = [...new Set((Array.isArray(b.ids) ? b.ids : []).map(String))].slice(0, 200);
      const text = String(b.text || "").trim().slice(0, 3500);
      if (!text || !ids.length) return json({ error: "Nothing to send." }, 400);
      let sent = 0; const failed = [];
      await each(ids, async id => { const u = await get("users/" + id); if (!u) return; const r = await say(id, esc(text)); if (r && r.ok) sent++; else failed.push(u.name || u.first); });
      return json({ sent, of: ids.length, failed });
    }
    if (path === "/teacher/report" && method === "POST") {
      if (!tUid) return json({ error: "Connect your Telegram first." }, 400);
      const r = await sendReport(tUid, PUBLIC());
      return json({ ok: !!(r && r.ok), why: r && r.description });
    }
    if (path === "/teacher/homework/delete" && method === "POST") {
      const b = await body(); await put("meta/homework", (await hwAll()).filter(h => h.id !== b.id)); return json({ ok: true });
    }
    return json({ error: "Not found" }, 404);
  }

  /* ---- a signed-in student (or the teacher's own Telegram account) ---- */
  const me = await who(req);
  if (path === "/logout") {
    if (!me) return null;                                                  /* maybe the dashboard's sign-in: api.mjs handles it */
    await del("sessions/" + me.tok); return json({ ok: true });
  }
  if (!me) return json({ error: "Please sign in again." }, 401);
  const touch = async () => { if (Date.now() - (me.user.lastSeen || 0) > 60e3) { me.user.lastSeen = Date.now(); await put("users/" + me.uid, me.user); } };
  if (path === "/me") {
    await touch();
    const p = await get("progress/" + me.uid), t = await isTeacher(me.uid);
    return json({ user: pub(me.user, t), data: (p && p.data) || {}, summary: summary(me.user, p), days: (p && p.days) || {} });
  }
  if (path === "/sync" && method === "POST") {
    const b = await body();
    const p = mergeProgress(await get("progress/" + me.uid), b.data);
    await put("progress/" + me.uid, p);
    await touch();
    return json({ ok: true, data: p.data, summary: summary(me.user, p), user: pub(me.user, await isTeacher(me.uid)) });
  }
  if (path === "/profile" && method === "POST") {
    const b = await body();
    if (typeof b.name === "string" && b.name.trim()) { me.user.name = b.name.trim().slice(0, 40); me.user.nameSet = true; }
    if (typeof b.group === "string") me.user.group = CLASS.groups.some(g => g.id === b.group) ? b.group : "";
    if (typeof b.notify === "boolean") me.user.notify = b.notify;
    if (typeof b.avatar === "string") me.user.avatar = AV.test(b.avatar) ? b.avatar : "";
    me.user.lastSeen = Date.now();
    await put("users/" + me.uid, me.user);
    return json({ user: pub(me.user, await isTeacher(me.uid)) });
  }
  if (path === "/homework") return json({ items: (await myHomework(me.user)).reverse() });
  if (path === "/homework/file") {
    const id = url.searchParams.get("id") || "";
    const mine = await isTeacher(me.uid) ? await hwAll() : await myHomework(me.user);
    const h = mine.find(x => x.id === id);
    if (!h || !h.file) return json({ error: "File not found." }, 404);
    const f = await tg("getFile", { file_id: h.file.id });
    if (!f || !f.ok) return json({ error: "Telegram could not find the file." }, 502);
    const r = await fetch(`https://api.telegram.org/file/bot${TOKEN()}/${f.result.file_path}`);
    if (!r.ok) return json({ error: "Download failed." }, 502);
    const name = h.file.name || "homework";
    return new Response(r.body, { headers: { "content-type": h.file.type || "application/octet-stream", "cache-control": "no-store",
      "content-disposition": `attachment; filename="${name.replace(/[^\w.\- ]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(name)}` } });
  }
  if (path === "/homework/telegram" && method === "POST") {
    const b = await body();
    const h = (await myHomework(me.user)).find(x => x.id === b.id) || ((await isTeacher(me.uid)) && (await hwAll()).find(x => x.id === b.id));
    if (!h) return json({ error: "Homework not found." }, 404);
    const r = await sendHomework(me.uid, `\u{1F4DD} <b>Homework · Uy vazifasi</b> (${day(h.t)})`, h, null);
    return json({ ok: !!(r && r.ok), why: r && r.description });
  }
  return json({ error: "Not found" }, 404);
}
