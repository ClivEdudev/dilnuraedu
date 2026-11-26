/* The teacher dashboard: sign-in, today, students, payments, groups, the room plan, lessons, tools.
   Data lives on the server (netlify/functions/api.mjs) and a copy stays on this device, so the page
   opens at once and still works without internet (changes are sent when the connection is back). */
(() => {
"use strict";
const SITE = window.SITE || { name: "Class", teacher: "Teacher", partner: "Partner" };
const P = window.PLAN, R = window.ROOM, ICON = window.ICON;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = n => String(n).padStart(2, "0");
const today = () => new Date();
const dkey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const mkey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const money = n => (Math.round(+n || 0)).toLocaleString("en-US").replace(/,/g, " ");
const monthName = k => { const [y, m] = k.split("-").map(Number); return new Date(y, m - 1, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" }); };
const addMonths = (k, n) => { const [y, m] = k.split("-").map(Number); return mkey(new Date(y, m - 1 + n, 1)); };
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};
const COLORS = ["#B65A43", "#3F6F5F", "#5C5A8A", "#C9963A", "#2F6E8C", "#8C5A6E", "#6E8B3D", "#A0522D"];
const initials = n => String(n || "?").trim().split(/\s+/).slice(0, 2).map(x => x[0] || "").join("").toUpperCase() || "?";
const colorOf = s => COLORS[[...String(s)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];

/* ---------------- state ---------------- */
const EMPTY = () => ({ groups: [], students: [], pay: {}, att: {}, taught: {}, todo: [], lnotes: {}, fee: 0, currency: "so’m" });
let TOKEN = store.get("nav-token", "");
let LOCAL = false;                       /* no server (opened as a file or the API is missing): this device only */
let D = Object.assign(EMPTY(), store.get("nav-data", {}));
let ROOMDOC = Object.assign(R.DEFAULT(), store.get("nav-room", {}));
let OPEN = store.get("clv-open", []);
let V = { data: store.get("nav-v", {}).data ?? null, room: store.get("nav-v", {}).room ?? null };
let tab = (location.hash || "").slice(1) || "today";
let ui = { month: mkey(today()), week: R.key(R.monday(today())), sgroup: "", q: "", pgroup: "" };

function toast(msg, action) {
  const t = $("#toast"); t.innerHTML = esc(msg) + (action ? ` <button class="tact">${esc(action.label)}</button>` : "");
  t.style.pointerEvents = action ? "auto" : "none"; t.classList.add("on");
  if (action) t.querySelector(".tact").onclick = () => { action.run(); t.classList.remove("on"); };
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), action ? 6000 : 2400);
}
async function api(path, opts = {}) {
  const r = await fetch("/api" + path, { method: opts.method || "GET", headers: Object.assign({ "content-type": "application/json" }, TOKEN ? { authorization: "Bearer " + TOKEN } : {}), body: opts.body ? JSON.stringify(opts.body) : undefined, cache: "no-store" });
  let j = {}; try { j = await r.json(); } catch (e) {}
  return { status: r.status, ok: r.ok, j };
}

/* save: a copy on the phone at once, the server a moment later */
let saveT = null, saving = false, dirty = { data: false, room: false };
function changed(what = "data") {
  dirty[what] = true;
  store.set("nav-data", D); store.set("nav-room", ROOMDOC);
  clearTimeout(saveT); saveT = setTimeout(flush, 700);
  setSync("saving");
}
async function flush() {
  if (LOCAL) { dirty = { data: false, room: false }; setSync("local"); return; }
  if (saving) { saveT = setTimeout(flush, 500); return; }
  saving = true;
  try {
    for (const what of ["data", "room"]) {
      if (!dirty[what]) continue;
      dirty[what] = false;
      const doc = what === "data" ? D : ROOMDOC;
      const r = await api("/" + what, { method: "PUT", body: { doc: strip(doc), base: V[what] } });
      if (r.status === 409) {
        /* changed on another device: take the newer copy */
        if (what === "data") D = Object.assign(EMPTY(), r.j.doc); else ROOMDOC = Object.assign(R.DEFAULT(), r.j.doc);
        V[what] = r.j.doc.v; toast("Updated from your other device"); render();
      } else if (r.status === 401) { signOut(true); return; }
      else if (!r.ok) throw new Error(r.j.error || "save failed");
      else V[what] = r.j.v;
    }
    store.set("nav-v", V); store.set("nav-data", D); store.set("nav-room", ROOMDOC);
    setSync("ok");
  } catch (e) { dirty = { data: true, room: true }; setSync("off"); saveT = setTimeout(flush, 8000); }
  finally { saving = false; }
}
const strip = d => { const x = Object.assign({}, d); delete x.v; delete x.t; return x; };
function setSync(s) {
  const el = $("#sync"); if (!el) return;
  el.textContent = { ok: "Saved", saving: "Saving…", off: "Offline · saves later", local: "This device only" }[s];
  el.className = "pill " + ({ ok: "ok", saving: "wait", off: "no", local: "info" }[s]);
}
addEventListener("online", () => { if (dirty.data || dirty.room) flush(); });

/* ---------------- sign-in ---------------- */
async function start() {
  let status = null;
  try { const r = await fetch("/api/status", { cache: "no-store" }); if (r.ok) status = await r.json(); } catch (e) {}
  if (!status || !status.ok) {
    LOCAL = true;
    if (store.get("nav-local-ok", false)) return boot();
    return gate("local");
  }
  if (!status.hasPassword) return gate("setup");
  if (!TOKEN) return gate("login");
  const r = await api("/data");
  if (r.status === 401) { TOKEN = ""; store.del("nav-token"); return gate("login"); }
  if (r.ok) {
    if (r.j.data) { D = Object.assign(EMPTY(), r.j.data); V.data = r.j.data.v; }
    else if ((D.students || []).length || (D.groups || []).length) dirty.data = true;    /* first sync from this phone */
    if (r.j.room) { ROOMDOC = Object.assign(R.DEFAULT(), r.j.room); V.room = r.j.room.v; }
    OPEN = r.j.open || []; store.set("clv-open", OPEN);
    store.set("nav-data", D); store.set("nav-room", ROOMDOC); store.set("nav-v", V);
  }
  boot();
  if (dirty.data) changed("data");
}
function gate(mode) {
  const T = {
    login: ["Welcome back!", "Sign in to your teacher page.", "Your password", "Sign in"],
    setup: ["Welcome, " + SITE.teacher, "Choose a password for your teacher page. You will use it on every phone and computer.", "New password (6+ letters)", "Save and start"],
    local: ["Teacher page", "The server is not connected here, so your data stays on this device only.", "", "Open on this device"]
  }[mode];
  $("#app").innerHTML = `<div class="gate">
    <div class="art"><a class="brand" href="../" style="color:inherit"><span class="logo"></span><span>${esc(SITE.name)}</span></a>
      <div class="bigq"><h2>Every lesson, every student, <em>in one calm place.</em></h2><p style="margin-top:14px">Classes, payments and the room plan for ${esc(P.course)}.</p></div>
      <p class="small" style="opacity:.8">${esc(SITE.name)} · Teacher</p>
      <svg class="deco" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="92" fill="none" stroke="#E2B460" stroke-opacity=".35"/><circle cx="100" cy="100" r="64" fill="none" stroke="#F3EDE2" stroke-opacity=".18"/><path d="M58 150V96a42 42 0 0 1 84 0v54" fill="none" stroke="#F3EDE2" stroke-opacity=".5" stroke-width="3"/><path d="M100 150v-36" stroke="#B65A43" stroke-width="5" stroke-linecap="round"/><path d="M150 40l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#E2B460"/></svg></div>
    <div class="side"><form id="gateF">
    <div><p class="eb">${mode === "local" ? "This device" : mode === "setup" ? "First visit" : "Teacher sign in"}</p><h1 class="h1" style="margin-top:8px">${esc(T[0])}</h1><p class="sub" style="margin-top:8px">${esc(T[1])}</p></div>
    ${mode === "local" ? "" : `<label class="f">${esc(T[2])}<input class="in" type="password" id="pw" autocomplete="${mode === "setup" ? "new-password" : "current-password"}" required minlength="6"></label>`}
    ${mode === "setup" ? `<label class="f">Type it again<input class="in" type="password" id="pw2" autocomplete="new-password" required minlength="6"></label>` : ""}
    <p class="err" id="gerr" hidden></p>
    <button class="btn rose lg" type="submit">${esc(T[3])} ${ICON("arrow")}</button>
    <a href="../" class="small muted">← Back to the student page</a></form></div></div>`;
  $("#gateF").addEventListener("submit", async e => {
    e.preventDefault();
    const err = m => { const x = $("#gerr"); x.textContent = m; x.hidden = !m; };
    if (mode === "local") { store.set("nav-local-ok", true); return boot(); }
    const pw = $("#pw").value;
    if (mode === "setup" && pw !== $("#pw2").value) return err("The two passwords are not the same.");
    err(""); const b = $("#gateF button[type=submit]"); b.disabled = true; b.textContent = "…";
    try {
      const r = await api(mode === "setup" ? "/setup" : "/login", { method: "POST", body: { password: pw } });
      if (!r.ok) { b.disabled = false; b.textContent = T[3]; return err(r.j.error || "Something went wrong."); }
      TOKEN = r.j.token; store.set("nav-token", TOKEN);
      start();
    } catch (x) { b.disabled = false; b.textContent = T[3]; err("No connection. Try again."); }
  });
}
function signOut(expired) {
  if (!LOCAL && TOKEN && !expired) api("/logout", { method: "POST" }).catch(() => {});
  TOKEN = ""; store.del("nav-token"); store.del("clv-teacher");
  if (expired) toast("Please sign in again");
  gate("login");
}

/* ---------------- shell ---------------- */
const TABS = [
  ["today", "sun", "Today"], ["students", "users", "Students"], ["pay", "card", "Payments"], ["room", "door", "Room"],
  ["lessons", "book", "Lessons"], ["groups", "grid", "Groups"], ["tools", "game", "Games"], ["telegram", "send", "Telegram"], ["more", "sliders", "More"]
];
function boot() {
  try { localStorage.setItem("clv-teacher", "1"); } catch (e) {}          /* lesson pages open in presenter mode on this device */
  $("#app").innerHTML = `<header class="top"><div class="wrap">
    <div class="topin"><a class="brand" href="#today"><span class="logo"></span><span data-site="name">${esc(SITE.name)}</span><small>Teacher</small></a><span class="grow"></span><button class="btn sm line qsbtn" data-act="search" aria-label="Search">${ICON("search")}<span class="lgonly">Search</span> <kbd class="lgonly">/</kbd></button><span id="sync" class="pill info">${LOCAL ? "This device only" : "Saved"}</span></div>
    <nav class="tabs" id="tabs">${TABS.map(([k, e, t]) => `<a class="tab" href="#${k}" data-tab="${k}">${ICON(e)}<span class="lbl"><span class="lg">${t}</span><span class="sh">${t === "Payments" ? "Pay" : t === "Telegram" ? "Bot" : t}</span></span><span class="n" data-badge="${k}" hidden></span></a>`).join("")}</nav>
  </div></header><main class="wrap"><div id="page" class="page"></div></main>`;
  if (LOCAL) setSync("local");
  render();
}
addEventListener("hashchange", () => { tab = location.hash.slice(1) || "today"; if ($("#page")) render(); });
function render() {
  if (!TABS.some(t => t[0] === tab)) tab = "today";
  $$("#tabs .tab").forEach(a => a.setAttribute("aria-current", a.dataset.tab === tab ? "page" : "false"));
  const unpaid = unpaidList(mkey(today())).length, b = $('[data-badge="pay"]');
  if (b) { b.hidden = !unpaid; b.textContent = unpaid; }
  const page = $("#page");
  const fresh = render.last !== tab; render.last = tab;
  const y = window.scrollY;
  page.innerHTML = ({ today: vToday, students: vStudents, pay: vPay, room: vRoom, lessons: vLessons, groups: vGroups, tools: vTools, telegram: vTelegram, more: vMore })[tab]();
  if (tab === "telegram" && !TG.loaded && !TG.loading) loadTG();
  if (tab === "room") drawGrid();
  if (fresh) {
    page.classList.remove("enter"); void page.offsetWidth; page.classList.add("enter");
    window.scrollTo({ top: 0 });
    if (window.AMBIENT) AMBIENT.countUp(page);
  } else window.scrollTo({ top: y });
  if (tab === "today") tickLive();
}

/* ---------------- helpers on the data ---------------- */
const group = id => D.groups.find(g => g.id === id);
const studentsOf = gid => D.students.filter(s => s.gid === gid && s.active !== false).sort((a, b) => a.name.localeCompare(b.name));
const active = () => D.students.filter(s => s.active !== false);
const feeOf = s => +(s.fee || (group(s.gid) || {}).fee || D.fee || 0);
const payOf = (m, sid) => ((D.pay[m] || {})[sid]) || null;
const unpaidList = m => active().filter(s => !(payOf(m, s.id) || {}).paid && (!s.start || s.start.slice(0, 7) <= m));
function attRate(sid) {
  let p = 0, n = 0;
  Object.values(D.att).forEach(day => Object.values(day).forEach(g => { if (g[sid]) { n++; if (g[sid] !== "a") p++; } }));
  return n ? Math.round(p / n * 100) : null;
}
const nextLesson = g => { const t = D.taught[g.id] || {}; const n = P.all.find(l => !t[l.n]); return n || null; };
function todaysClasses(d = today()) {
  const wk = R.key(R.monday(d)), w = (ROOMDOC.weeks || {})[wk];
  const day = d.getDay();
  return ((w && w.sessions) || []).filter(s => s.day === day && group(s.gid)).sort((a, b) => a.from - b.from);
}
function birthdaysSoon(days = 7) {
  const t = today(), out = [];
  active().forEach(s => {
    if (!s.birthday) return;
    const [, m, dd] = s.birthday.split("-").map(Number);
    let b = new Date(t.getFullYear(), m - 1, dd);
    if (b < new Date(t.getFullYear(), t.getMonth(), t.getDate())) b = new Date(t.getFullYear() + 1, m - 1, dd);
    const diff = Math.round((b - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5);
    if (diff <= days) out.push({ s, diff });
  });
  return out.sort((a, b) => a.diff - b.diff);
}
const av = s => `<span class="av" style="background:${colorOf(s.name)}">${esc(initials(s.name))}</span>`;
const gchip = g => g ? `<span class="pill" style="background:${g.color || "#B65A43"}22;color:${g.color || "#B65A43"}">${esc(g.name)}</span>` : `<span class="pill info">No group</span>`;

/* ================= TODAY ================= */
function vToday() {
  const t = today(), h = t.getHours();
  const hello = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  const m = mkey(t), act = active(), unpaid = unpaidList(m), paid = act.length - unpaid.length;
  const cls = todaysClasses(), bdays = birthdaysSoon(), wk = R.key(R.monday(t));
  const clash = R.clashes(ROOMDOC, wk, D.groups).length;
  const todo = (D.todo || []).filter(x => !x.done);
  const collected = act.reduce((s, x) => s + ((payOf(m, x.id) || {}).paid ? +((payOf(m, x.id) || {}).amount || feeOf(x)) : 0), 0);
  const first = !D.groups.length && !D.students.length;
  return `
  <section class="card tint hello">
    <svg class="hdeco" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="92" fill="none" stroke="#E2B460" stroke-opacity=".35"/><circle cx="100" cy="100" r="64" fill="none" stroke="#F3EDE2" stroke-opacity=".15"/><path d="M150 40l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#E2B460"/></svg>
    <p class="eb">${esc(t.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }))}</p>
    <h1 class="h1" style="margin-top:10px">${hello}, <em>${esc(SITE.teacher)}</em></h1>
    <p class="sub" style="margin-top:10px;max-width:620px">${cls.length ? `You have <b>${cls.length}</b> ${cls.length === 1 ? "class" : "classes"} today.` : "No classes in the room plan for today."} ${unpaid.length ? `${unpaid.length} ${unpaid.length === 1 ? "student has" : "students have"} not paid for ${esc(monthName(m).split(" ")[0])} yet.` : act.length ? "Everyone has paid this month. 🎉" : ""}</p>
    <span class="live" id="live" hidden><i></i><span></span></span>
  </section>
  ${first ? `<section class="card"><h2 class="h2">Let’s set up your classes</h2><p class="sub" style="margin:6px 0 14px">1. Add your groups (how many classes a week). 2. Add students. 3. Open the Room tab and press “Plan the week automatically”.</p>
    <div class="row"><a class="btn rose" href="#groups">${ICON("plus")} Add a group</a><button class="btn soft" data-act="demo">Try it with example students</button></div></section>` : ""}
  <section class="grid g4">
    <a class="card stat" href="#students" style="text-decoration:none"><span class="ic" style="background:var(--lav2);color:var(--lav)">${ICON("users")}</span><b data-count="${act.length}">${act.length}</b><span>students · ${D.groups.length} groups</span></a>
    <a class="card stat" href="#pay" style="text-decoration:none"><span class="ic" style="background:var(--good2);color:var(--good)">${ICON("card")}</span><b>${paid}/${act.length}</b><span>paid in ${esc(monthName(m).split(" ")[0])}</span></a>
    <a class="card stat" href="#pay" style="text-decoration:none"><span class="ic" style="background:var(--sun2);color:var(--sun)">${ICON("coins")}</span><b data-count="${collected}">${money(collected)}</b><span>${esc(D.currency)} collected</span></a>
    <a class="card stat" href="#room" style="text-decoration:none"><span class="ic" style="background:${clash ? "var(--bad2)" : "var(--rose2)"};color:${clash ? "var(--bad)" : "var(--rose)"}">${ICON("door")}</span><b>${clash ? clash : "All clear"}</b><span>${clash ? "room clashes this week" : "room plan this week"}</span></a>
  </section>
  <section class="grid g2">
    <div class="card"><div class="row between"><h2 class="h2">Today’s classes</h2><a class="btn sm soft" href="#room">Room plan</a></div>
      <div class="list" style="margin-top:8px">${cls.length ? cls.map(s => { const g = group(s.gid), nl = nextLesson(g); return `
        <div class="item" style="align-items:flex-start"><span class="av" style="background:${g.color || "#B65A43"};border-radius:14px;width:58px;font-size:14px">${R.hm(s.from)}</span>
          <div class="main"><b>${esc(g.name)}</b><small>${R.hm(s.from)}–${R.hm(s.to)} · ${studentsOf(g.id).length} students${nl ? ` · next: Lesson ${nl.n} (${esc(nl.units)})` : ""}</small>
          <div class="row" style="margin-top:8px"><button class="btn sm sage" data-act="att" data-g="${g.id}">${ICON("check")} Attendance</button>${nl ? `<a class="btn sm rose" href="../${nl.folder}" target="_blank" rel="noopener">▶ Lesson ${nl.n}</a>` : ""}<button class="btn sm soft" data-act="pick" data-g="${g.id}">🎲 Pick a student</button></div></div></div>`; }).join("")
        : `<div class="empty"><span class="big">${ICON("cup")}</span>Nothing in the room today.<br><a href="#room">Plan the week →</a></div>`}</div></div>
    <div class="card"><h2 class="h2">Reminders</h2><div class="list" style="margin-top:8px">
      ${unpaid.slice(0, 5).map(s => `<button class="item" data-act="paytoggle" data-s="${s.id}">${av(s)}<div class="main"><b>${esc(s.name)}</b><small>${esc((group(s.gid) || {}).name || "")} · ${money(feeOf(s))} ${esc(D.currency)}</small></div><span class="pill no">Not paid</span></button>`).join("")}
      ${unpaid.length > 5 ? `<a class="item" href="#pay" style="text-decoration:none"><div class="main"><b>+ ${unpaid.length - 5} more not paid</b></div>→</a>` : ""}
      ${bdays.map(({ s, diff }) => `<div class="item">${av(s)}<div class="main"><b>${esc(s.name)}</b><small>${diff === 0 ? "Birthday today!" : diff === 1 ? "Birthday tomorrow" : `Birthday in ${diff} days`}</small></div></div>`).join("")}
      ${todo.slice(0, 4).map(x => `<label class="item"><input type="checkbox" data-act="todo" data-id="${x.id}"><div class="main"><b style="white-space:normal">${esc(x.text)}</b></div></label>`).join("")}
      ${!unpaid.length && !bdays.length && !todo.length ? `<div class="empty"><span class="big">${ICON("leaf")}</span>All calm. Nothing to remember.</div>` : ""}
    </div>
    <form class="row" data-form="todo" style="margin-top:10px;flex-wrap:nowrap"><input class="in" name="t" placeholder="Add a to-do… (e.g. print homework)"><button class="btn sm rose" type="submit">Add</button></form></div>
  </section>`;
}

/* ================= STUDENTS ================= */
function vStudents() {
  const m = mkey(today()), q = ui.q.toLowerCase();
  let list = D.students.filter(s => (!ui.sgroup || s.gid === ui.sgroup || (ui.sgroup === "old" && s.active === false)) && (ui.sgroup === "old" || s.active !== false));
  if (q) list = list.filter(s => (s.name + " " + (s.phone || "") + " " + (s.notes || "")).toLowerCase().includes(q));
  list.sort((a, b) => a.name.localeCompare(b.name));
  return `<div class="row between"><div><p class="eb">Students</p><h1 class="h1">My <em>students</em></h1></div><button class="btn rose" data-act="student">${ICON("plus")} Add student</button></div>
  <div class="card" style="padding:12px 14px"><div class="row"><input class="in" style="flex:1;min-width:180px" placeholder="Search by name or phone" id="sq" value="${esc(ui.q)}">
    <div class="chips"><button class="chip" data-sg="" aria-pressed="${!ui.sgroup}">All (${active().length})</button>${D.groups.map(g => `<button class="chip" data-sg="${g.id}" aria-pressed="${ui.sgroup === g.id}">${esc(g.name)} (${studentsOf(g.id).length})</button>`).join("")}${D.students.some(s => s.active === false) ? `<button class="chip" data-sg="old" aria-pressed="${ui.sgroup === "old"}">Left</button>` : ""}</div></div></div>
  <div class="card"><div class="list">${list.length ? list.map(s => { const p = payOf(m, s.id), r = attRate(s.id); return `
    <button class="item" data-act="student" data-s="${s.id}">${av(s)}<div class="main"><b>${esc(s.name)}</b><small>${esc((group(s.gid) || {}).name || "No group")}${s.phone ? " · " + esc(s.phone) : ""}${r != null ? ` · attendance ${r}%` : ""}</small></div>
      ${s.active === false ? `<span class="pill info">Left</span>` : p && p.paid ? `<span class="pill ok">Paid</span>` : `<span class="pill no">Not paid</span>`}</button>`; }).join("")
    : `<div class="empty"><span class="big">${ICON("seed")}</span>${D.students.length ? "Nobody here." : "No students yet. Add your first student!"}</div>`}</div></div>`;
}
function studentForm(id) {
  const s = D.students.find(x => x.id === id) || { name: "", gid: ui.sgroup && ui.sgroup !== "old" ? ui.sgroup : (D.groups[0] || {}).id || "", start: dkey(today()) };
  const hist = id ? Object.keys(D.pay).sort().reverse().slice(0, 6).map(m => { const p = payOf(m, id); return `<span class="pill ${p && p.paid ? "ok" : "no"}">${esc(monthName(m).split(" ")[0].slice(0, 3))} ${p && p.paid ? "✓" : "✗"}</span>`; }).join(" ") : "";
  modal(`<form class="sheet" data-form="student" data-id="${esc(id || "")}">
    <div class="row between"><h2 class="h2">${id ? "Edit student" : "New student"}</h2><button type="button" class="icon" data-close aria-label="Close">${ICON("x")}</button></div>
    <div class="fgrid">
      <label class="f full">Name<input class="in" name="name" required value="${esc(s.name)}" placeholder="First name and surname"></label>
      <label class="f">Group<select class="in" name="gid"><option value="">No group</option>${D.groups.map(g => `<option value="${g.id}" ${g.id === s.gid ? "selected" : ""}>${esc(g.name)}</option>`).join("")}</select></label>
      <label class="f">Monthly fee (${esc(D.currency)})<input class="in" name="fee" inputmode="numeric" value="${esc(s.fee || "")}" placeholder="${esc(money(((group(s.gid) || {}).fee) || D.fee || 0))} (group price)"></label>
      <label class="f">Phone<input class="in" name="phone" type="tel" value="${esc(s.phone || "")}" placeholder="+998 90 123 45 67"></label>
      <label class="f">Parent’s phone<input class="in" name="parent" type="tel" value="${esc(s.parent || "")}"></label>
      <label class="f">Birthday<input class="in" name="birthday" type="date" value="${esc(s.birthday || "")}"></label>
      <label class="f">Started on<input class="in" name="start" type="date" value="${esc(s.start || "")}"></label>
      <label class="f full">Notes<textarea class="in" name="notes" placeholder="Level, strong and weak points, anything to remember…">${esc(s.notes || "")}</textarea></label>
      ${id ? `<label class="f full" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="left" ${s.active === false ? "checked" : ""}> This student has left (keep the history)</label>` : ""}
    </div>
    ${hist ? `<div><p class="tag">Payments</p><div class="chips" style="margin-top:6px">${hist}</div></div>` : ""}
    <div class="row between">${id ? `<button type="button" class="btn bad sm" data-act="delstudent" data-s="${id}">Delete</button>` : "<span></span>"}<div class="row">${s.phone ? `<a class="btn soft sm" href="tel:${esc(s.phone.replace(/\s/g, ""))}">📞 Call</a>` : ""}<button class="btn rose" type="submit">Save</button></div></div>
  </form>`);
}

/* ================= PAYMENTS ================= */
function vPay() {
  const m = ui.month;
  const list = active().filter(s => (!ui.pgroup || s.gid === ui.pgroup) && (!s.start || s.start.slice(0, 7) <= m)).sort((a, b) => ((payOf(m, a.id) || {}).paid ? 1 : 0) - ((payOf(m, b.id) || {}).paid ? 1 : 0) || a.name.localeCompare(b.name));
  const exp = list.reduce((s, x) => s + feeOf(x), 0);
  const got = list.reduce((s, x) => { const p = payOf(m, x.id); return s + (p && p.paid ? +(p.amount || feeOf(x)) : 0); }, 0);
  const nPaid = list.filter(x => (payOf(m, x.id) || {}).paid).length;
  return `<div class="row between"><div><p class="eb">Payments</p><h1 class="h1">${esc(monthName(m))}</h1></div>
    <div class="row"><button class="icon" data-act="month" data-d="-1" aria-label="Previous month">${ICON("left")}</button><button class="btn sm soft" data-act="month" data-d="0">This month</button><button class="icon" data-act="month" data-d="1" aria-label="Next month">${ICON("right")}</button></div></div>
  <section class="grid g3">
    <div class="card stat" style="flex-direction:row;align-items:center;gap:14px"><span class="ring" style="--p:${list.length ? Math.round(nPaid / list.length * 100) : 0}"><b>${list.length ? Math.round(nPaid / list.length * 100) : 0}%</b></span><span style="display:flex;flex-direction:column"><b>${nPaid}/${list.length}</b><span>students paid</span></span></div>
    <div class="card stat"><b style="color:var(--good)">${money(got)}</b><span>${esc(D.currency)} collected</span></div>
    <div class="card stat"><b style="color:${exp - got > 0 ? "var(--bad)" : "var(--good)"}">${money(Math.max(0, exp - got))}</b><span>${esc(D.currency)} still to come</span></div>
  </section>
  <div class="card" style="padding:12px 14px"><div class="row between"><div class="chips"><button class="chip" data-pg="" aria-pressed="${!ui.pgroup}">All groups</button>${D.groups.map(g => `<button class="chip" data-pg="${g.id}" aria-pressed="${ui.pgroup === g.id}">${esc(g.name)}</button>`).join("")}</div>
    ${list.length - nPaid ? `<div class="row">${(() => { const n = list.filter(x => !(payOf(m, x.id) || {}).paid && x.tg).length; return n && !LOCAL ? `<button class="btn sm sage" data-act="tgremind">${ICON("send")} Remind in Telegram (${n})</button>` : ""; })()}<button class="btn sm soft" data-act="remind">${ICON("copy")} Copy reminder text</button></div>` : ""}</div></div>
  <div class="card"><div class="list">${list.length ? list.map(s => { const p = payOf(m, s.id) || {}; return `
    <div class="item">${av(s)}<div class="main"><b>${esc(s.name)}</b><small>${esc((group(s.gid) || {}).name || "")} · ${p.paid ? `paid ${esc(p.date ? new Date(p.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "")}` : "waiting"}</small></div>
      <input class="in" style="width:110px;min-height:36px;padding:6px 10px;text-align:right" inputmode="numeric" data-amt="${s.id}" value="${esc(p.amount != null ? p.amount : feeOf(s))}" aria-label="Amount">
      <div class="seg"><button data-pay="${s.id}" data-v="0" aria-pressed="${!p.paid}" class="a">Not paid</button><button data-pay="${s.id}" data-v="1" aria-pressed="${!!p.paid}" class="p">Paid ✓</button></div></div>`; }).join("")
    : `<div class="empty"><span class="big">${ICON("card")}</span>No students for this month.</div>`}</div></div>
  <p class="small muted">Set each group’s monthly price in Groups, or a student’s own price on the student. The amount box lets you write a different sum for one month (a discount, a half month).</p>`;
}
function setPaid(sid, paid, amount) {
  const m = ui.month; D.pay[m] = D.pay[m] || {};
  const s = D.students.find(x => x.id === sid); if (!s) return;
  const cur = D.pay[m][sid] || {};
  D.pay[m][sid] = Object.assign(cur, { paid: !!paid, amount: amount != null ? amount : (cur.amount != null ? cur.amount : feeOf(s)), date: paid ? (cur.paid ? cur.date : Date.now()) : null });
  changed();
}

/* ================= GROUPS ================= */
function vGroups() {
  return `<div class="row between"><div><p class="eb">Groups</p><h1 class="h1">My <em>groups</em></h1></div><button class="btn rose" data-act="group">${ICON("plus")} Add group</button></div>
  <p class="sub">Each group says how many classes a week it needs and when it likes to come. The room planner uses this.</p>
  <section class="grid g3">${D.groups.map(g => { const nl = nextLesson(g), done = Object.keys(D.taught[g.id] || {}).length; return `
    <button class="card lcard" data-act="group" data-g="${g.id}" style="text-align:left"><span class="bar" style="background:${g.color}"></span>
      <div class="row between"><h2 class="h2">${esc(g.name)}</h2><span class="pill info">${studentsOf(g.id).length} students</span></div>
      <p class="tag">${g.perWeek || 0} × a week · ${R.hm(+g.len || 1.5).replace(/^0/, "")} h · about ${R.hm(+g.pref || 14)}${g.days && g.days.length ? " · " + g.days.map(d => R.DAYS[d]).join(", ") : ""}</p>
      <p class="tag">${money(g.fee || D.fee || 0)} ${esc(D.currency)} a month</p>
      <div style="height:8px;border-radius:9px;background:var(--bg2);overflow:hidden"><i style="display:block;height:100%;width:${Math.round(done / P.all.length * 100)}%;background:${g.color}"></i></div>
      <p class="tag">${done}/${P.all.length} lessons taught${nl ? ` · next: Lesson ${nl.n}, ${esc(nl.units)}` : " · course finished"}</p></button>`; }).join("")}
    ${D.groups.length ? "" : `<div class="card empty" style="grid-column:1/-1"><span class="big">${ICON("grid")}</span>No groups yet.</div>`}</section>
  <div class="card"><h2 class="h3">Default price</h2><div class="row" style="margin-top:8px"><input class="in" style="max-width:180px" inputmode="numeric" id="dfee" value="${esc(D.fee || "")}" placeholder="e.g. 300000"><input class="in" style="max-width:120px" id="dcur" value="${esc(D.currency)}"><button class="btn sm soft" data-act="dfee">Save</button></div></div>`;
}
function groupForm(id) {
  const g = group(id) || { name: "", perWeek: 3, len: 1.5, pref: 10, days: [], fee: "", color: COLORS[D.groups.length % COLORS.length] };
  modal(`<form class="sheet" data-form="group" data-id="${esc(id || "")}">
    <div class="row between"><h2 class="h2">${id ? "Edit group" : "New group"}</h2><button type="button" class="icon" data-close aria-label="Close">${ICON("x")}</button></div>
    <div class="fgrid">
      <label class="f full">Group name<input class="in" name="name" required value="${esc(g.name)}" placeholder="e.g. Morning A1"></label>
      <label class="f">Classes a week<input class="in" name="perWeek" type="number" min="0" max="6" value="${esc(g.perWeek)}"></label>
      <label class="f">Class length (hours)<select class="in" name="len">${[1, 1.5, 2, 2.5, 3].map(x => `<option value="${x}" ${+g.len === x ? "selected" : ""}>${R.hm(x)}</option>`).join("")}</select></label>
      <label class="f">Best start time<input class="in" name="pref" type="time" step="1800" value="${R.hm(+g.pref || 10)}"></label>
      <label class="f">Monthly price (${esc(D.currency)})<input class="in" name="fee" inputmode="numeric" value="${esc(g.fee || "")}" placeholder="${esc(money(D.fee || 0))}"></label>
      <div class="f full">Days the group can come <span class="small muted" style="font-weight:600">(none ticked = any day)</span>
        <div class="chips">${[1, 2, 3, 4, 5, 6].map(d => `<label class="chip" style="cursor:pointer"><input type="checkbox" name="d${d}" ${(g.days || []).includes(d) ? "checked" : ""}> ${R.DAYS[d]}</label>`).join("")}</div></div>
      <div class="f full">Colour<div class="chips">${COLORS.map(c => `<label style="cursor:pointer"><input type="radio" name="color" value="${c}" ${c === g.color ? "checked" : ""} style="position:absolute;opacity:0"><span style="display:inline-block;width:32px;height:32px;border-radius:50%;background:${c};box-shadow:${c === g.color ? "0 0 0 3px var(--card),0 0 0 5px " + c : "none"}"></span></label>`).join("")}</div></div>
    </div>
    <div class="row between">${id ? `<button type="button" class="btn bad sm" data-act="delgroup" data-g="${id}">Delete group</button>` : "<span></span>"}<button class="btn rose" type="submit">Save</button></div>
  </form>`);
  $$('#modal input[name="color"]').forEach(r => r.addEventListener("change", () => $$('#modal input[name="color"]').forEach(x => { x.nextElementSibling.style.boxShadow = x.checked ? `0 0 0 3px var(--card),0 0 0 5px ${x.value}` : "none"; })));
}

/* ================= ROOM ================= */
function vRoom() {
  const wk = ui.week, w = (ROOMDOC.weeks || {})[wk], cl = R.clashes(ROOMDOC, wk, D.groups);
  const mon = R.parse(wk), sun = new Date(mon); sun.setDate(sun.getDate() + 6);
  const isThis = wk === R.key(R.monday(today()));
  const need = D.groups.filter(g => g.perWeek > 0).map(g => ({ g, have: ((w && w.sessions) || []).filter(s => s.gid === g.id).length })).filter(x => x.have < x.g.perWeek);
  return `<div class="row between"><div><p class="eb">${esc(SITE.room)} · shared with ${esc(SITE.partner)}</p><h1 class="h1">Room <em>plan</em></h1></div>
    <div class="row"><button class="icon" data-act="week" data-d="-7" aria-label="Previous week">${ICON("left")}</button><button class="btn sm soft" data-act="week" data-d="0">${isThis ? "This week" : "Go to this week"}</button><button class="icon" data-act="week" data-d="7" aria-label="Next week">${ICON("right")}</button></div></div>
  <div class="card" style="padding:14px 16px"><div class="row between">
    <div><b class="h3">${mon.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} – ${sun.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</b>
      <p class="small muted">${w ? `${(w.sessions || []).length} of your classes · ${(w.partner || []).length} of ${esc(SITE.partner)}’s` : `Not planned yet: it starts from your usual week.`}</p></div>
    <div class="row"><button class="btn rose" data-act="autoplan">${ICON("sparkle")} Plan the week automatically</button><button class="btn sm soft" data-act="copyplan">${ICON("copy")} Copy as message</button></div></div></div>
  ${cl.length ? `<div class="card" style="border-color:var(--bad);background:var(--bad2)"><b style="color:var(--bad)">${cl.length} clash${cl.length > 1 ? "es" : ""}:</b> ${cl.map(([a, b]) => `${R.DAYS[a.day]} ${R.hm(Math.max(a.from, b.from))}: ${esc(a.who === "me" ? a.label : a.who === "partner" ? SITE.partner : "you are busy")} and ${esc(b.who === "me" ? b.label : b.who === "partner" ? SITE.partner : "you are busy")}`).join(" · ")}</div>` : ""}
  ${need.length && w ? `<div class="card" style="background:var(--sun2);border-color:transparent"><b>Still to place:</b> ${need.map(x => `${esc(x.g.name)} (${x.have}/${x.g.perWeek})`).join(", ")}. Press “Plan the week automatically”, or tap an empty time to add a class.</div>` : ""}
  <div class="legend"><span><i style="background:var(--rose)"></i>Your classes</span><span><i style="background:var(--lav2);border:1.5px solid var(--lav)"></i>${esc(SITE.partner)}</span><span><i style="background:repeating-linear-gradient(135deg,var(--bg2) 0 3px,var(--card) 3px 6px);border:1.5px dashed var(--sub)"></i>You are busy</span><span class="row" style="gap:4px">${ICON("lock")} stays when re-planning</span></div>
  <div class="rscroll"><div id="rgrid"></div></div>
  <p class="small muted">Tap an empty time to add your class, ${esc(SITE.partner)}’s class or a busy time. Tap a block to move, lock or remove it. The automatic plan keeps ${esc(SITE.partner)}’s classes and your locked classes, then finds the best free times for every group (same time each day, spread over the week).</p>
  <div class="grid g2">
    <div class="card"><h2 class="h3">${esc(SITE.partner)}’s usual week</h2><p class="small muted" style="margin:4px 0 8px">New weeks start from this. Change a single week on the grid above.</p>
      <div class="list">${(ROOMDOC.partner || []).slice().sort((a, b) => a.day - b.day || a.from - b.from).map((b, i) => `<div class="item"><div class="main"><b>${R.DAYS[b.day]} ${R.hm(b.from)}–${R.hm(b.to)}</b><small>${esc(b.label || "")}</small></div><button class="icon" data-act="deltpl" data-k="partner" data-i="${ROOMDOC.partner.indexOf(b)}" aria-label="Remove">✕</button></div>`).join("") || `<p class="muted small">Nothing yet.</p>`}</div>
      <button class="btn sm soft" style="margin-top:8px" data-act="addtpl" data-k="partner">${ICON("plus")} Add ${esc(SITE.partner)}’s class</button></div>
    <div class="card"><h2 class="h3">When you can’t teach (usual week)</h2><p class="small muted" style="margin:4px 0 8px">Another job, the children’s school run… the planner keeps these free.</p>
      <div class="list">${(ROOMDOC.busy || []).slice().sort((a, b) => a.day - b.day || a.from - b.from).map(b => `<div class="item"><div class="main"><b>${R.DAYS[b.day]} ${R.hm(b.from)}–${R.hm(b.to)}</b><small>${esc(b.label || "")}</small></div><button class="icon" data-act="deltpl" data-k="busy" data-i="${ROOMDOC.busy.indexOf(b)}" aria-label="Remove">✕</button></div>`).join("") || `<p class="muted small">Nothing yet.</p>`}</div>
      <button class="btn sm soft" style="margin-top:8px" data-act="addtpl" data-k="busy">${ICON("plus")} Add a busy time</button></div>
  </div>
  <div class="card"><div class="row between"><div><h2 class="h3">Room hours</h2><p class="small muted">The room is open from <b>${R.hm(ROOMDOC.open)}</b> to <b>${R.hm(ROOMDOC.close)}</b>, ${ROOMDOC.gap ? `with ${ROOMDOC.gap * 60} minutes between classes` : "classes can follow each other directly"}.</p></div><button class="btn sm soft" data-act="roomhours">Change</button></div>
    <p class="small row" style="margin-top:10px;gap:6px">${ICON("link")} ${esc(SITE.partner)} can see the plan (no student data) at <a href="../room/" target="_blank">${esc(location.origin)}/room/</a></p></div>`;
}
function drawGrid() {
  const wk = ui.week, el = $("#rgrid"); if (!el) return;
  const days = (ROOMDOC.days || [1, 2, 3, 4, 5, 6]), open = ROOMDOC.open, close = ROOMDOC.close, step = 0.5, rowh = 26;
  const all = R.blocks(ROOMDOC, wk, D.groups), cl = R.clashes(ROOMDOC, wk, D.groups);
  const isClash = b => cl.some(([a, c]) => (a.day === b.day && a.from === b.from && a.who === b.who) || (c.day === b.day && c.from === b.from && c.who === b.who));
  const tkey = dkey(today());
  let h = `<div class="rgrid" style="--nd:${days.length};--rowh:${rowh}px"><div class="rhead"></div>`;
  days.forEach(d => { const dt = R.dateOf(wk, d); h += `<div class="rhead ${dkey(dt) === tkey ? "today" : ""}">${R.DAYS[d]}<small>${dt.getDate()} ${dt.toLocaleDateString("en-GB", { month: "short" })}</small></div>`; });
  h += `<div>${Array.from({ length: (close - open) / step }, (_, i) => `<div class="rcell" style="border:0">${(open + i * step) % 1 === 0 ? `<div class="rtime">${R.hm(open + i * step)}</div>` : ""}</div>`).join("")}</div>`;
  days.forEach(d => {
    h += `<div class="rcol">${Array.from({ length: (close - open) / step }, (_, i) => `<div class="rcell ${(open + i * step) % 1 === 0 ? "hour" : ""}" data-cell="${d}:${open + i * step}"></div>`).join("")}`;
    all.filter(b => b.day === d).forEach(b => {
      const top = (b.from - open) / step * rowh + 1, ht = Math.max(rowh - 2, (b.to - b.from) / step * rowh - 3);
      const g = b.who === "me" ? group(b.gid) : null;
      h += `<button class="blk ${b.who} ${isClash(b) ? "clash" : ""}" style="top:${top}px;height:${ht}px${g && g.color ? `;background:${g.color}` : ""}" data-blk="${b.who}" data-day="${b.day}" data-from="${b.from}" ${b.gid ? `data-gid="${b.gid}"` : ""}>${b.locked ? '<span class="lk">${ICON("lock")}</span>' : ""}${esc(b.who === "partner" ? SITE.partner : b.who === "busy" ? "Busy" : b.label)}<small>${R.hm(b.from)}–${R.hm(b.to)}${b.who !== "me" && b.label ? " · " + esc(b.label) : ""}</small></button>`;
    });
    h += `</div>`;
  });
  el.innerHTML = h + `</div>`;
  /* a line at the current time in today's column */
  const now = today(), hNow = now.getHours() + now.getMinutes() / 60, di = days.indexOf(now.getDay());
  if (R.key(R.monday(now)) === wk && di > -1 && hNow >= open && hNow <= close) {
    const col = el.querySelectorAll(".rcol")[di];
    if (col) col.insertAdjacentHTML("beforeend", `<div class="nowline" style="top:${(hNow - open) / step * rowh}px" title="Now ${R.hm(hNow)}"></div>`);
  }
}
function blockForm(o) {
  /* o: { mode: "new" | "edit", who, day, from, to, gid, label, locked, list, index } */
  const timeOpts = sel => { let s = ""; for (let t = ROOMDOC.open; t <= ROOMDOC.close + 1e-9; t += 0.5) s += `<option value="${t}" ${Math.abs(t - sel) < 1e-6 ? "selected" : ""}>${R.hm(t)}</option>`; return s; };
  modal(`<form class="sheet" data-form="block">
    <div class="row between"><h2 class="h2">${o.mode === "new" ? "Add to the room plan" : "Change this time"}</h2><button type="button" class="icon" data-close aria-label="Close">${ICON("x")}</button></div>
    <div class="seg" role="group">${[["me", "My class"], ["partner", SITE.partner + "’s class"], ["busy", "I’m busy"]].map(([k, t]) => `<button type="button" data-who="${k}" aria-pressed="${o.who === k}">${esc(t)}</button>`).join("")}</div>
    <div class="fgrid">
      <label class="f full" data-show="me">Group<select class="in" name="gid">${D.groups.map(g => `<option value="${g.id}" ${g.id === o.gid ? "selected" : ""}>${esc(g.name)}</option>`).join("")}</select></label>
      <label class="f full" data-show="partner busy">Label<input class="in" name="label" value="${esc(o.label || "")}" placeholder="e.g. Group A"></label>
      <label class="f">Day<select class="in" name="day">${(ROOMDOC.days || [1, 2, 3, 4, 5, 6]).map(d => `<option value="${d}" ${d === o.day ? "selected" : ""}>${R.DAYS[d]} ${R.dateOf(ui.week, d).getDate()}</option>`).join("")}</select></label>
      <label class="f">From<select class="in" name="from">${timeOpts(o.from)}</select></label>
      <label class="f">To<select class="in" name="to">${timeOpts(o.to)}</select></label>
      <label class="f" data-show="me" style="flex-direction:row;align-items:center;gap:8px;align-self:end"><input type="checkbox" name="locked" ${o.locked || o.mode === "new" ? "checked" : ""}> Keep it here when re-planning</label>
    </div>
    <div class="row between">${o.mode === "edit" ? `<button type="button" class="btn bad sm" data-act="delblk">Remove</button>` : "<span></span>"}<button class="btn rose" type="submit">Save</button></div>
  </form>`);
  const f = $('#modal form');
  f._o = o;
  const show = who => { o.who = who; $$("[data-who]", f).forEach(b => b.setAttribute("aria-pressed", b.dataset.who === who)); $$("[data-show]", f).forEach(x => { x.hidden = !x.dataset.show.split(" ").includes(who); }); };
  $$("[data-who]", f).forEach(b => b.addEventListener("click", () => show(b.dataset.who)));
  show(o.who);
  if (o.mode === "edit") $$("[data-who]", f).forEach(b => { if (b.dataset.who !== o.who) b.disabled = true; });
}
function tplForm(kind) {
  const timeOpts = sel => { let s = ""; for (let t = ROOMDOC.open; t <= ROOMDOC.close + 1e-9; t += 0.5) s += `<option value="${t}" ${Math.abs(t - sel) < 1e-6 ? "selected" : ""}>${R.hm(t)}</option>`; return s; };
  modal(`<form class="sheet" data-form="tpl" data-k="${kind}">
    <div class="row between"><h2 class="h2">${kind === "partner" ? esc(SITE.partner) + "’s usual class" : "Usual busy time"}</h2><button type="button" class="icon" data-close aria-label="Close">${ICON("x")}</button></div>
    <div class="fgrid">
      <div class="f full">Days<div class="chips">${(ROOMDOC.days || [1, 2, 3, 4, 5, 6]).map(d => `<label class="chip" style="cursor:pointer"><input type="checkbox" name="d${d}"> ${R.DAYS[d]}</label>`).join("")}</div></div>
      <label class="f">From<select class="in" name="from">${timeOpts(14)}</select></label>
      <label class="f">To<select class="in" name="to">${timeOpts(15.5)}</select></label>
      <label class="f full">Label<input class="in" name="label" placeholder="${kind === "partner" ? "e.g. Group A" : "e.g. school run"}"></label>
    </div>
    <label class="f" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="apply" checked> Also add it to the week on screen</label>
    <button class="btn rose" type="submit">Save</button></form>`);
}

/* ================= LESSONS ================= */
function vLessons() {
  return `<div><p class="eb">${esc(P.course)} · two units in one lesson</p><h1 class="h1">The <em>lessons</em></h1></div>
  <p class="sub">“Present” opens the lesson for the board (with teams, scores and games). Students see a lesson only after you press “Open for students”, then they can follow it on their phones.</p>
  <section class="grid g2">${P.all.map(l => { const open = OPEN.includes(String(l.n)); return `
    <div class="card lcard"><span class="bar" style="background:${COLORS[(l.n - 1) % COLORS.length]}"></span>
      <div class="row between"><span class="num">Lesson ${l.n} · ${esc(l.units)}</span>${l.ready ? (open ? `<span class="pill ok">Open for students</span>` : `<span class="pill info">Ready</span>`) : `<span class="pill wait">Being written</span>`}</div>
      <h2 class="h2">${esc(l.title)}</h2>
      <p class="tag"><b>Grammar:</b> ${esc(l.focus)}</p><p class="tag"><b>Words:</b> ${esc(l.words)}</p>
      ${D.groups.length ? `<div class="chips">${D.groups.map(g => { const d = (D.taught[g.id] || {})[l.n]; return `<button class="chip" data-taught="${g.id}:${l.n}" aria-pressed="${!!d}" title="Mark as taught">${d ? "✓ " : ""}${esc(g.name)}${d ? " · " + new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : ""}</button>`; }).join("")}</div>` : ""}
      <textarea class="in" data-lnote="${l.n}" placeholder="My notes for this lesson…" style="min-height:60px">${esc((D.lnotes || {})[l.n] || "")}</textarea>
      <div class="row">${l.ready ? `<a class="btn rose sm" href="../${l.folder}" target="_blank" rel="noopener">${ICON("play")} Present</a><button class="btn sm ${open ? "soft" : "sage"}" data-act="open" data-n="${l.n}">${open ? "Close for students" : "Open for students"}</button>${l.hw ? `<a class="btn sm soft" href="../${l.folder}homework.pdf" target="_blank">📝 Homework PDF</a>` : ""}` : `<span class="small muted">This lesson is being written. It will be ready before you reach it.</span>`}</div>
    </div>`; }).join("")}</section>`;
}

/* ================= GAMES & TOOLS ================= */
function vTools() {
  return `<div><p class="eb">Games and classroom tools</p><h1 class="h1">Games &amp; <em>tools</em></h1></div>
  <section class="grid g3">
    <a class="card lcard" href="../live/" target="_blank" style="text-decoration:none"><span class="bar" style="background:var(--rose)"></span><span class="ticon" style="background:var(--rose2);color:var(--rose)">${ICON("trophy")}</span><h2 class="h2">Live class quiz</h2><p class="tag">Students join on their phones with a code, the board shows the race. Questions from every lesson.</p></a>
    <a class="card lcard" href="../games/" target="_blank" style="text-decoration:none"><span class="bar" style="background:var(--sage)"></span><span class="ticon" style="background:var(--sage2);color:var(--sage)">${ICON("letters")}</span><h2 class="h2">Word games</h2><p class="tag">Memory cards, word scramble, hangman and “odd one out” with Navigate A1 words. Good for the board or for phones.</p></a>
    <a class="card lcard" href="../lessons/01/" target="_blank" style="text-decoration:none"><span class="bar" style="background:var(--lav)"></span><span class="ticon" style="background:var(--lav2);color:var(--lav)">${ICON("book")}</span><h2 class="h2">Games inside lessons</h2><p class="tag">Every lesson ends with Quiz Board, Spin the Wheel, Sentence Builder, Mime and Grammar Auction, with team scores.</p></a>
  </section>
  <section class="grid g3">
    <div class="card"><h2 class="h3 row" style="gap:8px">${ICON("dice")} Pick a student</h2><select class="in" id="pickg" style="margin-top:8px">${D.groups.map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join("")}</select>
      <div id="pickout" style="font:600 30px var(--display);text-align:center;padding:16px 0;min-height:76px">?</div><button class="btn rose" style="width:100%" data-act="pick">Pick!</button></div>
    <div class="card"><h2 class="h3 row" style="gap:8px">${ICON("timer")} Timer</h2><div id="tout" style="font:600 48px var(--display);text-align:center;padding:8px 0;font-variant-numeric:tabular-nums">05:00</div>
      <div class="chips" style="justify-content:center">${[1, 2, 3, 5, 10].map(m => `<button class="chip" data-timer="${m}">${m} min</button>`).join("")}</div>
      <div class="row" style="justify-content:center;margin-top:10px"><button class="btn sage sm" data-act="tgo">Start</button><button class="btn soft sm" data-act="tstop">Stop</button></div></div>
    <div class="card"><h2 class="h3 row" style="gap:8px">${ICON("teams")} Make teams</h2><div class="row" style="margin-top:8px;flex-wrap:nowrap"><select class="in" id="teamg">${D.groups.map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join("")}</select><select class="in" id="teamn" style="width:90px">${[2, 3, 4].map(n => `<option>${n}</option>`).join("")}</select></div>
      <button class="btn rose" style="width:100%;margin-top:10px" data-act="teams">Mix them!</button><div id="teamout" class="small" style="margin-top:10px"></div></div>
  </section>`;
}
let timer = { left: 300, end: 0, iv: 0 };
function showTimer() { const el = $("#tout"); if (!el) return; const s = Math.max(0, Math.ceil(timer.end ? (timer.end - Date.now()) / 1000 : timer.left)); el.textContent = `${pad(Math.floor(s / 60))}:${pad(s % 60)}`; el.style.color = s <= 10 && timer.end ? "var(--bad)" : ""; if (timer.end && s <= 0) { clearInterval(timer.iv); timer.end = 0; timer.left = 0; beep(); } }
function beep() { try { const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain(); o.connect(g); g.connect(a.destination); o.frequency.value = 660; g.gain.value = .2; o.start(); setTimeout(() => { o.frequency.value = 880; }, 250); setTimeout(() => { o.stop(); a.close(); }, 700); } catch (e) {} }
function pickFrom(gid, out) {
  const list = studentsOf(gid); if (!list.length) { out.textContent = "No students"; return; }
  let i = 0, n = 14 + Math.floor(Math.random() * list.length);
  const tick = () => { out.textContent = list[i++ % list.length].name; if (--n > 0) setTimeout(tick, 60 + (14 - Math.min(14, n)) * 18); else out.style.color = "var(--rose)"; };
  out.style.color = ""; tick();
}

/* ================= MORE ================= */
function vMore() {
  return `<div><p class="eb">More</p><h1 class="h1">Settings</h1></div>
  <section class="grid g2">
    <div class="card"><h2 class="h3">Website</h2><p class="small muted" style="margin:6px 0">Name: <b>${esc(SITE.name)}</b>. The name is set in <code>lessons/site.js</code> (one line) until we choose the final one.</p>
      <div class="row"><a class="btn sm soft" href="../" target="_blank">Open the student page</a><a class="btn sm soft" href="../room/" target="_blank">Open the room page</a></div></div>
    <div class="card"><h2 class="h3">Password</h2>${LOCAL ? `<p class="small muted">Not used on this device (no server).</p>` : `<form class="fgrid" data-form="pw" style="margin-top:8px"><label class="f">Old password<input class="in" type="password" name="old" autocomplete="current-password" required></label><label class="f">New password<input class="in" type="password" name="pw" minlength="6" autocomplete="new-password" required></label><button class="btn sm soft full" type="submit">Change password</button></form>`}</div>
    <div class="card"><h2 class="h3">Backup</h2><p class="small muted" style="margin:6px 0">Download everything (students, payments, room plan) as one file, or load a file back.</p>
      <div class="row"><button class="btn sm soft" data-act="export">${ICON("download")} Download backup</button><label class="btn sm soft">${ICON("upload")} Load backup<input type="file" accept=".json,application/json" id="imp" hidden></label></div></div>
    <div class="card"><h2 class="h3">This device</h2><p class="small muted" style="margin:6px 0">Signed in as the teacher. Lesson pages open in presenter mode here.</p>
      <div class="row"><button class="btn sm soft" data-act="signout">Sign out</button>${D.demo ? `<button class="btn sm bad" data-act="cleardemo">Remove the example students</button>` : ""}</div></div>
  </section>`;
}

/* ================= modal ================= */
function modal(html) { const m = $("#modal"); m.innerHTML = html; m.hidden = false; const f = m.querySelector("input:not([type=checkbox]):not([type=radio]),select"); if (f && matchMedia("(pointer:fine)").matches) f.focus(); }
function close() { const m = $("#modal"); m.hidden = true; m.innerHTML = ""; }
$("#modal").addEventListener("click", e => { if (e.target.id === "modal" || e.target.closest("[data-close]")) close(); });
addEventListener("keydown", e => {
  if (e.key === "Escape") { if (!$("#modal").hidden) close(); const q = $(".qs"); if (q) q.remove(); return; }
  const typing = /input|textarea|select/i.test((e.target.tagName || "")) || e.target.isContentEditable;
  if (!$("#page") || typing || !$("#modal").hidden || $(".qs")) return;
  if (e.key === "/" || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) { e.preventDefault(); quickSearch(); return; }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (/^[1-9]$/.test(e.key)) { location.hash = TABS[+e.key - 1][0]; return; }
  if (e.key === "n") { e.preventDefault(); studentForm(); }
});
/* quick search: students, groups, lessons and pages, from anywhere ( / or Ctrl+K ) */
function quickSearch() {
  const box = document.createElement("div"); box.className = "qs";
  box.innerHTML = `<div class="box" role="dialog" aria-label="Search"><input placeholder="Search students, groups, lessons…" aria-label="Search"><div class="res"></div><p class="small muted" style="padding:8px 16px 12px"><kbd>↑</kbd> <kbd>↓</kbd> to move · <kbd>Enter</kbd> to open · <kbd>Esc</kbd> to close</p></div>`;
  document.body.appendChild(box);
  const inp = box.querySelector("input"), res = box.querySelector(".res");
  let items = [], sel = 0;
  const all = () => [
    ...TABS.map(([k, ic, t]) => ({ ic, t, sub: "Page", go: () => { location.hash = k; } })),
    ...D.students.map(s => ({ av: s, t: s.name, sub: ((group(s.gid) || {}).name || "No group") + (s.phone ? " · " + s.phone : ""), go: () => { location.hash = "students"; setTimeout(() => studentForm(s.id), 50); } })),
    ...D.groups.map(g => ({ ic: "grid", t: g.name, sub: "Group · " + studentsOf(g.id).length + " students", go: () => { location.hash = "groups"; setTimeout(() => groupForm(g.id), 50); } })),
    ...P.all.map(l => ({ ic: "book", t: "Lesson " + l.n + " · " + l.title, sub: l.units, go: () => { location.hash = "lessons"; } }))
  ];
  const draw = () => {
    const q = inp.value.trim().toLowerCase();
    items = all().filter(x => !q || (x.t + " " + x.sub).toLowerCase().includes(q)).slice(0, 12);
    sel = Math.min(sel, Math.max(0, items.length - 1));
    res.innerHTML = items.map((x, i) => `<button data-i="${i}" class="${i === sel ? "on" : ""}">${x.av ? av(x.av).replace('class="av"', 'class="av" style="width:32px;height:32px;font-size:12px;background:' + colorOf(x.av.name) + '"') : `<span class="icon" style="width:32px;height:32px">${ICON(x.ic)}</span>`}<span style="min-width:0"><b style="display:block">${esc(x.t)}</b><small class="muted">${esc(x.sub)}</small></span></button>`).join("") || `<p class="muted small" style="padding:14px">Nothing found.</p>`;
  };
  const go = i => { const x = items[i]; box.remove(); if (x) x.go(); };
  inp.addEventListener("input", () => { sel = 0; draw(); });
  inp.addEventListener("keydown", e => {
    if (e.key === "ArrowDown") { e.preventDefault(); sel = Math.min(items.length - 1, sel + 1); draw(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(0, sel - 1); draw(); }
    else if (e.key === "Enter") { e.preventDefault(); go(sel); }
  });
  res.addEventListener("click", e => { const b = e.target.closest("[data-i]"); if (b) go(+b.dataset.i); });
  box.addEventListener("click", e => { if (e.target === box) box.remove(); });
  draw(); inp.focus();
}
/* "Class now" / "Next class in 40 min" on the Today page, kept fresh */
function tickLive() {
  const el = $("#live"); if (!el) return;
  const now = today(), h = now.getHours() + now.getMinutes() / 60, cls = todaysClasses(now);
  const cur = cls.find(s => s.from <= h && h < s.to), nxt = cls.find(s => s.from > h);
  const span = el.querySelector("span");
  if (cur) { span.textContent = `${group(cur.gid).name} is on now · until ${R.hm(cur.to)}`; el.hidden = false; }
  else if (nxt) { const m = Math.round((nxt.from - h) * 60); span.textContent = `Next: ${group(nxt.gid).name} in ${m >= 60 ? Math.floor(m / 60) + " h " + (m % 60 ? m % 60 + " min" : "") : m + " min"} · ${R.hm(nxt.from)}`; el.hidden = false; }
  else el.hidden = true;
  clearTimeout(tickLive.t); tickLive.t = setTimeout(tickLive, 30000);
}

function attendance(gid, date = dkey(today())) {
  const g = group(gid), list = studentsOf(gid), cur = ((D.att[date] || {})[gid]) || {};
  modal(`<div class="sheet"><div class="row between"><div><p class="eb">${esc(new Date(date).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }))}</p><h2 class="h2">${esc(g.name)} · attendance</h2></div><button type="button" class="icon" data-close aria-label="Close">${ICON("x")}</button></div>
    <div class="list">${list.map(s => `<div class="item">${av(s)}<div class="main"><b>${esc(s.name)}</b></div><div class="seg" data-att="${s.id}">${[["p", "Here"], ["l", "Late"], ["a", "Absent"]].map(([k, t]) => `<button class="${k}" data-v="${k}" aria-pressed="${cur[s.id] === k}">${t}</button>`).join("")}</div></div>`).join("") || `<div class="empty">No students in this group.</div>`}</div>
    <div class="row between"><button class="btn soft sm" data-act="allhere" data-g="${gid}">Everyone is here</button><button class="btn rose" data-close>Done</button></div></div>`);
  $("#modal").dataset.date = date; $("#modal").dataset.gid = gid;
}

/* ================= events ================= */
document.addEventListener("click", async e => {
  const t = e.target.closest("[data-act],[data-sg],[data-pg],[data-pay],[data-taught],[data-timer],[data-blk],[data-cell],.seg[data-att] button");
  if (!t) return;
  if (t.matches(".seg[data-att] button")) {
    const sid = t.closest("[data-att]").dataset.att, m = $("#modal"), date = m.dataset.date, gid = m.dataset.gid;
    D.att[date] = D.att[date] || {}; D.att[date][gid] = D.att[date][gid] || {};
    const v = t.dataset.v; if (D.att[date][gid][sid] === v) delete D.att[date][gid][sid]; else D.att[date][gid][sid] = v;
    $$("button", t.parentElement).forEach(b => b.setAttribute("aria-pressed", D.att[date][gid][sid] === b.dataset.v));
    changed(); return;
  }
  if (t.dataset.sg != null) { ui.sgroup = t.dataset.sg; render(); return; }
  if (t.dataset.pg != null) { ui.pgroup = t.dataset.pg; render(); return; }
  if (t.dataset.pay) {
    const sid = t.dataset.pay, amt = $(`[data-amt="${sid}"]`), was = (payOf(ui.month, sid) || {}).paid, now = t.dataset.v === "1";
    setPaid(sid, now, amt ? +amt.value.replace(/\D/g, "") : null); render();
    const row = $(`[data-amt="${sid}"]`); if (row && now && !was) { row.closest(".item").classList.add("flash"); }
    if (now && !was) {
      const left = active().filter(x => (!x.start || x.start.slice(0, 7) <= ui.month) && !(payOf(ui.month, x.id) || {}).paid).length;
      if (!left && window.AMBIENT) { const r = t.getBoundingClientRect(); AMBIENT.confetti(r.left + r.width / 2, r.top); toast("Everyone has paid this month!"); }
      else toast("Marked as paid", { label: "Undo", run: () => { setPaid(sid, false); render(); } });
    }
    return;
  }
  if (t.dataset.taught) {
    const [gid, n] = t.dataset.taught.split(":"); D.taught[gid] = D.taught[gid] || {};
    if (D.taught[gid][n]) delete D.taught[gid][n]; else D.taught[gid][n] = Date.now();
    changed(); render(); return;
  }
  if (t.dataset.timer) { clearInterval(timer.iv); timer = { left: +t.dataset.timer * 60, end: 0, iv: 0 }; showTimer(); return; }
  if (t.dataset.blk) {
    const wk = ui.week, w = R.week(ROOMDOC, wk), who = t.dataset.blk, day = +t.dataset.day, from = +t.dataset.from;
    const list = who === "me" ? w.sessions : who === "partner" ? w.partner : w.busy;
    const index = list.findIndex(b => b.day === day && Math.abs(b.from - from) < 1e-6 && (who !== "me" || b.gid === t.dataset.gid));
    const b = list[index]; if (!b) return;
    blockForm(Object.assign({ mode: "edit", who, list, index }, b)); return;
  }
  if (t.dataset.cell) {
    const [day, from] = t.dataset.cell.split(":").map(Number);
    blockForm({ mode: "new", who: D.groups.length ? "me" : "partner", day, from, to: Math.min(ROOMDOC.close, from + 1.5), gid: (D.groups[0] || {}).id, label: "" }); return;
  }
  const a = t.dataset.act;
  if (a === "search") { quickSearch(); return; }
  if (a === "demo") { loadDemo(); return; }
  if (a === "student") { studentForm(t.dataset.s); return; }
  if (a === "group") { groupForm(t.dataset.g); return; }
  if (a === "att") { attendance(t.dataset.g); return; }
  if (a === "allhere") { const date = $("#modal").dataset.date, gid = t.dataset.g; D.att[date] = D.att[date] || {}; D.att[date][gid] = {}; studentsOf(gid).forEach(s => { D.att[date][gid][s.id] = "p"; }); changed(); attendance(gid, date); return; }
  if (a === "pick") {
    const gid = t.dataset.g || ($("#pickg") || {}).value;
    if (t.dataset.g) { modal(`<div class="sheet" style="text-align:center"><p class="eb">${esc((group(gid) || {}).name || "")}</p><div id="pickout2" style="font:600 clamp(34px,8vw,56px) var(--display);padding:30px 0">?</div><div class="row" style="justify-content:center"><button class="btn rose" data-act="pick2" data-g="${gid}">Pick again</button><button class="btn soft" data-close>Close</button></div></div>`); pickFrom(gid, $("#pickout2")); }
    else if (gid) pickFrom(gid, $("#pickout"));
    return;
  }
  if (a === "pick2") { pickFrom(t.dataset.g, $("#pickout2")); return; }
  if (a === "tgo") { if (!timer.end) { timer.end = Date.now() + (timer.left || 300) * 1000; clearInterval(timer.iv); timer.iv = setInterval(showTimer, 250); } return; }
  if (a === "tstop") { if (timer.end) { timer.left = Math.max(0, Math.ceil((timer.end - Date.now()) / 1000)); timer.end = 0; clearInterval(timer.iv); } showTimer(); return; }
  if (a === "teams") {
    const list = studentsOf($("#teamg").value).map(s => s.name).sort(() => Math.random() - .5), n = +$("#teamn").value, teams = Array.from({ length: n }, () => []);
    list.forEach((s, i) => teams[i % n].push(s));
    $("#teamout").innerHTML = teams.map((tm, i) => `<p style="margin-top:6px"><b style="color:${COLORS[i]}">Team ${i + 1}:</b> ${esc(tm.join(", ") || "—")}</p>`).join(""); return;
  }
  if (a === "paytoggle") { ui.month = mkey(today()); const s = t.dataset.s; setPaid(s, true); toast("Marked as paid"); render(); return; }
  if (a === "month") { const d = +t.dataset.d; ui.month = d ? addMonths(ui.month, d) : mkey(today()); render(); return; }
  if (/^tg(refresh|link|cancel|unlink|report|hwdel|remind)$/.test(a || "")) { tgAction(a, t); return; }
  if (a === "remind") {
    const m = ui.month, names = unpaidList(m).filter(s => !ui.pgroup || s.gid === ui.pgroup);
    const txt = `Assalomu alaykum! 🌸 ${monthName(m)} oyi uchun to‘lov eslatmasi.\nHello! A friendly reminder about the payment for ${monthName(m)}.\n\n` + names.map(s => `• ${s.name}: ${money(feeOf(s))} ${D.currency}`).join("\n") + `\n\nRahmat! Thank you! — ${SITE.teacher}`;
    copy(txt, "Reminder copied. Paste it in Telegram."); return;
  }
  if (a === "dfee") { D.fee = +$("#dfee").value.replace(/\D/g, "") || 0; D.currency = $("#dcur").value.trim() || "so’m"; changed(); toast("Saved"); return; }
  if (a === "week") { const d = +t.dataset.d; ui.week = d ? R.key(new Date(R.parse(ui.week).getTime() + d * 864e5 + 36e5)) : R.key(R.monday(today())); ui.week = R.key(R.monday(R.parse(ui.week))); render(); return; }
  if (a === "autoplan") {
    if (!D.groups.some(g => g.perWeek > 0)) { toast("Add a group first (Groups tab)"); return; }
    const r = R.plan(ROOMDOC, ui.week, D.groups); changed("room"); render();
    toast(r.missing.length ? `Planned. ${r.missing.map(x => group(x.gid).name).join(", ")}: not enough free times` : "Planned. Every group has its classes"); return;
  }
  if (a === "copyplan") { copy(R.text(ROOMDOC, ui.week, D.groups, SITE.teacher, SITE.partner), "Room plan copied. Paste it to " + SITE.partner + "."); return; }
  if (a === "addtpl") { tplForm(t.dataset.k); return; }
  if (a === "deltpl") { ROOMDOC[t.dataset.k].splice(+t.dataset.i, 1); changed("room"); render(); return; }
  if (a === "delblk") { const f = $('#modal form'), o = f._o; o.list.splice(o.index, 1); changed("room"); close(); render(); return; }
  if (a === "roomhours") {
    const opts = (sel, lo, hi) => { let s = ""; for (let x = lo; x <= hi; x += 0.5) s += `<option value="${x}" ${x === sel ? "selected" : ""}>${R.hm(x)}</option>`; return s; };
    modal(`<form class="sheet" data-form="hours"><div class="row between"><h2 class="h2">Room hours</h2><button type="button" class="icon" data-close aria-label="Close">${ICON("x")}</button></div>
      <div class="fgrid"><label class="f">Opens<select class="in" name="open">${opts(ROOMDOC.open, 6, 14)}</select></label><label class="f">Closes<select class="in" name="close">${opts(ROOMDOC.close, 14, 23)}</select></label>
      <label class="f">Break between classes<select class="in" name="gap">${[0, 0.25, 0.5].map(x => `<option value="${x}" ${x === (ROOMDOC.gap || 0) ? "selected" : ""}>${x * 60} min</option>`).join("")}</select></label>
      <div class="f">Working days<div class="chips">${[1, 2, 3, 4, 5, 6, 0].map(d => `<label class="chip"><input type="checkbox" name="d${d}" ${(ROOMDOC.days || []).includes(d) ? "checked" : ""}> ${R.DAYS[d]}</label>`).join("")}</div></div></div>
      <button class="btn rose" type="submit">Save</button></form>`); return;
  }
  if (a === "open") {
    const n = String(t.dataset.n), next = OPEN.includes(n) ? OPEN.filter(x => x !== n) : OPEN.concat(n);
    if (LOCAL) { OPEN = next; store.set("clv-open", OPEN); render(); toast("Saved on this device only"); return; }
    t.disabled = true;
    const r = await api("/open", { method: "POST", body: { keys: next } }).catch(() => ({ ok: false, j: {} }));
    if (r.ok) { OPEN = r.j.open; store.set("clv-open", OPEN); toast(OPEN.includes(n) ? `Lesson ${n} is open for students` : `Lesson ${n} is closed`); } else toast("No connection. Try again.");
    render(); return;
  }
  if (a === "delstudent") {
    if (!confirmIn(t, "Delete for ever?")) return;
    const sid = t.dataset.s, before = JSON.stringify({ st: D.students, pay: D.pay });
    const who = (D.students.find(x => x.id === sid) || {}).name || "Student";
    D.students = D.students.filter(s => s.id !== sid); Object.values(D.pay).forEach(m => delete m[sid]); changed(); close(); render();
    toast(`${who} deleted`, { label: "Undo", run: () => { const b = JSON.parse(before); D.students = b.st; D.pay = b.pay; changed(); render(); } });
    return;
  }
  if (a === "delgroup") {
    if (!confirmIn(t, "Sure? Its students stay, without a group")) return;
    const gid = t.dataset.g; D.groups = D.groups.filter(g => g.id !== gid); D.students.forEach(s => { if (s.gid === gid) s.gid = ""; });
    Object.values(ROOMDOC.weeks || {}).forEach(w => { w.sessions = (w.sessions || []).filter(s => s.gid !== gid); });
    changed(); changed("room"); close(); render(); return;
  }
  if (a === "export") {
    const blob = new Blob([JSON.stringify({ app: "navclass", saved: new Date().toISOString(), data: strip(D), room: strip(ROOMDOC) }, null, 1)], { type: "application/json" });
    const u = URL.createObjectURL(blob), l = document.createElement("a"); l.href = u; l.download = `backup-${dkey(today())}.json`; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); return;
  }
  if (a === "signout") { signOut(); return; }
  if (a === "cleardemo") { if (!confirmIn(t, "Remove all example data?")) return; Object.assign(D, EMPTY()); ROOMDOC = R.DEFAULT(); changed(); changed("room"); render(); return; }
});
/* two taps instead of a browser dialog */
function confirmIn(btn, msg) { if (btn.dataset.sure) return true; btn.dataset.sure = "1"; const o = btn.textContent; btn.textContent = msg; setTimeout(() => { if (btn.isConnected) { btn.textContent = o; delete btn.dataset.sure; } }, 3500); return false; }
function copy(txt, msg) {
  const done = () => toast(msg);
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, () => fallback());
  else fallback();
  function fallback() { modal(`<div class="sheet"><h2 class="h2">Copy this text</h2><textarea class="in" style="min-height:260px" readonly>${esc(txt)}</textarea><button class="btn soft" data-close>Close</button></div>`); $("#modal textarea").select(); }
}
document.addEventListener("input", e => {
  const t = e.target;
  if (t.id === "sq") { ui.q = t.value; const pos = t.selectionStart; render(); const n = $("#sq"); n.focus(); n.setSelectionRange(pos, pos); return; }
  if (t.dataset.lnote) { D.lnotes = D.lnotes || {}; D.lnotes[t.dataset.lnote] = t.value; changed(); return; }
});
document.addEventListener("change", e => {
  const t = e.target;
  if (t.dataset.amt) { const m = ui.month, p = payOf(m, t.dataset.amt); D.pay[m] = D.pay[m] || {}; D.pay[m][t.dataset.amt] = Object.assign(p || { paid: false }, { amount: +t.value.replace(/\D/g, "") || 0 }); changed(); render(); return; }
  if (t.dataset.act === "todo") { const x = D.todo.find(y => y.id === t.dataset.id); if (x) { x.done = true; changed(); setTimeout(render, 300); } return; }
  if (t.dataset.tggroup) { tgSetGroup(t.dataset.tggroup, t.value); return; }
  if (t.dataset.tglink) { tgLinkStudent(t.dataset.tglink, t.value); return; }
  if (t.id === "imp" && t.files[0]) {
    const r = new FileReader(); r.onload = () => { try { const j = JSON.parse(r.result); if (!j.data) throw 0; D = Object.assign(EMPTY(), j.data); if (j.room) ROOMDOC = Object.assign(R.DEFAULT(), j.room); changed(); changed("room"); render(); toast("Backup loaded"); } catch (x) { toast("This file is not a backup"); } };
    r.readAsText(t.files[0]); return;
  }
});
document.addEventListener("submit", async e => {
  const f = e.target.closest("form[data-form]"); if (!f) return;
  e.preventDefault();
  const fd = new FormData(f), v = k => String(fd.get(k) || "").trim(), kind = f.dataset.form;
  if (kind === "todo") { if (!v("t")) return; D.todo = D.todo || []; D.todo.push({ id: uid(), text: v("t"), done: false, t: Date.now() }); changed(); render(); return; }
  if (kind === "student") {
    const id = f.dataset.id, s = D.students.find(x => x.id === id) || { id: uid(), active: true };
    Object.assign(s, { name: v("name"), gid: v("gid"), fee: +v("fee").replace(/\D/g, "") || "", phone: v("phone"), parent: v("parent"), birthday: v("birthday"), start: v("start"), notes: v("notes") });
    if (id) s.active = !fd.get("left");
    if (!id) D.students.push(s);
    changed(); close(); render(); toast(id ? "Saved" : `${s.name} added`); return;
  }
  if (kind === "group") {
    const id = f.dataset.id, g = group(id) || { id: uid() };
    const days = [1, 2, 3, 4, 5, 6].filter(d => fd.get("d" + d));
    Object.assign(g, { name: v("name"), perWeek: Math.max(0, Math.min(6, +v("perWeek") || 0)), len: +v("len") || 1.5, pref: R.parseHm(v("pref")) || 10, days, fee: +v("fee").replace(/\D/g, "") || "", color: v("color") || g.color || COLORS[0] });
    if (!id) D.groups.push(g);
    changed(); close(); render(); return;
  }
  if (kind === "block") {
    const o = f._o, from = +v("from"), to = +v("to"), day = +v("day");
    if (to <= from) { toast("“To” must be after “From”"); return; }
    const w = R.week(ROOMDOC, ui.week);
    const b = o.who === "me" ? { gid: v("gid"), day, from, to, locked: !!fd.get("locked") } : { day, from, to, label: v("label") };
    if (o.who === "me" && !b.gid) { toast("Add a group first"); return; }
    if (o.mode === "edit") o.list[o.index] = b; else (o.who === "me" ? w.sessions : o.who === "partner" ? w.partner : w.busy).push(b);
    changed("room"); close(); render(); return;
  }
  if (kind === "tpl") {
    const k = f.dataset.k, days = [0, 1, 2, 3, 4, 5, 6].filter(d => fd.get("d" + d)), from = +v("from"), to = +v("to");
    if (!days.length) { toast("Tick at least one day"); return; }
    if (to <= from) { toast("“To” must be after “From”"); return; }
    days.forEach(day => { const b = { day, from, to, label: v("label") }; ROOMDOC[k].push(b); if (fd.get("apply")) R.week(ROOMDOC, ui.week)[k].push(Object.assign({}, b)); });
    changed("room"); close(); render(); return;
  }
  if (kind === "hours") {
    const open = +v("open"), cl = +v("close"); if (cl <= open) { toast("Closing must be after opening"); return; }
    ROOMDOC.open = open; ROOMDOC.close = cl; ROOMDOC.gap = +v("gap") || 0;
    const days = [1, 2, 3, 4, 5, 6, 0].filter(d => fd.get("d" + d)); if (days.length) ROOMDOC.days = days.sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
    changed("room"); close(); render(); return;
  }
  if (kind === "tgsend") { tgSend(f); return; }
  if (kind === "pw") {
    const r = await api("/password", { method: "POST", body: { old: v("old"), password: v("pw") } }).catch(() => ({ ok: false, j: { error: "No connection." } }));
    toast(r.ok ? "Password changed" : (r.j.error || "Could not change it")); if (r.ok) f.reset(); return;
  }
});

/* ================= TELEGRAM (@dilnuraedubot) =================
   Students sign in on the website with Telegram; the server keeps them in netlify/lib/bot.mjs.
   Here the teacher connects her own Telegram, sees who signed in, puts them in groups, links them to
   the students on this dashboard (for payment reminders), and sends homework or messages. */
const TG = { loaded: false, loading: false, status: null, students: [], homework: [], link: null, busy: false };
async function loadTG(quiet) {
  if (LOCAL) { TG.loaded = true; return; }
  TG.loading = true;
  const [st, list] = await Promise.all([api("/bot/status").catch(() => null), api("/teacher/students").catch(() => null)]);
  TG.loading = false; TG.loaded = true;
  if (st && st.status === 401) { signOut(true); return; }
  TG.status = st && st.ok ? st.j : null;
  if (list && list.ok) { TG.students = list.j.students || []; TG.homework = list.j.homework || []; }
  if (tab === "telegram" && !quiet) render();
  else if (tab === "telegram") render();
}
const tgAgo = t => { if (!t) return "never"; const m = Math.round((Date.now() - t) / 60e3); return m < 2 ? "just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " days ago"; };
function vTelegram() {
  const head = `<div class="row between"><div><p class="eb">Telegram</p><h1 class="h1">Class <em>bot</em></h1></div>${TG.status && TG.status.botName ? `<a class="btn sm soft" href="https://t.me/${esc(TG.status.botName)}" target="_blank" rel="noopener">${ICON("send")} @${esc(TG.status.botName)}</a>` : ""}</div>`;
  if (LOCAL) return head + `<div class="card empty"><span class="big">${ICON("send")}</span>Telegram works on the website only (this device has no server).</div>`;
  if (!TG.loaded) return head + `<div class="card empty">Loading…</div>`;
  const S = TG.status;
  if (!S) return head + `<div class="card empty">Could not reach the server. <button class="btn sm soft" data-act="tgrefresh">Try again</button></div>`;
  if (!S.bot) return head + `<section class="card"><h2 class="h3">One step left: the bot’s key</h2>
    <p class="sub" style="margin:8px 0">The bot <b>@${esc(S.botName)}</b> needs its token on Netlify. Open Netlify → this site → <b>Site configuration → Environment variables</b>, add <code>TELEGRAM_BOT_TOKEN</code> with the token from @BotFather, then deploy again.</p>
    <button class="btn sm soft" data-act="tgrefresh">${ICON("check")} I added it, check again</button></section>`;
  const T = S.teacher, groups = D.groups;
  const linkCard = T ? `<div class="card"><div class="row between"><div class="row"><span class="ticon" style="background:#229ED91f;color:#229ED9">${ICON("send")}</span><div><b>Connected: ${esc(T.name)}</b>${T.username ? ` <span class="muted">@${esc(T.username)}</span>` : ""}<p class="small muted">Students’ messages come to this Telegram. Write /panel to the bot for homework, quizzes and lessons on your phone.</p></div></div>
      <div class="row"><button class="btn sm soft" data-act="tgreport">${ICON("file")} Send me today’s report</button><button class="btn sm line" data-act="tgunlink">Disconnect</button></div></div></div>`
    : `<div class="card" style="border-color:#229ED9"><h2 class="h3">Connect your Telegram</h2><p class="sub" style="margin:6px 0 12px">Then students’ messages come to you, files you send go through your chat, and you get the bot’s teacher panel.</p>
      ${TG.link ? `<div class="row"><a class="btn rose" href="${esc(TG.link.link)}" target="_blank" rel="noopener">${ICON("send")} Open Telegram and press START</a><span class="muted small">Waiting for Telegram…</span><button class="btn sm line" data-act="tgcancel">Cancel</button></div>`
        : `<button class="btn rose" data-act="tglink">${ICON("send")} Connect my Telegram</button>`}</div>`;
  const opt = (v, t, sel) => `<option value="${esc(v)}" ${sel ? "selected" : ""}>${esc(t)}</option>`;
  const taken = new Set(D.students.filter(x => x.tg).map(x => String(x.tg)));
  const rows = TG.students.map(s => {
    const linked = D.students.find(x => String(x.tg || "") === String(s.id));
    return `<div class="item">${s.avatar ? `<span class="av" style="background:none;overflow:hidden"><img src="/avatars/${esc(s.avatar)}.webp" alt="" style="width:100%;height:100%;object-fit:cover"></span>` : av({ name: s.name })}
      <div class="main"><b>${esc(s.name)}</b><small>${s.username ? "@" + esc(s.username) + " · " : ""}⭐ ${s.points}${s.today ? ` (+${s.today} today)` : ""} · ${s.lessons} lessons · seen ${tgAgo(s.lastSeen)}${s.notify ? "" : " · 🔕"}</small></div>
      <select class="in" style="width:auto;min-height:36px;padding:6px 10px" data-tggroup="${esc(s.id)}" aria-label="Group">${opt("", "No group", !s.group)}${groups.map(g => opt(g.id, g.name, s.group === g.id)).join("")}</select>
      <select class="in" style="width:auto;min-height:36px;padding:6px 10px;max-width:180px" data-tglink="${esc(s.id)}" aria-label="Student on this dashboard">${opt("", "Link to a student…", !linked)}${D.students.filter(x => x.active !== false && (!x.tg || String(x.tg) === String(s.id))).map(x => opt(x.id, x.name, linked && linked.id === x.id)).join("")}</select></div>`;
  }).join("");
  const unlinked = D.students.filter(x => x.active !== false && !x.tg).length;
  return head + linkCard + `
  <section class="grid g2">
    <form class="card" data-form="tgsend"><h2 class="h3">Send homework or a message</h2>
      <div class="fgrid" style="margin-top:12px">
        <label class="f full">Message<textarea class="in" name="text" rows="4" placeholder="Workbook page 12, exercises 1–3. Learn the new words."></textarea></label>
        <label class="f">Who gets it<select class="in" name="to">${opt("all", "Everyone")}${groups.map(g => opt("group:" + g.id, g.name)).join("")}</select></label>
        <label class="f">File (up to 5 MB)<input class="in" type="file" name="file"></label>
        <label class="row full small" style="gap:8px"><input type="checkbox" name="homework" checked> Save it as homework (students also see it on their profile page)</label>
        <button class="btn rose full" type="submit" ${TG.busy ? "disabled" : ""}>${ICON("send")} ${TG.busy ? "Sending…" : "Send in Telegram"}</button></div></form>
    <div class="card"><h2 class="h3">Latest homework</h2><div class="list" style="margin-top:6px">${TG.homework.length ? TG.homework.map(h => `<div class="item"><div class="main"><b>${esc((h.text || (h.file && h.file.name) || "File").slice(0, 80))}</b><small>${new Date(h.t).toLocaleDateString("en-GB", { day: "numeric", month: "short" })} · ${esc(h.to === "all" ? "everyone" : ((D.groups.find(g => "group:" + g.id === h.to) || {}).name || "a group"))}${h.file ? " · 📎 " + esc(h.file.name) : ""}</small></div><button class="icon" data-act="tghwdel" data-id="${esc(h.id)}" aria-label="Delete">${ICON("x")}</button></div>`).join("") : `<p class="muted small" style="padding:10px 0">Nothing sent yet.</p>`}</div></div>
  </section>
  <section class="card"><div class="row between"><h2 class="h3">Students on Telegram <span class="muted">(${TG.students.length})</span></h2><button class="btn sm soft" data-act="tgrefresh">${ICON("check")} Refresh</button></div>
    <p class="small muted" style="margin:6px 0 4px">Students appear here after they press <b>Sign in</b> on the website. Choose their group, and link each one to a student on this dashboard: then “Remind in Telegram” on Payments works for them.${unlinked && TG.students.length ? ` ${unlinked} dashboard student${unlinked > 1 ? "s are" : " is"} not linked yet.` : ""}</p>
    <div class="list">${rows || `<div class="empty"><span class="big">${ICON("users")}</span>Nobody yet. Share the website: students tap <b>Sign in</b> at the top.</div>`}</div></section>`;
}
async function tgAction(a, t) {
  if (a === "tgrefresh") { TG.loaded = false; render(); return loadTG(); }
  if (a === "tglink") {
    const r = await api("/bot/link", { method: "POST" });
    if (!r.ok) { toast(r.j.error || "Could not start"); return; }
    TG.link = r.j; render(); window.open(r.j.link, "_blank", "noopener");
    clearInterval(TG.poll); TG.poll = setInterval(async () => {
      if (!TG.link) return clearInterval(TG.poll);
      const s = await api("/bot/link/status?code=" + TG.link.code).catch(() => null);
      if (!s || !s.ok) return;
      if (s.j.state === "done") { clearInterval(TG.poll); TG.link = null; toast("Telegram connected 🎉"); if (window.AMBIENT) AMBIENT.confetti(); loadTG(); }
      else if (s.j.state === "expired") { clearInterval(TG.poll); TG.link = null; toast("The link expired. Try again."); render(); }
    }, 2500);
    return;
  }
  if (a === "tgcancel") { clearInterval(TG.poll); TG.link = null; render(); return; }
  if (a === "tgunlink") {
    if (!confirmTwice(t, "Press again to disconnect")) return;
    await api("/bot/unlink", { method: "POST" }); toast("Disconnected"); return loadTG();
  }
  if (a === "tgreport") { const r = await api("/teacher/report", { method: "POST" }); toast(r.ok && r.j.ok ? "Report sent to your Telegram" : (r.j.error || r.j.why || "Could not send")); return; }
  if (a === "tghwdel") {
    if (!confirmTwice(t, "Press again to delete")) return;
    await api("/teacher/homework/delete", { method: "POST", body: { id: t.dataset.id } }); TG.homework = TG.homework.filter(h => h.id !== t.dataset.id); render(); toast("Deleted"); return;
  }
  if (a === "tgremind") {
    const m = ui.month, list = unpaidList(m).filter(s => (!ui.pgroup || s.gid === ui.pgroup) && s.tg);
    if (!list.length) return;
    t.disabled = true;
    let sent = 0;
    for (const s of list) {
      const text = `Assalomu alaykum, ${s.name.split(" ")[0]}! 🌸 ${monthName(m)} oyi uchun to‘lov eslatmasi: ${money(feeOf(s))} ${D.currency}.\nHello! A friendly reminder about the payment for ${monthName(m)}: ${money(feeOf(s))} ${D.currency}.\n\nRahmat! Thank you! — ${SITE.teacher}`;
      const r = await api("/teacher/dm", { method: "POST", body: { ids: [String(s.tg)], text } }).catch(() => null);
      if (r && r.ok) sent += r.j.sent || 0;
    }
    t.disabled = false; toast(`Reminder sent to ${sent} of ${list.length} in Telegram`); return;
  }
}
/* a second press within 3 seconds confirms (no pop-up dialogs) */
function confirmTwice(btn, label) {
  if (btn.dataset.armed) return true;
  btn.dataset.armed = "1"; const old = btn.innerHTML; btn.textContent = label;
  setTimeout(() => { if (btn.isConnected) { btn.innerHTML = old; delete btn.dataset.armed; } }, 3000);
  return false;
}
async function tgSetGroup(id, gid) {
  const r = await api("/teacher/group", { method: "POST", body: { id, group: gid } });
  if (r.ok) { const s = TG.students.find(x => String(x.id) === String(id)); if (s) Object.assign(s, r.j.student); toast("Group saved"); } else toast(r.j.error || "Could not save");
}
function tgLinkStudent(tgId, sid) {
  D.students.forEach(x => { if (String(x.tg || "") === String(tgId)) delete x.tg; });
  const s = D.students.find(x => x.id === sid); if (s) s.tg = String(tgId);
  changed(); render(); toast(s ? `Linked to ${s.name}` : "Unlinked");
}
async function tgSend(f) {
  const fd = new FormData(f), text = String(fd.get("text") || "").trim(), file = fd.get("file");
  if (!text && !(file && file.size)) { toast("Write the message or choose a file"); return; }
  if (file && file.size > 5 * 1024 * 1024) { toast("The file is too big (5 MB at most)"); return; }
  const body = new FormData(); body.append("text", text); body.append("to", String(fd.get("to") || "all")); body.append("homework", fd.get("homework") ? "true" : "false");
  if (file && file.size) body.append("file", file, file.name);
  TG.busy = true; render();
  let j = {}, ok = false;
  try { const r = await fetch("/api/teacher/send", { method: "POST", headers: { authorization: "Bearer " + TOKEN }, body }); ok = r.ok; j = await r.json().catch(() => ({})); } catch (e) { j = { error: "No connection." }; }
  TG.busy = false;
  if (ok) { toast(`Sent to ${j.sent} of ${j.of} students${j.failed && j.failed.length ? ` (not delivered: ${j.failed.join(", ")})` : ""}`); if (j.sent && window.AMBIENT) AMBIENT.confetti(); }
  else toast(j.error || "Could not send");
  loadTG();
}

/* ================= example data (to try the page) ================= */
function loadDemo() {
  const names = ["Madina Karimova", "Aziz Rakhimov", "Lola Yusupova", "Bobur Tursunov", "Dilnoza Aliyeva", "Sardor Nazarov", "Nilufar Saidova", "Jasur Ergashev", "Kamola Usmonova", "Timur Abdullayev", "Zarina Ismoilova", "Otabek Qodirov"];
  const g1 = { id: uid(), name: "Morning A1", perWeek: 3, len: 1.5, pref: 10, days: [], fee: 300000, color: COLORS[0] };
  const g2 = { id: uid(), name: "Evening A1", perWeek: 3, len: 1.5, pref: 17, days: [1, 3, 5], fee: 350000, color: COLORS[1] };
  D.groups.push(g1, g2); D.fee = 300000; D.demo = true;
  const m = mkey(today());
  names.forEach((n, i) => {
    const s = { id: uid(), name: n, gid: i % 2 ? g2.id : g1.id, phone: "+998 90 " + (1000000 + i * 734521).toString().slice(0, 3) + " " + pad(i * 7 % 100) + " " + pad(i * 13 % 100), start: dkey(new Date(today().getFullYear(), today().getMonth() - 1, 1)), active: true };
    if (i === 2) { const b = new Date(today()); b.setDate(b.getDate() + 3); s.birthday = `1995-${pad(b.getMonth() + 1)}-${pad(b.getDate())}`; }
    D.students.push(s);
    if (i % 3 !== 0) { D.pay[m] = D.pay[m] || {}; D.pay[m][s.id] = { paid: true, amount: feeOf(s), date: Date.now() - i * 864e5 }; }
  });
  D.taught[g1.id] = { 1: Date.now() - 3 * 864e5 };
  D.todo = [{ id: uid(), text: "Print the Lesson 2 worksheet", done: false, t: Date.now() }];
  R.plan(ROOMDOC, R.key(R.monday(today())), D.groups);
  changed(); changed("room"); render(); toast("Example students added. Remove them in More.");
}

start();
})();
