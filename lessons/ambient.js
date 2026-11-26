/* Living background and motion for the site pages (home, teacher, games, room).
   - Soft colour clouds that drift slowly behind everything (CSS, cheap on phones).
   - A canvas of tiny gold sparkles and dust that float upward and lean away from the pointer.
   - Cards and rows rise in gently when they come into view (window.AMBIENT.reveal(root)).
   Everything stops when the tab is hidden, and stays still for people who ask for reduced motion. */
(function () {
  "use strict";
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var dark = function () { return window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches && document.documentElement.dataset.theme !== "light"; };

  function mount() {
    if (document.getElementById("amb")) return;
    var wrap = document.createElement("div");
    wrap.id = "amb"; wrap.setAttribute("aria-hidden", "true");
    wrap.innerHTML = '<i class="b1"></i><i class="b2"></i><i class="b3"></i><i class="b4"></i><canvas></canvas><span class="grain"></span>';
    document.body.insertBefore(wrap, document.body.firstChild);
    if (!reduce) sparkles(wrap.querySelector("canvas"));
  }

  /* ---------- sparkles ---------- */
  function sparkles(cv) {
    var ctx = cv.getContext("2d"), W = 0, H = 0, dpr = Math.min(2, window.devicePixelRatio || 1), parts = [], mx = -1e4, my = -1e4, run = true, last = 0;
    function size() {
      W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px"; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.round(Math.min(70, W * H / 22000));
      while (parts.length < n) parts.push(make(true));
      parts.length = n;
    }
    function make(any) {
      var star = Math.random() < .22;
      return { x: Math.random() * W, y: any ? Math.random() * H : H + 10, r: star ? 2.2 + Math.random() * 2.2 : .6 + Math.random() * 1.4,
        vy: -(.08 + Math.random() * .22), vx: (Math.random() - .5) * .08, a: .15 + Math.random() * .5, tw: Math.random() * 6.28, star: star,
        c: star ? "226,180,96" : Math.random() < .5 ? "182,90,67" : "63,111,95" };
    }
    function draw(t) {
      if (!run) return;
      var dt = Math.min(50, t - (last || t)); last = t;
      ctx.clearRect(0, 0, W, H);
      var dk = dark();
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        var dx = p.x - mx, dy = p.y - my, d2 = dx * dx + dy * dy;
        if (d2 < 14400) { var f = (1 - d2 / 14400) * .6; p.x += dx / 60 * f; p.y += dy / 60 * f; }   /* lean away from the pointer */
        p.x += p.vx * dt * .06 * 16; p.y += p.vy * dt * .06 * 16; p.tw += dt * .002;
        if (p.y < -12 || p.x < -12 || p.x > W + 12) parts[i] = make(false);
        var al = p.a * (.6 + .4 * Math.sin(p.tw)) * (dk ? 1.2 : .9);
        if (p.star) {
          var r = p.r * (.8 + .25 * Math.sin(p.tw * 1.3));
          ctx.fillStyle = "rgba(" + p.c + "," + al + ")";
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - r * 2); ctx.quadraticCurveTo(p.x, p.y, p.x + r * 2, p.y); ctx.quadraticCurveTo(p.x, p.y, p.x, p.y + r * 2);
          ctx.quadraticCurveTo(p.x, p.y, p.x - r * 2, p.y); ctx.quadraticCurveTo(p.x, p.y, p.x, p.y - r * 2); ctx.fill();
        } else { ctx.fillStyle = "rgba(" + p.c + "," + al * .7 + ")"; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill(); }
      }
      requestAnimationFrame(draw);
    }
    addEventListener("resize", size);
    addEventListener("pointermove", function (e) { mx = e.clientX; my = e.clientY; }, { passive: true });
    addEventListener("pointerleave", function () { mx = my = -1e4; });
    document.addEventListener("visibilitychange", function () { run = !document.hidden; if (run) { last = 0; requestAnimationFrame(draw); } });
    size(); requestAnimationFrame(draw);
  }

  /* ---------- reveal on scroll ---------- */
  var io = null;
  function reveal(root) {
    var els = (root || document).querySelectorAll("[data-rv], .card, .lrow, .phead, .hero > *");
    if (reduce || !("IntersectionObserver" in window)) return;
    if (!io) io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("rv-in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -6% 0px", threshold: .06 });
    var k = 0;
    els.forEach(function (el) {
      if (el.classList.contains("rv") || el.closest(".modal")) return;
      el.classList.add("rv"); el.style.setProperty("--rvd", Math.min(k++, 10) * 45 + "ms");
      io.observe(el);
    });
  }

  /* ---------- numbers that count up ---------- */
  function countUp(root) {
    (root || document).querySelectorAll("[data-count]").forEach(function (el) {
      var to = +el.dataset.count, txt = el.textContent, fmt = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " "); };
      if (reduce || !to || to < 2) return;
      var t0 = performance.now(), dur = 900;
      (function step(t) { var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(to * e); if (k < 1) requestAnimationFrame(step); else el.textContent = txt; })(t0);
    });
  }

  /* ---------- a burst of confetti (games, all paid…) ---------- */
  function confetti(x, y) {
    if (reduce) return;
    var cv = document.createElement("canvas"), c = cv.getContext("2d"), W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
    cv.className = "confetti"; cv.width = W * dpr; cv.height = H * dpr; c.scale(dpr, dpr); document.body.appendChild(cv);
    x = x == null ? W / 2 : x; y = y == null ? H / 3 : y;
    var cols = ["#B65A43", "#E2B460", "#3F6F5F", "#5C5A8A", "#D98B6F"], ps = [];
    for (var i = 0; i < 90; i++) { var a = Math.random() * 6.283, s = 3 + Math.random() * 7; ps.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 4, r: 3 + Math.random() * 4, c: cols[i % cols.length], rot: Math.random() * 6, vr: (Math.random() - .5) * .3, life: 0 }); }
    var t0 = performance.now();
    (function step(t) {
      c.clearRect(0, 0, W, H);
      ps.forEach(function (p) { p.vy += .22; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.rot += p.vr; c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.c; c.globalAlpha = Math.max(0, 1 - (t - t0) / 1800); c.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); c.restore(); });
      if (t - t0 < 1800) requestAnimationFrame(step); else cv.remove();
    })(t0);
  }

  window.AMBIENT = { reveal: reveal, countUp: countUp, confetti: confetti, reduce: reduce };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { mount(); reveal(); countUp(); });
  else { mount(); reveal(); countUp(); }
})();
