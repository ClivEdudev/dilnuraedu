/* The shared room: who has the room when, and the automatic planner.
   Times are hours as numbers: 14.5 = 14:30. Days: 1 = Monday … 6 = Saturday.
   A room plan document:
   {
     open: 8, close: 20, days: [1,2,3,4,5,6], step: 0.5, gap: 0,
     partner: [ { day, from, to, label } ],          // the other teacher's classes (usual week)
     busy:    [ { day, from, to, label } ],          // times she cannot teach (usual week)
     weeks: { "2026-11-30": { partner: [...], busy: [...], sessions: [ { gid, day, from, to, locked } ], note } }
   }
   Her groups (from the dashboard): { id, name, perWeek, len, pref (start hour), days: [allowed days], color } */
(function (W) {
  "use strict";
  const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const DAYS_UZ = ["Yakshanba", "Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba"];
  const pad = n => String(n).padStart(2, "0");
  const hm = h => `${pad(Math.floor(h + 1e-9))}:${pad(Math.round((h % 1) * 60))}`;
  const parseHm = s => { const m = /^(\d{1,2})[:.](\d{2})$/.exec(String(s).trim()); return m ? +m[1] + +m[2] / 60 : NaN; };
  const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const monday = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); const wd = (x.getDay() + 6) % 7; x.setDate(x.getDate() - wd); return x; };
  const parse = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const dateOf = (weekKey, day) => { const d = parse(weekKey); d.setDate(d.getDate() + ((day + 6) % 7)); return d; };
  const overlap = (a, b) => a.day === b.day && a.from < b.to - 1e-9 && b.from < a.to - 1e-9;

  const DEFAULT = () => ({
    open: 8, close: 20, days: [1, 2, 3, 4, 5, 6], step: 0.5, gap: 0,
    /* Clive's classes as they were in November 2026 (from clivedu.me): change them any time */
    partner: [
      { day: 1, from: 14, to: 15.5, label: "Group A" }, { day: 4, from: 14, to: 15.5, label: "Group A" }, { day: 5, from: 14, to: 15.5, label: "Group A" },
      { day: 1, from: 15.5, to: 17, label: "Group B" }, { day: 4, from: 15.5, to: 17, label: "Group B" }
    ],
    busy: [],
    weeks: {}
  });

  /* the week's own copy (made from the usual week the first time it is opened) */
  function week(room, wk) {
    room.weeks = room.weeks || {};
    if (!room.weeks[wk]) room.weeks[wk] = { partner: JSON.parse(JSON.stringify(room.partner || [])), busy: JSON.parse(JSON.stringify(room.busy || [])), sessions: [] };
    return room.weeks[wk];
  }

  /* All blocks of a week, each with who: "partner" | "busy" | "me" */
  function blocks(room, wk, groups) {
    const w = (room.weeks || {})[wk] || { partner: room.partner || [], busy: room.busy || [], sessions: [] };
    const gname = id => ((groups || []).find(g => g.id === id) || {}).name || "Class";
    return [
      ...(w.partner || []).map(b => Object.assign({ who: "partner" }, b)),
      ...(w.busy || []).map(b => Object.assign({ who: "busy" }, b)),
      ...(w.sessions || []).map(b => Object.assign({ who: "me", label: gname(b.gid) }, b))
    ];
  }
  /* two blocks that use the room at the same time (her "busy" times don't use the room) */
  function clashes(room, wk, groups) {
    const all = blocks(room, wk, groups), out = [];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j];
      if (!overlap(a, b)) continue;
      if (a.who === "busy" && b.who === "busy") continue;
      if ((a.who === "busy" || b.who === "busy") && a.who !== "me" && b.who !== "me") continue;
      out.push([a, b]);
    }
    return out;
  }

  /* ---------- the automatic planner ----------
     For each group: find perWeek days at the same start time where the room is free and she is free,
     spread out over the week (not two days in a row when possible), as close as possible to the
     group's preferred time. If no single time works on enough days, each day gets its own best time.
     Locked sessions stay where they are. Returns { sessions, missing: [ { gid, need, got } ] }. */
  function plan(room, wk, groups) {
    const w = week(room, wk), step = room.step || 0.5, gap = room.gap || 0;
    const days = (room.days || [1, 2, 3, 4, 5, 6]).slice().sort((a, b) => a - b);
    const kept = (w.sessions || []).filter(s => s.locked && groups.some(g => g.id === s.gid));
    const taken = [...(w.partner || []).map(b => ({ day: b.day, from: b.from - gap, to: b.to + gap })), ...kept.map(b => ({ day: b.day, from: b.from - gap, to: b.to + gap }))];
    const herBusy = [...(w.busy || []), ...kept];
    const free = (day, from, to) => {
      if (from < room.open - 1e-9 || to > room.close + 1e-9) return false;
      const x = { day, from, to };
      return !taken.some(b => overlap(b, x)) && !herBusy.some(b => overlap(b, x));
    };
    const out = kept.slice(), missing = [];
    /* hardest groups first: fewer allowed days and more classes a week */
    const order = groups.filter(g => g.perWeek > 0).slice().sort((a, b) => ((a.days || days).length - a.perWeek) - ((b.days || days).length - b.perWeek));
    order.forEach(g => {
      const len = +g.len || 1.5, already = kept.filter(s => s.gid === g.id);
      const need = Math.max(0, (+g.perWeek || 0) - already.length);
      if (!need) return;
      const allowed = (g.days && g.days.length ? g.days : days).filter(d => days.includes(d) && !already.some(s => s.day === d));
      const pref = g.pref != null && !isNaN(g.pref) ? +g.pref : 14;
      const lo = g.earliest != null ? Math.max(room.open, +g.earliest) : room.open, hi = g.latest != null ? Math.min(room.close, +g.latest) : room.close;
      const starts = []; for (let t = lo; t + len <= hi + 1e-9; t += step) starts.push(Math.round(t * 100) / 100);
      starts.sort((a, b) => Math.abs(a - pref) - Math.abs(b - pref) || a - b);
      const spread = ds => { let s = 0; const all = [...ds, ...already.map(x => x.day)].sort(); for (let i = 1; i < all.length; i++) s += all[i] - all[i - 1] === 1 ? 3 : 0; return s; };
      const combos = (arr, k) => { const r = []; const go = (i, acc) => { if (acc.length === k) { r.push(acc.slice()); return; } for (let j = i; j < arr.length; j++) { acc.push(arr[j]); go(j + 1, acc); acc.pop(); } }; go(0, []); return r; };
      let best = null;
      starts.forEach(t => {
        const ok = allowed.filter(d => free(d, t, t + len));
        if (ok.length < need) return;
        combos(ok, need).forEach(c => {
          const cost = Math.abs(t - pref) * 2 + spread(c);
          if (!best || cost < best.cost) best = { cost, t, days: c };
        });
      });
      let chosen = [];
      if (best) chosen = best.days.map(d => ({ gid: g.id, day: d, from: best.t, to: best.t + len }));
      else {
        /* no single time: best time on each day, then keep the most spread-out days */
        const perDay = allowed.map(d => { const t = starts.find(t => free(d, t, t + len)); return t == null ? null : { gid: g.id, day: d, from: t, to: t + len }; }).filter(Boolean);
        let pick = null;
        combos(perDay, Math.min(need, perDay.length)).forEach(c => {
          const cost = c.reduce((s, x) => s + Math.abs(x.from - pref), 0) * 2 + spread(c.map(x => x.day));
          if (!pick || cost < pick.cost) pick = { cost, c };
        });
        chosen = pick ? pick.c : [];
      }
      chosen.forEach(s => { out.push(s); taken.push({ day: s.day, from: s.from - gap, to: s.to + gap }); herBusy.push(s); });
      if (chosen.length < need) missing.push({ gid: g.id, need, got: chosen.length });
    });
    out.sort((a, b) => a.day - b.day || a.from - b.from);
    w.sessions = out;
    return { sessions: out, missing };
  }

  /* a message to send (Telegram / WhatsApp) */
  function text(room, wk, groups, me, partner) {
    const all = blocks(room, wk, groups).filter(b => b.who !== "busy").sort((a, b) => a.day - b.day || a.from - b.from);
    const lines = [`Room plan · week of ${dateOf(wk, 1).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}`];
    (room.days || [1, 2, 3, 4, 5, 6]).forEach(d => {
      const todays = all.filter(b => b.day === d);
      if (!todays.length) return;
      lines.push("", `${DAYS[d]} ${dateOf(wk, d).getDate()}`);
      todays.forEach(b => lines.push(`  ${hm(b.from)}–${hm(b.to)}  ${b.who === "me" ? me : partner} · ${b.label || ""}`.trimEnd()));
    });
    return lines.join("\n");
  }

  W.ROOM = { DAYS, DAYS_UZ, hm, parseHm, key, monday, parse, dateOf, overlap, DEFAULT, week, blocks, clashes, plan, text };
})(typeof window !== "undefined" ? window : globalThis);
