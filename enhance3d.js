/* enhance3d.js — adds interactive 3D solids to the generated pages (quiz, assessments, game, 360 tour).
   Runs after the page's own script; never changes answers or scoring. Needs solid3d.js and common.js (window.U). */
(function () {
  "use strict";
  var S3 = window.Solid3D, U = window.UI || {};
  if (!S3) return;
  var $ = function (id) { return document.getElementById(id); };
  var mode = document.body.getAttribute("data-mode") || "";
  var page = location.pathname.split("/").pop() || "index.html";
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  var FLAT = { square: 1, rect: 1, circle: 1, triangle: 1 };

  function viewer(shape, cls, opts) {
    var c = el("canvas", cls || "s3d");
    c.setAttribute("role", "img");
    c.setAttribute("aria-label", "مجسّم ثلاثي الأبعاد: " + (S3.NAMES[shape] || ""));
    var o = { shape: shape }; for (var k in (opts || {})) o[k] = opts[k];
    requestAnimationFrame(function () { c._v = S3.mount(c, o); });
    return c;
  }

  /* ---------- 1. decorative orbit of solids on the start screen ---------- */
  function orbit() {
    var start = $("start"); if (!start) return;
    var hero = $("s-emoji") || $("i-emoji"); if (!hero || hero._orbit) return;
    hero._orbit = true;
    var row = el("div", "orbit3d"); row.setAttribute("aria-hidden", "true");
    S3.SOLIDS.forEach(function (s, i) {
      var c = viewer(s, "s3d mini", { interactive: true });
      c.style.animationDelay = (i * 0.25) + "s";
      row.appendChild(c);
    });
    hero.parentNode.insertBefore(row, hero.nextSibling);
    var tip = el("p", "orbit-tip", "👆 اسحب أي مجسّم لتدوّره");
    row.parentNode.insertBefore(tip, row.nextSibling);
  }

  /* ---------- 2. quiz + assessments: big emoji in the stem, 3D solid in the feedback ---------- */
  var EMO_RE = /(\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic})*)/gu;
  function bigEmoji(node) {
    if (!node || node._big === node.textContent) return;
    var t = node.textContent;
    if (!EMO_RE.test(t)) { node._big = t; return; }
    EMO_RE.lastIndex = 0;
    node.innerHTML = "";
    t.split(EMO_RE).forEach(function (part, i) {
      if (!part) return;
      if (i % 2) node.appendChild(el("span", "emo-big", part)); else node.appendChild(document.createTextNode(part));
    });
    node._big = node.textContent;
  }
  function solidFor(stem, ans) {
    return S3.fromText(ans, false) || S3.fromText(stem, false) || S3.fromEmoji(ans) || S3.fromText(ans, true) || S3.fromEmoji(stem);
  }
  function feedback3d() {
    var sheet = $("sheet"); if (!sheet || sheet.hidden) return;
    var old = sheet.querySelector(".fb3d"); if (old) { if (old._v) old._v.destroy(); old.remove(); }
    var right = document.querySelector("#options .opt.right, #options .opt.reveal");
    if (!right) return;
    var stem = ($("stem") || {}).textContent || "", ans = (right.querySelector(".txt") || right).textContent;
    var shape = solidFor(stem, ans); if (!shape) return;
    var verts = /رأس|رؤوس/.test(stem), faces = /وجه|أوجه|فرد/.test(stem);
    var box = el("div", "fb3d");
    var c = viewer(shape, "s3d fb", { showVertices: verts, pickFaces: faces });
    box.appendChild(c);
    var cap = el("div", "fb3d-cap");
    cap.appendChild(el("b", "", FLAT[shape] ? "شكل مستوٍ: " + S3.NAMES[shape] : "هذا هو: " + S3.NAMES[shape]));
    cap.appendChild(el("span", "", FLAT[shape] ? "مسطّح، ليس له سُمك." : (faces ? "اضغط على الأوجه لتعدّها، واسحبه لتدوّره." : verts ? "النقاط الصفراء هي الرؤوس. اسحبه لتدوّره." : "اسحبه بإصبعك لتراه من كل الجهات.")));
    box.appendChild(cap);
    var next = $("next");
    sheet.insertBefore(box, next);
    box._v = null; setTimeout(function () { box._v = c._v; }, 50);
  }
  function quiz() {
    var stem = $("stem"), sheet = $("sheet");
    if (stem) new MutationObserver(function () { bigEmoji(stem); }).observe(stem, { childList: true, characterData: true, subtree: true });
    var opts = $("options");
    if (opts) new MutationObserver(function () { opts.querySelectorAll(".txt").forEach(bigEmoji); }).observe(opts, { childList: true });
    if (sheet) new MutationObserver(feedback3d).observe(sheet, { attributes: true, attributeFilter: ["hidden"] });
    // a door to the 3D lab on the result screen
    var res = $("result"), again = $("again");
    if (res && again && !$("lab-door")) {
      var a = el("a", "btn block ghost lab-door"); a.id = "lab-door"; a.href = "lab3d.html";
      a.innerHTML = '<span class="emoji" aria-hidden="true">🧊</span> جرّب مختبر المجسّمات ثلاثي الأبعاد';
      res.insertBefore(a, again);
    }
  }

  /* ---------- 3. game: a spinning solid on every bin that names a shape ---------- */
  function game() {
    var board = $("board"); if (!board) return;
    // Raed reads the game aloud: every sentence the game shows has a recorded clip (LAB.game: text → mp3)
    var GV = (window.LAB && LAB.game) || {};
    function speak(t) { t = (t || "").trim(); if (GV[t] && U.say && !(U.isMuted && U.isMuted())) U.say(GV[t], t, true); }
    var go = $("go"), hello = $("i-hello");
    if (go && hello) go.addEventListener("click", function () { speak(hello.textContent); setTimeout(function () { var p = $("l-prompt"); if (p) speak(p.textContent); }, 2600); });
    var pr = $("l-prompt"), sy = $("l-say"), started = false;
    if (pr) new MutationObserver(function () { if (started) speak(pr.textContent); started = true; }).observe(pr, { childList: true, characterData: true, subtree: true });
    if (sy) new MutationObserver(function () { if (sy.textContent) speak(sy.textContent); }).observe(sy, { childList: true, characterData: true, subtree: true });
    new MutationObserver(function (ms) {
      ms.forEach(function (m) { m.addedNodes.forEach(function (n) {
        if (n.nodeType === 1 && n.classList.contains("overlay")) setTimeout(function () {
          if (n.style.visibility === "hidden") return;   // gamefx.js holds the final screen until the launch ends, then reads it
          var ps = n.querySelectorAll(".dialog p"); for (var i = 0; i < ps.length; i++) if (GV[ps[i].textContent.trim()]) { speak(ps[i].textContent); break; }
        }, 0)
      }); });
    }).observe(document.body, { childList: true });
    function deck() {
      board.querySelectorAll(".bin h3, .target-head").forEach(function (h) {
        if (h._s3) return; h._s3 = true;
        var s = S3.fromText(h.textContent, true); if (!s) return;
        h.classList.add("has3d");
        h.insertBefore(viewer(s, "s3d bin3d"), h.firstChild);
      });
    }
    new MutationObserver(deck).observe(board, { childList: true, subtree: true });
    deck();
  }

  /* ---------- 4. 360 tour: floating solids you can tap in the scene ---------- */
  var toastBox = null;
  function solidToast(shape) {
    if (toastBox) { if (toastBox._c && toastBox._c._v) toastBox._c._v.destroy(); toastBox.remove(); }
    var F = S3.FACTS[shape] || {};
    toastBox = el("div", "solid-toast"); toastBox.setAttribute("role", "status");
    var c = viewer(shape, "s3d toast3d", { showVertices: true }); toastBox._c = c;
    toastBox.appendChild(c);
    var t = el("div", "");
    t.appendChild(el("b", "", S3.NAMES[shape]));
    t.appendChild(el("span", "", "أوجه مستوية: " + (U.ar ? U.ar(F.flat) : F.flat) + " · رؤوس: " + (U.ar ? U.ar(F.vertices) : F.vertices) + " · " + F.rolls));
    toastBox.appendChild(t);
    var x = el("button", "toast-x", "×"); x.type = "button"; x.setAttribute("aria-label", "أغلق");
    x.addEventListener("click", function () { toastBox.remove(); toastBox = null; });
    toastBox.appendChild(x);
    document.body.appendChild(toastBox);
    var clip = window.LAB && LAB.clips && LAB.clips[shape];
    if (U.say && !(U.isMuted && U.isMuted())) U.say(clip ? clip.src : null, clip ? clip.text : S3.NAMES[shape], true);
  }
  function tour() {
    var host = $("scene-host"); if (!host) return;
    var tries = 0;
    (function wait() {
      var scene = host.querySelector("a-scene");
      if (!scene || !scene.hasLoaded) { if (tries++ < 600) setTimeout(wait, 200); return; }
      if (scene._solids) return; scene._solids = true;
      var calm = U.reduced && U.reduced();
      var defs = {
        sphere:   ["a-sphere", "radius: 0.32"],
        cube:     ["a-box", "width: 0.55; height: 0.55; depth: 0.55"],
        pyramid:  ["a-cone", "radius-bottom: 0.42; radius-top: 0.001; height: 0.65; segments-radial: 4"],
        cone:     ["a-cone", "radius-bottom: 0.36; radius-top: 0.001; height: 0.7; segments-radial: 36"],
        cylinder: ["a-cylinder", "radius: 0.28; height: 0.7; segments-radial: 36"],
        prism:    ["a-box", "width: 0.85; height: 0.45; depth: 0.45"]
      };
      var down = null;
      scene.canvas && scene.canvas.addEventListener("pointerdown", function (e) { down = [e.clientX, e.clientY]; });
      S3.SOLIDS.forEach(function (s, i) {
        var a = -(i + 0.5) / 6 * Math.PI * 2, R = 3.3;
        var root = document.createElement("a-entity");
        root.setAttribute("position", (R * Math.sin(a)).toFixed(2) + " 0.6 " + (-R * Math.cos(a)).toFixed(2));
        var d = defs[s], m = document.createElement(d[0]);
        d[1].split(";").forEach(function (kv) { var p = kv.split(":"); if (p[1]) m.setAttribute(p[0].trim(), p[1].trim()); });
        if (s === "pyramid") m.setAttribute("rotation", "0 45 0");
        m.setAttribute("material", "color: " + S3.COLORS[s] + "; roughness: 0.55; flatShading: " + (s === "sphere" ? "false" : "true"));
        m.className = "hit solid3d";
        if (!calm) {
          root.setAttribute("animation__spin", "property: rotation; to: 0 360 0; loop: true; dur: " + (9000 + i * 900) + "; easing: linear");
          m.setAttribute("animation__bob", "property: position; from: 0 -0.05 0; to: 0 0.07 0; dir: alternate; loop: true; dur: " + (1500 + i * 200) + "; easing: easeInOutSine");
        }
        var pad = document.createElement("a-cylinder");
        pad.setAttribute("radius", "0.42"); pad.setAttribute("height", "0.06"); pad.setAttribute("position", "0 -0.55 0");
        pad.setAttribute("material", "color: #FFFFFF; roughness: 0.9");
        root.appendChild(pad); root.appendChild(m);
        m.addEventListener("click", function (e) {
          var ev = e.detail && e.detail.mouseEvent;
          if (down && ev && Math.abs(ev.clientX - down[0]) + Math.abs(ev.clientY - down[1]) > 12) return;
          solidToast(s);
        });
        m.addEventListener("mouseenter", function () { m.object3D.scale.set(1.15, 1.15, 1.15); });
        m.addEventListener("mouseleave", function () { m.object3D.scale.set(1, 1, 1); });
        scene.appendChild(root);
      });
      var hint = el("div", "tour-hint3d", "✨ في المحطة ستة مجسّمات تطفو حولك. اضغط على أي مجسّم لتعرف اسمه.");
      document.body.appendChild(hint);
      setTimeout(function () { hint.classList.add("out"); }, 7000);
    })();
    // also offer the lab from the intro card
    var how = $("i-how");
    if (how && !$("lab-door")) {
      var a = el("a", "btn block ghost lab-door"); a.id = "lab-door"; a.href = "lab3d.html";
      a.innerHTML = '<span class="emoji" aria-hidden="true">🧊</span> قبل الجولة: مختبر المجسّمات 3D';
      how.parentNode.insertBefore(a, how.nextSibling);
    }
  }

  function boot() {
    orbit();
    if (page === "index.html" || page === "assessment.html" || mode === "pretest") quiz();
    if (page === "game.html") game();
    if (page === "tour360.html") tour();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
