/* lab3d.js — "Raed's mission": a guided 3D solids lab for grade 2 in four stops.
   1 explore the six solids · 2 colour and count the flat faces · 3 does it roll? · 4 drag the cargo to its solid.
   Every instruction is shown in Raed's bubble and read aloud (device Arabic voice) unless sound is off.
   Cargo items come from lab-data.js (project.json.lab3d, written by enhance3d.py). */
(function () {
  "use strict";
  var U = window.UI || {}, S3 = window.Solid3D, LAB = window.LAB || {};
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  var ar = U.ar || String, N = S3.NAMES, F = S3.FACTS, C = S3.COLORS, AL = S3.AL;
  function fem(s) { return !!S3.FEM[s]; }
  function thisIs(s) { return (fem(s) ? "هذه " : "هذا ") + N[s]; }
  function it_(s) { return fem(s) ? "ها" : "ه"; }
  var right = function () { if (U.sfx) U.sfx.right(); }, wrong = function () { if (U.sfx) U.sfx.wrong(); };
  if (U.muteButton) U.muteButton($("mute"));
  if (LAB.title) $("l-title").textContent = LAB.title;

  /* ---------- Raed speaks ---------- */
  var lastLine = "";
  var LINES = LAB.lines || {}, VOICE = LAB.voice || {};
  /* t: fallback text; id: a line in LAB.lines (with a recorded clip in LAB.voice when the project has one) */
  function say(t, id) {
    if (id && LINES[id]) t = LINES[id];
    lastLine = t; lastClip = (id && VOICE[id]) || null; $("coach-text").textContent = t;
    var b = $("coach"); b.classList.remove("talk"); void b.offsetWidth; b.classList.add("talk");
    if (U.say && !(U.isMuted && U.isMuted())) U.say(lastClip, t, true);
  }
  var lastClip = null, CLIPS = LAB.clips || {};
  function sayClip(s, extra) {   // a recorded line for a solid, if the project has one
    var c = CLIPS[s]; if (!c) return say(thisIs(s) + "." + (extra || ""));
    lastLine = c.text; lastClip = c.src; $("coach-text").textContent = c.text + (extra || "");
    var b = $("coach"); b.classList.remove("talk"); void b.offsetWidth; b.classList.add("talk");
    if (U.say && !(U.isMuted && U.isMuted())) U.say(c.src, c.text, true);
  }
  $("replay").addEventListener("click", function () {
    if (lastClip && U.say && !(U.isMuted && U.isMuted())) { $("coach-text").textContent = lastLine; U.say(lastClip, lastLine, true); } else say(lastLine);
  });
  function pop(node) { node.classList.remove("pop"); void node.offsetWidth; node.classList.add("pop"); }
  function shake(node) { node.classList.remove("shake"); void node.offsetWidth; node.classList.add("shake"); }

  /* ---------- stations ---------- */
  var stars = { 1: false, 2: false, 3: false, 4: false }, current = 0;
  var starters = {};
  function show(n) {
    current = n;
    ["intro", "st1", "st2", "st3", "st4", "fin"].forEach(function (id) { $(id).hidden = true; });
    $(n === 5 ? "fin" : "st" + n).hidden = false;
    $("map").hidden = n === 5; $("coach").hidden = n === 5;
    document.querySelectorAll("#map button").forEach(function (b) {
      var k = +b.getAttribute("data-st");
      b.classList.toggle("on", k === n); b.classList.toggle("done", !!stars[k]);
      b.setAttribute("aria-current", k === n ? "step" : "false");
    });
    window.scrollTo({ top: 0, behavior: U.reduced && U.reduced() ? "auto" : "smooth" });
    if (starters[n]) starters[n]();
  }
  function earn(n) { if (!stars[n]) { stars[n] = true; if (U.confetti) U.confetti(1200); } show(current); }
  document.querySelectorAll("#map button").forEach(function (b) { b.addEventListener("click", function () { show(+b.getAttribute("data-st")); }); });
  var introShapes = S3.SOLIDS.slice(), introK = 0, introV = null;
  introV = S3.mount($("intro-3d"), { shape: "cube" });
  setInterval(function () { if (!$("intro").hidden) { introK = (introK + 1) % introShapes.length; introV.setShape(introShapes[introK]); } }, 2200);
  $("go").addEventListener("click", function () { show(1); });

  /* ---------- 1. explore ---------- */
  var exK = 0, seen = {}, ex = S3.mount($("ex-3d"), { shape: S3.SOLIDS[0], onTap: function () { ex.hop(); sayClip(S3.SOLIDS[exK]); } });
  S3.SOLIDS.forEach(function (s, i) {
    var d = el("button", "m-dot"); d.type = "button"; d.style.setProperty("--c", C[s]); d.setAttribute("aria-label", N[s]);
    d.addEventListener("click", function () { exGo(i); });
    $("ex-dots").appendChild(d);
  });
  function exGo(i) {
    exK = (i + S3.SOLIDS.length) % S3.SOLIDS.length;
    var s = S3.SOLIDS[exK]; seen[s] = true;
    ex.setShape(s); ex.hop();
    var nm = $("ex-name"); nm.textContent = N[s]; nm.style.color = C[s]; pop(nm);
    $("ex-dots").querySelectorAll(".m-dot").forEach(function (d, j) { d.classList.toggle("on", j === exK); if (seen[S3.SOLIDS[j]]) d.classList.add("seen"); });
    var left = S3.SOLIDS.length - Object.keys(seen).length;
    if (left === 0) {
      $("ex-done").hidden = false;
      if (!stars[1]) { say("رائع! تعرّفت على المجسّمات الستة.", "s1_done"); earn(1); return; }
    }
    sayClip(s, left ? " اسحب" + it_(s) + " بإصبعك، ثم اضغط السهم." : "");
  }
  $("ex-prev").addEventListener("click", function () { exGo(exK - 1); });
  $("ex-next").addEventListener("click", function () { exGo(exK + 1); });
  $("ex-done").addEventListener("click", function () { show(2); });
  starters[1] = function () { exGo(exK); };

  /* ---------- 2. colour and count the flat faces ---------- */
  var CT = ["cube", "pyramid", "cylinder", "cone"], ctK = 0, ctDone = false;
  var ct = S3.mount($("ct-3d"), { shape: CT[0], pickFaces: true, pickOnce: true, autoSpin: false, onFace: ctFace });
  document.querySelectorAll("[data-rot]").forEach(function (b) {
    b.addEventListener("click", function () { var r = b.getAttribute("data-rot").split(","); ct.nudge(+r[0] * Math.PI / 2, +r[1] * Math.PI / 2); });
  });
  function ctDots(n, total) {
    var box = $("ct-dots"); box.innerHTML = "";
    for (var i = 0; i < total; i++) box.appendChild(el("span", i < n ? "on" : ""));
    var num = $("ct-num"); num.textContent = ar(n); if (n) pop(num);
  }
  function ctStart(i) {
    ctK = i; ctDone = false; var s = CT[i];
    ct.setShape(s); ct.resetFaces(); ct.view(0.6, -0.42);
    $("ct-round").textContent = N[s] + " (" + ar(i + 1) + " من " + ar(CT.length) + ")";
    $("ct-next").hidden = true; ctDots(0, F[s].flat);
    say("اضغط على كل وجه مستوٍ في " + AL[s] + " ليصير أصفر. الأسهم تُدير المجسّم.", "ct_" + s);
  }
  function ctFace(n) {
    var s = CT[ctK], total = F[s].flat;
    ctDots(n, total);
    if (n >= total && !ctDone) {
      ctDone = true; right(); $("ct-next").hidden = false;
      var cnt = total === 1 ? "وجه مستوٍ واحد" : total === 2 ? "وجهان مستويان" : ar(total) + " أوجه مستوية";
      var extra = s === "cylinder" ? " كلاهما دائرة، والباقي سطح منحنٍ." : s === "cone" ? " وهو دائرة، والباقي سطح منحنٍ." : "";
      say("أحسنت! في " + AL[s] + " " + cnt + "." + extra, "ctok_" + s);
      if (ctK === CT.length - 1) earn(2);
    } else if (!ctDone) { right(); }
  }
  $("ct-next").addEventListener("click", function () { if (ctK < CT.length - 1) ctStart(ctK + 1); else show(3); });
  starters[2] = function () { ctStart(ctDone && ctK === CT.length - 1 ? 0 : ctK); };

  /* ---------- 3. does it roll? ---------- */
  var RL = U.shuffle ? U.shuffle(S3.SOLIDS.slice()) : S3.SOLIDS.slice(), rlK = 0, rlFirst = 0, rlAnswered = false;
  var rl = S3.mount($("rl-3d"), { shape: RL[0], roll: false, autoSpin: false });
  function rlStart(i) {
    rlK = i; rlAnswered = false; var s = RL[i];
    rl.setShape(s); rl.view(0.6, -0.3);
    $("rl-round").textContent = ar(i + 1) + " من " + ar(RL.length);
    var nm = $("rl-name"); nm.textContent = N[s]; nm.style.color = C[s];
    $("rl-next").hidden = true;
    ["rl-yes", "rl-no"].forEach(function (id) { var b = $(id); b.disabled = false; b.classList.remove("right", "wrong"); });
    say(thisIs(s) + ". هل " + (fem(s) ? "تتدحرج إذا دفعناها" : "يتدحرج إذا دفعناه") + "؟ اختر.", "rlq_" + s);
  }
  function rlAnswer(yes) {
    if (rlAnswered) return; rlAnswered = true;
    var s = RL[rlK], truth = F[s].curved, ok = yes === truth;
    var btn = $(yes ? "rl-yes" : "rl-no"), other = $(yes ? "rl-no" : "rl-yes");
    btn.classList.add(ok ? "right" : "wrong"); if (!ok) other.classList.add("right");
    $("rl-yes").disabled = $("rl-no").disabled = true;
    rl.set("roll", true); rl.roll();
    if (ok) { right(); rlFirst++; } else wrong();
    var why = truth ? "لأن ل" + it_(s) + " سطحاً منحنياً." : "لأن أوجهه كلها مستوية.";
    say((ok ? "صحيح! " : "انظر جيداً! ") + AL[s] + " " + F[s].rolls + "، " + why, (ok ? "rlok_" : "rlno_") + s);
    $("rl-next").hidden = false;
    if (rlK === RL.length - 1) earn(3);
  }
  $("rl-yes").addEventListener("click", function () { rlAnswer(true); });
  $("rl-no").addEventListener("click", function () { rlAnswer(false); });
  $("rl-next").addEventListener("click", function () { if (rlK < RL.length - 1) rlStart(rlK + 1); else show(4); });
  starters[3] = function () { rlStart(rlAnswered && rlK === RL.length - 1 ? 0 : rlK); };

  /* ---------- 4. cargo: drag (or tap) each object to the solid it looks like ---------- */
  var items = (LAB.items || []).slice(); if (U.shuffle) items = U.shuffle(items);
  var cgK = 0, cgFirst = 0, cgMiss = false, picked = false, bins = {};
  var HINT = {
    sphere: "هل يتدحرج في كل اتجاه مثل الكرة؟", cube: "هل كل أوجهه مربعات متساوية؟", prism: "هل أوجهه مستطيلات؟",
    pyramid: "هل قاعدته مربعة وله رأس في الأعلى؟", cone: "هل قاعدته دائرة وله رأس في الأعلى؟", cylinder: "هل له وجهان دائريان؟"
  };
  S3.SOLIDS.forEach(function (s) {
    var b = el("button", "m-bin"); b.type = "button"; b.style.setProperty("--c", C[s]); b.setAttribute("data-s", s);
    var c = el("canvas", "s3d"); b.appendChild(c); b.appendChild(el("span", "m-bin-name", N[s])); b._got = el("span", "m-got"); b.appendChild(b._got);
    b.addEventListener("click", function () { if (picked) drop(s); else say("اسحب البطاقة إلى الصندوق، أو اضغط البطاقة ثم الصندوق.", "cg_help"); });
    $("cg-bins").appendChild(b); bins[s] = b;
    requestAnimationFrame(function () { S3.mount(c, { shape: s, interactive: false }); });
  });
  function cgProg() {
    var p = $("cg-prog"); p.innerHTML = "";
    items.forEach(function (_, i) { p.appendChild(el("span", i < cgK ? "on" : i === cgK ? "now" : "")); });
  }
  function cgShow() {
    cgProg(); picked = false; cgMiss = false;
    var card = $("cg-card");
    if (cgK >= items.length) { card.hidden = true; return finish(); }
    var it = items[cgK]; card.hidden = false; card.classList.remove("picked");
    $("cg-emoji").textContent = it.emoji; $("cg-label").textContent = it.label; pop(card);
    say("ما شكل «" + it.label + "»؟ اسحب البطاقة إلى المجسّم الذي يشبهها.", "cgq_" + (LAB.items || []).indexOf(it));
  }
  function drop(s) {
    var it = items[cgK], bin = bins[s];
    if (it.shape === s) {
      if (!cgMiss) cgFirst++;
      bin._got.textContent += it.emoji; pop(bin); right();
      say("أحسنت! شكل «" + it.label + "» مثل " + AL[s] + ".", "cgok_" + (LAB.items || []).indexOf(it));
      cgK++; setTimeout(cgShow, 1100); picked = false; $("cg-card").hidden = true; cgProg();
    } else {
      cgMiss = true; shake(bin); wrong();
      say("ليس هذا الصندوق. فكّر: " + (HINT[it.shape] || "قارن الأوجه."), "cgno_" + it.shape);
      picked = false; $("cg-card").classList.remove("picked");
    }
  }
  // drag with a floating copy; a short tap selects the card instead
  (function () {
    var card = $("cg-card"), ghost = null, sx = 0, sy = 0, moved = 0, over = null;
    function binAt(x, y) { var e = document.elementFromPoint(x, y); return e && e.closest ? e.closest(".m-bin") : null; }
    card.addEventListener("pointerdown", function (e) {
      sx = e.clientX; sy = e.clientY; moved = 0;
      try { card.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ }
    });
    card.addEventListener("pointermove", function (e) {
      if (!card.hasPointerCapture || !card.hasPointerCapture(e.pointerId)) return;
      moved = Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy);
      if (moved > 10 && !ghost) {
        var r = card.getBoundingClientRect();
        ghost = card.cloneNode(true); ghost.removeAttribute("id"); ghost.className = "m-card m-ghost";
        ghost.style.width = r.width + "px"; document.body.appendChild(ghost); card.classList.add("lifted");
      }
      if (ghost) {
        ghost.style.transform = "translate(" + (e.clientX - ghost.offsetWidth / 2) + "px," + (e.clientY - ghost.offsetHeight / 2) + "px) rotate(-4deg)";
        var b = binAt(e.clientX, e.clientY);
        if (b !== over) { if (over) over.classList.remove("over"); over = b; if (b) b.classList.add("over"); }
      }
    });
    function end(e) {
      if (over) over.classList.remove("over");
      var b = ghost ? binAt(e.clientX, e.clientY) : null;
      if (ghost) { ghost.remove(); ghost = null; card.classList.remove("lifted"); }
      over = null;
      if (b) { picked = true; drop(b.getAttribute("data-s")); }
      else if (moved <= 10) { picked = true; card.classList.add("picked"); say("الآن اضغط على المجسّم الذي يشبه «" + items[cgK].label + "».", "cg_pick"); }
    }
    card.addEventListener("pointerup", end);
    card.addEventListener("pointercancel", function () { if (ghost) { ghost.remove(); ghost = null; card.classList.remove("lifted"); } });
  })();
  starters[4] = function () { if (cgK < items.length) cgShow(); };

  /* ---------- finish: the rocket launches ---------- */
  function finish() {
    stars[4] = true;
    show(5);
    var n = 0; document.querySelectorAll("#fin-stars span").forEach(function (sp, i) { var on = stars[i + 1]; sp.classList.toggle("on", on); if (on) n++; });
    $("fin-text").textContent = "حمّلت " + ar(items.length) + " أشياء، وأصبت من أول مرة في " + ar(cgFirst) + ". جمعت " + ar(n) + " نجوم من ٤.";
    var l = $("launch"); l.classList.remove("go"); void l.offsetWidth; l.classList.add("go");
    if (U.confetti) U.confetti(2400);
    if (U.say && !(U.isMuted && U.isMuted())) U.say(VOICE.fin || null, LINES.fin || "انطلقت المركبة! أحسنت يا بطل.", true);
  }
  $("again").addEventListener("click", function () {
    stars = { 1: false, 2: false, 3: false, 4: false }; seen = {}; exK = 0; ctK = 0; ctDone = false; rlK = 0; rlAnswered = false;
    cgK = 0; cgFirst = 0; if (U.shuffle) { items = U.shuffle(items); RL = U.shuffle(RL); }
    Object.keys(bins).forEach(function (k) { bins[k]._got.textContent = ""; });
    $("ex-done").hidden = true; $("ex-dots").querySelectorAll(".m-dot").forEach(function (d) { d.classList.remove("seen"); });
    show(1);
  });
})();
