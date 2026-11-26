/* The course plan: Navigate A1 Beginner, two related units in one lesson.
   The book itself pairs the units (its reviews are "Units 1 and 2", "Units 3 and 4"…), so each
   lesson here = one pair. A lesson opens for students when the teacher presses "Open for students"
   on the dashboard (saved on the server in meta/open), or straight away with openNow: true. */
window.PLAN = {
  course: "Navigate A1 Beginner",
  lessons: [
    { n: 1, units: "Units 1–2", title: "Your world · My day", ready: true,
      focus: "to be · my, your, ’s · there is / there are · present simple · always, usually, never · telling the time",
      words: "countries and nationalities · family · daily activities" },
    { n: 2, units: "Units 3–4", title: "Work · Places and things", ready: true,
      focus: "yes/no questions · Wh- questions · prepositions of place · imperatives · directions",
      words: "jobs · places in town · rooms and furniture · opposite adjectives" },
    { n: 3, units: "Units 5–6", title: "Shopping · The past",
      focus: "can / could · present continuous · was / were · past simple regular verbs",
      words: "clothes and shopping · time expressions · verb collocations" },
    { n: 4, units: "Units 7–8", title: "Health · Travel",
      focus: "past simple irregular, negative, questions · have to · should",
      words: "healthy lifestyle · sports · holidays and transport · get, take, have" },
    { n: 5, units: "Units 9–10", title: "Food · The world around us",
      focus: "countable / uncountable · much, many, a lot of · comparatives · superlatives",
      words: "food and drink · in the kitchen · weather · nature" },
    { n: 6, units: "Units 11–12", title: "Working together · Culture",
      focus: "going to · infinitive of purpose · present perfect",
      words: "technology · verb + noun collocations · TV, films and the arts" }
  ]
};

/* Helpers used by the home page, the dashboard and the lesson engine. */
(function (P) {
  const pad = n => String(n).padStart(2, "0");
  P.all = P.lessons;
  P.all.forEach(l => { l.folder = `lessons/${pad(l.n)}/`; });
  P.key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  P.parse = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  P.lesson = n => P.all.find(l => l.n === n);
  P.byId = () => null;
  P.fmt = d => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  P.isTeacher = () => { try { return localStorage.getItem("clv-teacher") === "1"; } catch (e) { return false; } };
  /* lessons the teacher opened (cached on the phone, then checked with the server) */
  let opened = []; try { opened = JSON.parse(localStorage.getItem("clv-open") || "[]"); } catch (e) {}
  try { const q = new URLSearchParams(location.search).get("clvopen"); if (q != null) opened = [...new Set(opened.concat(q.split(",").filter(Boolean)))]; } catch (e) {}
  P.isForced = k => k != null && opened.includes(String(k));
  P.isOpenLesson = n => { const l = P.lesson(n); return !!(l && (l.openNow || P.isForced(n))); };
  P.openList = () => opened.slice();
  P.reloadForOpen = list => {
    let saved = false;
    try { localStorage.setItem("clv-open", JSON.stringify(list)); saved = JSON.parse(localStorage.getItem("clv-open") || "null").join() === list.join(); } catch (e) {}
    if (saved) return location.reload();
    const u = new URL(location.href), want = list.join(",");
    if (u.searchParams.get("clvopen") === want) return;
    u.searchParams.set("clvopen", want); location.replace(u.toString());
  };
  if (typeof fetch === "function" && typeof location !== "undefined" && /^https?:/.test(location.protocol)) {
    fetch("/api/open", { cache: "no-store" }).then(r => r.ok ? r.json() : null).then(j => {
      if (!j || !Array.isArray(j.open)) return;
      const next = j.open.map(String).sort(), was = opened.slice().sort();
      try { localStorage.setItem("clv-open", JSON.stringify(next)); } catch (e) {}
      if (JSON.stringify(next) === JSON.stringify(was)) return;
      opened = next;
      try { window.dispatchEvent(new CustomEvent("clv-open", { detail: next })); } catch (e) {}
    }).catch(() => {});
  }
  P.points = () => { try { return JSON.parse(localStorage.getItem("clv-points") || "{}"); } catch (e) { return {}; } };
})(window.PLAN);
