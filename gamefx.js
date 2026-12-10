/* gamefx.js — the "wow" layer of the path-1 game «حمّل المركبة» (game.html). Never changes the game's rules or stars:
   it only listens to what the game shows and adds feedback on top:
   rocket fuel bar · burst of stars on every right answer · 🔥 streak counter with cheers · shake on a wrong answer ·
   star burst on each level · countdown + rocket launch before the final screen. Calm version under reduced motion. */
(function () {
  "use strict";
  if (!document.getElementById("board")) return;
  var U = window.UI || {}, $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  var ar = U.ar || String, calm = !!(U.reduced && U.reduced());
  var GV = (window.LAB && LAB.game) || {};
  function speak(t) { if (GV[t] && U.say && !(U.isMuted && U.isMuted())) U.say(GV[t], t, true); }

  /* how much fuel the whole game holds = every right placement in every level */
  var S = U.data || {}, n = +(new URLSearchParams(location.search).get("path")) || 1, paths = S.paths || [];
  var P = paths.filter(function (p) { return p.n === n && p.activity && p.activity.levels; })[0] || paths.filter(function (p) { return p.activity && p.activity.levels; })[0];
  if (!P) return;
  var total = 0;
  P.activity.levels.forEach(function (L) { total += L.type === "choose" ? L.items.filter(function (i) { return i.ok; }).length : L.items.length; });
  var fuel = 0, combo = 0, best = 0;

  /* ---------- HUD: fuel bar ---------- */
  var hud = document.querySelector(".hud");
  var bar = el("div", "gx-fuel"); bar.setAttribute("aria-label", "وقود المركبة");
  bar.innerHTML = '<span class="gx-ico" aria-hidden="true">⛽</span><div class="gx-track"><div class="gx-fill" id="gx-fill"></div><span class="gx-pct" id="gx-pct">٠٪</span></div><span class="gx-rocket" id="gx-rocket" aria-hidden="true">🚀</span>';
  hud.parentNode.insertBefore(bar, hud.nextSibling);
  function setFuel() {
    var k = Math.min(1, fuel / total);
    $("gx-fill").style.width = (k * 100).toFixed(1) + "%";
    $("gx-pct").textContent = ar(Math.round(k * 100)) + "٪";
    var r = $("gx-rocket"); r.classList.remove("rev"); void r.offsetWidth; r.classList.add("rev");
  }
  var comboEl = el("div", "gx-combo"); comboEl.setAttribute("aria-hidden", "true");
  $("level").appendChild(comboEl);

  /* where the child's finger was: the burst starts there */
  var pt = null;
  ["pointerdown", "pointerup"].forEach(function (t) { window.addEventListener(t, function (e) { pt = [e.clientX, e.clientY]; }, true); });
  function here() {
    if (pt) return pt;
    var r = $("board").getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2];
  }

  /* ---------- effects ---------- */
  var BITS = ["⭐", "✨", "💫", "🌟"], COLS = ["#7C3AED", "#EC4899", "#F59E0B", "#14B8A6", "#3B82F6", "#F97316"];
  function burst(p, big) {
    if (calm) return;
    var n = big ? 26 : 14;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, d = (big ? 120 : 70) + Math.random() * (big ? 120 : 70);
      var b = i % 2 ? el("span", "gx-bit emoji", BITS[i % BITS.length]) : el("span", "gx-dot");
      if (!(i % 2)) b.style.background = COLS[i % COLS.length];
      b.style.left = p[0] + "px"; b.style.top = p[1] + "px";
      b.style.setProperty("--dx", (Math.cos(a) * d).toFixed(0) + "px");
      b.style.setProperty("--dy", (Math.sin(a) * d - 30).toFixed(0) + "px");
      b.style.setProperty("--r", ((Math.random() - 0.5) * 540).toFixed(0) + "deg");
      document.body.appendChild(b);
      setTimeout(b.remove.bind(b), 1000);
    }
    var ring = el("span", "gx-ring"); ring.style.left = p[0] + "px"; ring.style.top = p[1] + "px";
    document.body.appendChild(ring); setTimeout(ring.remove.bind(ring), 700);
  }
  function floater(p, txt, cls) {
    var f = el("span", "gx-float " + (cls || ""), txt);
    f.style.left = p[0] + "px"; f.style.top = p[1] + "px";
    document.body.appendChild(f); setTimeout(f.remove.bind(f), 1100);
  }
  var CHEER = { 3: "رائع! 🔥", 5: "خارق! ⚡", 8: "أسطوري! 🚀" };
  function cheer(t) {
    if (calm) return;
    var c = el("div", "gx-cheer", t); document.body.appendChild(c); setTimeout(c.remove.bind(c), 1300);
  }
  function right() {
    var p = here();
    fuel++; combo++; best = Math.max(best, combo); setFuel();
    burst(p, false); floater(p, "+١ ⛽");
    if (combo >= 2) {
      comboEl.textContent = "🔥 ×" + ar(combo);
      comboEl.classList.remove("on"); void comboEl.offsetWidth; comboEl.classList.add("on");
    }
    if (CHEER[combo]) cheer(CHEER[combo]);
  }
  function wrong() {
    combo = 0; comboEl.classList.remove("on");
    var lv = $("level"); lv.classList.remove("gx-shake"); void lv.offsetWidth; lv.classList.add("gx-shake");
    if (!calm) { var f = el("div", "gx-flash"); document.body.appendChild(f); setTimeout(f.remove.bind(f), 450); }
  }
  var say = $("l-say");
  new MutationObserver(function () {
    if (!say.textContent) return;
    if (/\bgood\b/.test(say.className)) right(); else if (/\bbad\b/.test(say.className)) wrong();
  }).observe(say, { childList: true, characterData: true, subtree: true });

  /* ---------- level and game end ---------- */
  function launch(done) {
    if (calm) return done();
    var o = el("div", "gx-launch"); o.setAttribute("aria-hidden", "true");
    var num = el("div", "gx-count"), rk = el("div", "gx-ship"); rk.innerHTML = '<span class="emoji">🚀</span><i class="gx-flame"></i>';
    for (var c = 0; c < 6; c++) { var cl = el("span", "gx-cloud"); cl.style.left = (8 + c * 16) + "%"; cl.style.animationDelay = (c * 0.12) + "s"; o.appendChild(cl); }
    o.appendChild(num); o.appendChild(rk); document.body.appendChild(o);
    speak("ثلاثة، اثنان، واحد، انطلق!");
    var steps = ["٣", "٢", "١", "انطلق!"], i = 0;
    (function tick() {
      num.textContent = steps[i]; num.classList.remove("go"); void num.offsetWidth; num.classList.add("go");
      if (i === steps.length - 1) { o.classList.add("lift"); if (U.confetti) U.confetti(2600); if (U.sfx && U.sfx.win) U.sfx.win(); setTimeout(function () { o.classList.add("out"); setTimeout(function () { o.remove(); done(); }, 450); }, 2200); return; }
      i++; setTimeout(tick, 750);
    })();
  }
  new MutationObserver(function (ms) {
    ms.forEach(function (m) { m.addedNodes.forEach(function (node) {
      if (node.nodeType !== 1 || !node.classList.contains("overlay")) return;
      var h = node.querySelector("h2"), dlg = node.querySelector(".dialog");
      if (!h || !dlg) return;
      if (/^أكملت/.test(h.textContent)) {
        node.style.visibility = "hidden";
        launch(function () {
          node.style.visibility = "";
          var ps = dlg.querySelectorAll("p"); for (var i = 0; i < ps.length; i++) if (GV[ps[i].textContent.trim()]) { speak(ps[i].textContent.trim()); break; }
          dlg.appendChild(el("p", "gx-best", "⛽ وقود " + ar(Math.round(fuel / total * 100)) + "٪ · 🔥 أطول سلسلة " + ar(best)));
          var r = dlg.getBoundingClientRect(); burst([r.left + r.width / 2, r.top + 40], true);
        });
      } else {
        requestAnimationFrame(function () { var r = dlg.getBoundingClientRect(); burst([r.left + r.width / 2, r.top + 30], true); });
      }
    }); });
  }).observe(document.body, { childList: true });
})();
