/* Path 1 in VR: the cargo hold of the ship (A-Frame). Levels come from vr-data.js (built from project.json).
   Everything drawn in 3D is a canvas texture, so Arabic letters and emoji render correctly without font files. */
(function () {
  "use strict";
  var D = window.VR;
  var AF = ["https://cdn.jsdelivr.net/npm/aframe@1.6.0/dist/aframe-v1.6.0.min.js", "https://aframe.io/releases/1.6.0/aframe.min.js"];
  var FONT = '700 {px}px "IBM Plex Sans Arabic","Tajawal","Segoe UI",Tahoma,sans-serif';
  var $ = function (id) { return document.getElementById(id); };
  var go = $("go"), err = $("err"), live = $("live");

  function loadScript(src) {
    return new Promise(function (ok, bad) {
      var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = bad; document.head.appendChild(s);
    });
  }

  /* ---------------- sound ---------------- */
  var actx = null, voice = null, muted = false;
  function beep(freqs, dur) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var t = actx.currentTime;
      freqs.forEach(function (f, i) {
        var o = actx.createOscillator(), g = actx.createGain();
        o.type = "sine"; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + i * dur);
        g.gain.exponentialRampToValueAtTime(0.25, t + i * dur + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + (i + 1) * dur);
        o.connect(g); g.connect(actx.destination); o.start(t + i * dur); o.stop(t + (i + 1) * dur + 0.02);
      });
    } catch (e) { /* no audio */ }
  }
  var sfx = { ok: function () { beep([660, 880], 0.12); }, bad: function () { beep([220, 170], 0.16); }, pick: function () { beep([520], 0.08); },
              win: function () { beep([523, 659, 784, 1047], 0.13); } };
  function say(text) {
    live.textContent = text;
    var id = D.audio[text];
    if (!id || muted) return;
    try { if (voice) voice.pause(); voice = new Audio("audio/" + id + ".mp3"); voice.play().catch(function () {}); } catch (e) { /* ignore */ }
  }

  /* ---------------- canvas helpers ---------------- */
  function wrap(ctx, text, maxW) {
    var words = text.split(" "), lines = [], cur = "";
    words.forEach(function (w) {
      var t = cur ? cur + " " + w : w;
      if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
    });
    if (cur) lines.push(cur);
    return lines;
  }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function canvas(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }

  /* a flat entity whose texture is drawn by fn(ctx, w, h); redraw(el) re-runs it */
  function surface(w, h, px, fn, attrs) {
    var el = document.createElement("a-plane");
    el.setAttribute("width", w); el.setAttribute("height", h);
    el._cv = canvas(Math.round(w * px), Math.round(h * px)); el._fn = fn;
    fn(el._cv.getContext("2d"), el._cv.width, el._cv.height);
    el.setAttribute("material", { shader: "flat", transparent: true });
    el.addEventListener("loaded", function () {   /* own texture per canvas (A-Frame would share one by src string) */
      var m = el.getObject3D("mesh"); if (!m) return;
      var t = new THREE.CanvasTexture(el._cv); if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
      m.material.map = t; m.material.needsUpdate = true; el._tex = t;
    });
    if (attrs) Object.keys(attrs).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    return el;
  }
  function redraw(el, fn) {
    if (fn) el._fn = fn;
    var c = el._cv, ctx = c.getContext("2d"); ctx.clearRect(0, 0, c.width, c.height); el._fn(ctx, c.width, c.height);
    if (el._tex) el._tex.needsUpdate = true;
  }
  function textBox(text, o) {
    o = o || {};
    return function (ctx, w, h) {
      rr(ctx, 4, 4, w - 8, h - 8, h * 0.18); ctx.fillStyle = o.bg || "rgba(255,255,255,.96)"; ctx.fill();
      ctx.lineWidth = 6; ctx.strokeStyle = o.line || "#7C3AED"; ctx.stroke();
      var px = o.px || Math.round(h * 0.3); ctx.fillStyle = o.ink || "#1E1B3A"; ctx.direction = "rtl"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      var lines;
      do { ctx.font = FONT.replace("{px}", px); lines = wrap(ctx, text, w * 0.86); px -= 3; } while (lines.length * px * 1.3 > h * 0.8 && px > 14);
      var lh = px * 1.3, y0 = h / 2 - (lines.length - 1) * lh / 2;
      lines.forEach(function (l, i) { ctx.fillText(l, w / 2, y0 + i * lh); });
    };
  }
  function card(item, state) {
    return function (ctx, w, h) {
      var bg = state === "ok" ? "#DCFCE7" : state === "bad" ? "#FEE2E2" : state === "sel" ? "#FEF3C7" : "#FFFFFF";
      var line = state === "ok" ? "#15803D" : state === "bad" ? "#DC2626" : state === "sel" ? "#F59E0B" : "#7C3AED";
      rr(ctx, 6, 6, w - 12, h - 12, 36); ctx.fillStyle = bg; ctx.fill(); ctx.lineWidth = 10; ctx.strokeStyle = line; ctx.stroke();
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.direction = "rtl";
      ctx.font = Math.round(h * 0.42) + 'px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; ctx.fillStyle = "#000"; ctx.fillText(item.emoji, w / 2, h * 0.38);
      var px = Math.round(h * 0.15); do { ctx.font = FONT.replace("{px}", px); px -= 2; } while (ctx.measureText(item.label).width > w * 0.84 && px > 12);
      ctx.fillStyle = "#1E1B3A"; ctx.fillText(item.label, w / 2, h * 0.8);
      if (state === "ok") { ctx.font = "700 " + Math.round(h * 0.2) + "px sans-serif"; ctx.fillStyle = "#15803D"; ctx.fillText("✓", w * 0.84, h * 0.14); }
    };
  }

  /* ---------------- game ---------------- */
  var S = { lv: 0, stars: 0, lvMistakes: 0, t0: 0, started: false, busy: false, time: 0 };
  var scene, stage, hud, prompt, bubble, banner;

  function el(tag, attrs, parent) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(e);
    return e;
  }
  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[d]; }); }
  function fmt(s) { var m = Math.floor(s / 60), r = s % 60; return ar(m) + ":" + ar(r < 10 ? "0" + r : r); }

  function drawHud() {
    return function (ctx, w, h) {
      rr(ctx, 4, 4, w - 8, h - 8, h * 0.3); ctx.fillStyle = "rgba(30,27,58,.85)"; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = "#EC4899"; ctx.stroke();
      ctx.textBaseline = "middle"; ctx.direction = "rtl"; ctx.fillStyle = "#fff"; ctx.font = FONT.replace("{px}", Math.round(h * 0.42));
      ctx.textAlign = "right"; ctx.fillText("المرحلة " + ar(Math.min(S.lv + 1, D.levels.length)) + "/" + ar(D.levels.length), w - 30, h / 2);
      ctx.textAlign = "center"; ctx.fillText("★ " + ar(S.stars), w / 2, h / 2);
      ctx.textAlign = "left"; ctx.fillText("⏱ " + fmt(S.time), 30, h / 2);
    };
  }
  function setPrompt(t) { redraw(prompt, textBox(t, { bg: "rgba(30,27,58,.92)", ink: "#FFFFFF", line: "#22D3EE" })); }
  function setBubble(t, kind) {
    redraw(bubble, textBox(t, { line: kind === "bad" ? "#DC2626" : kind === "ok" ? "#15803D" : "#7C3AED", bg: kind === "bad" ? "#FEE2E2" : kind === "ok" ? "#DCFCE7" : "rgba(255,255,255,.96)" }));
  }
  function feedback(t, kind) { setBubble(t, kind); say(t); }

  function hit(e) { e.classList.add("hit"); return e; }
  function pulse(e) { e.setAttribute("animation__p", { property: "scale", from: "1 1 1", to: "1.12 1.12 1.12", dur: 160, dir: "alternate", loop: 1, easing: "easeOutQuad" }); }
  function shake(e) { var p = e.getAttribute("position"); e.setAttribute("animation__s", { property: "position", from: (p.x - 0.07) + " " + p.y + " " + p.z, to: (p.x + 0.07) + " " + p.y + " " + p.z, dur: 70, dir: "alternate", loop: 4 }); }

  function clearStage() { while (stage.firstChild) stage.removeChild(stage.firstChild); }

  function startLevel(i) {
    bubble.setAttribute("visible", true); S.lv = i; S.lvMistakes = 0; S.busy = false; clearStage(); redraw(hud);
    var L = D.levels[i];
    setPrompt(L.prompt); say(L.prompt); setBubble(L.type === "choose" ? "اضغط على كل ما يناسب." : "اختر بطاقة، ثم اضغط على الصندوق.");
    if (L.type === "choose") buildChoose(L); else buildSort(L);
  }

  function levelDone(L) {
    S.busy = true;
    var st = Math.max(1, 3 - S.lvMistakes); S.stars += st; redraw(hud);
    sfx.win(); setBubble(L.win, "ok"); say(L.win);
    for (var k = 0; k < st; k++) {
      var s = surface(0.5, 0.5, 128, function (ctx, w, h) { ctx.font = Math.round(h * 0.8) + "px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#FBBF24"; ctx.fillText("★", w / 2, h / 2); }, { position: (k - (st - 1) / 2) * 0.7 + " 1.2 -2.6" });
      s.setAttribute("animation", { property: "position", to: (k - (st - 1) / 2) * 0.7 + " 2.4 -2.6", dur: 1400, easing: "easeOutQuad" });
      stage.appendChild(s);
    }
    setTimeout(function () { if (S.lv + 1 < D.levels.length) startLevel(S.lv + 1); else finish(); }, 2800);
  }

  function buildChoose(L) {
    var n = L.items.length, need = L.items.filter(function (x) { return x.ok; }).length, found = 0;
    L.items.forEach(function (it, i) {
      var a = (i - (n - 1) / 2) * 24 * Math.PI / 180, r = 3, done = false;
      var e = surface(1, 1.25, 256, card(it, ""), { position: (Math.sin(a) * r) + " 1.2 " + (-Math.cos(a) * r), rotation: "0 " + (-a * 180 / Math.PI) + " 0" });
      hit(e);
      e.addEventListener("click", function () {
        if (S.busy || done) return;
        if (it.ok) {
          done = true; found++; sfx.ok(); redraw(e, card(it, "ok")); pulse(e); e.classList.remove("hit");
          var t = "نعم! «" + it.label + "» صحيح."; feedback(t, "ok");
          if (found === need) { setTimeout(function () { levelDone(L); }, 900); S.busy = true; }
        } else {
          S.lvMistakes++; sfx.bad(); redraw(e, card(it, "bad")); shake(e);
          feedback("«" + it.label + "» ليس منها. جرّب غيره.", "bad");
          setTimeout(function () { redraw(e, card(it, "")); }, 900);
        }
      });
      stage.appendChild(e);
    });
  }

  function crate(label, x, color) {
    var g = el("a-entity", { position: x + " 0.55 -2.7" }, stage);
    el("a-box", { width: 1.5, height: 1, depth: 1, color: color, metalness: 0.5, roughness: 0.5 }, g);
    var lab = surface(1.4, 0.5, 256, function (ctx, w, h) {
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.direction = "rtl"; var px = Math.round(h * 0.6);
      do { ctx.font = FONT.replace("{px}", px); px -= 2; } while (ctx.measureText(label).width > w * 0.9 && px > 12);
      rr(ctx, 4, 4, w - 8, h - 8, 24); ctx.fillStyle = "rgba(255,255,255,.95)"; ctx.fill(); ctx.fillStyle = "#1E1B3A"; ctx.fillText(label, w / 2, h / 2 + 3);
    }, { position: "0 0.15 0.52" });
    g.appendChild(lab);
    var top = el("a-box", { width: 1.5, height: 0.08, depth: 1, color: "#1E1B3A", position: "0 0.54 0" }, g);
    g.appendChild(top);
    return g;
  }

  function buildSort(L) {
    var n = L.items.length, sel = null, placed = 0, colors = ["#7C3AED", "#EC4899"];
    var bins = L.bins.map(function (b, bi) {
      var g = crate(b, bi === 0 ? 1.25 : -1.25, colors[bi]); hit(g);
      g.addEventListener("click", function () {
        if (S.busy) return;
        if (!sel) { sfx.pick(); feedback("اختر بطاقة أولاً، ثم اضغط هنا.", ""); return; }
        var it = sel.it, e = sel.e;
        if (it.bin === bi) {
          sfx.ok(); sel = null; e.classList.remove("hit"); placed++;
          e.setAttribute("animation__f", { property: "position", to: (bi === 0 ? 1.25 : -1.25) + " 1.2 -2.7", dur: 450, easing: "easeInQuad" });
          e.setAttribute("animation__sc", { property: "scale", to: "0.01 0.01 0.01", dur: 450, delay: 300 });
          feedback("أحسنت! «" + it.label + "» في «" + b + "».", "ok");
          if (placed === n) { S.busy = true; setTimeout(function () { levelDone(L); }, 900); }
        } else {
          S.lvMistakes++; sfx.bad(); redraw(e, card(it, "bad")); shake(g);
          feedback("«" + it.label + "» ليس في «" + b + "». جرّب السلة الأخرى.", "bad");
          setTimeout(function () { redraw(e, card(it, "")); }, 700); sel = null;
        }
      });
      return g;
    });
    L.items.forEach(function (it, i) {
      var x = ((n - 1) / 2 - i) * 1.0, e = surface(0.85, 1.0, 256, card(it, ""), { position: x + " 1.75 -3.0" });
      hit(e);
      e.addEventListener("click", function () {
        if (S.busy || !e.classList.contains("hit")) return;
        if (sel && sel.e !== e) redraw(sel.e, card(sel.it, ""));
        sel = { it: it, e: e }; redraw(e, card(it, "sel")); pulse(e); sfx.pick(); feedback("الآن اضغط على السلة المناسبة.", "");
      });
      stage.appendChild(e);
    });
  }

  function finish() {
    clearStage(); bubble.setAttribute("visible", false); S.busy = true; var max = D.levels.length * 3;
    setPrompt("انطلقت المركبة! أنت جاهز لنشاط الهدف."); say("انطلقت المركبة! أنت جاهز لنشاط الهدف.");
    setBubble("النجوم: " + ar(S.stars) + " من " + ar(max) + " · الوقت: " + fmt(S.time), "ok");
    var res = surface(2.6, 1.0, 256, textBox("النتيجة: " + ar(S.stars) + " من " + ar(max) + " نجمة · الوقت: " + fmt(S.time), { px: 70, line: "#FBBF24" }), { position: "0 1.65 -2.8" });
    stage.appendChild(res);
    var b1 = surface(1.5, 0.5, 256, textBox("العب مرة أخرى", { line: "#EC4899", px: 60 }), { position: "0.9 0.75 -2.8" }); hit(b1);
    var b2 = surface(1.8, 0.5, 256, textBox("نشاط التقييم", { line: "#15803D", px: 60 }), { position: "-1.0 0.75 -2.8" }); hit(b2);
    b1.addEventListener("click", function () { S.stars = 0; S.t0 = Date.now(); S.time = 0; startLevel(0); });
    b2.addEventListener("click", function () { location.href = "assessment.html?path=1"; });
    stage.appendChild(b1); stage.appendChild(b2);
    var a = document.createElement("a"); a.className = "btn"; a.href = "assessment.html?path=1"; a.textContent = "الانتقال إلى التقييم";
    a.style.cssText = "position:fixed;bottom:1rem;left:50%;transform:translateX(-50%);z-index:12"; document.body.appendChild(a);
  }

  function countdown(cb) {
    var steps = ["٣", "٢", "١", "انطلق!"], i = 0;
    say("ثلاثة، اثنان، واحد، انطلق!");
    var c = surface(1.6, 1.6, 200, textBox("٣", { px: 220, line: "#FBBF24" }), { position: "0 1.8 -2.8" }); stage.appendChild(c);
    (function tick() {
      if (i >= steps.length) { stage.removeChild(c); cb(); return; }
      redraw(c, textBox(steps[i], { px: 220, line: "#FBBF24" })); sfx.pick(); i++; setTimeout(tick, 800);
    })();
  }

  function start() {
    if (S.started) return; S.started = true; $("intro").style.display = "none";
    say("أنا رائد! أكمل المراحل واجمع النجوم. هيا نبدأ!");
    setTimeout(function () { countdown(function () { S.t0 = Date.now(); startLevel(0); }); }, 2200);
    setInterval(function () { if (S.t0 && !S.busy) { S.time = Math.round((Date.now() - S.t0) / 1000); redraw(hud); } }, 1000);
  }

  function build() {
    var host = $("host");
    host.innerHTML =
      '<a-scene embedded vr-mode-ui="enabled: true" renderer="colorManagement: true; antialias: true" loading-screen="enabled: false" style="position:fixed;inset:0;width:100%;height:100%">' +
      '<a-assets timeout="20000"><img id="sky" src="img/vr_cargo.jpg"><img id="raed" src="img/raed_vr.jpg"></a-assets>' +
      '<a-sky src="#sky" rotation="0 -90 0"></a-sky>' +
      '<a-entity light="type: ambient; intensity: 0.9"></a-entity><a-entity light="type: directional; intensity: 0.7" position="1 3 2"></a-entity>' +
      '<a-entity id="rig" position="0 0 0"><a-entity id="cam" camera look-controls="reverseMouseDrag: false" position="0 1.6 0">' +
      '<a-entity cursor="rayOrigin: mouse; fuse: false" raycaster="objects: .hit; far: 20"></a-entity>' +
      '<a-entity id="gaze" visible="false" cursor="fuse: true; fuseTimeout: 1400" raycaster="objects: .hit; far: 20" position="0 0 -1" geometry="primitive: ring; radiusInner: 0.012; radiusOuter: 0.02" material="color: #22D3EE; shader: flat"></a-entity>' +
      '</a-entity>' +
      '<a-entity laser-controls="hand: left" raycaster="objects: .hit; far: 20"></a-entity><a-entity laser-controls="hand: right" raycaster="objects: .hit; far: 20"></a-entity></a-entity>' +
      '<a-circle id="av" radius="0.34" material="shader: flat; src: #raed" position="-1.65 2.4 -3.0"></a-circle>' +
      '<a-entity id="stage"></a-entity></a-scene>';
    scene = host.querySelector("a-scene"); stage = $("stage");
    var cam = $("cam");
    hud = surface(1.5, 0.3, 300, drawHud(), { position: "0 -0.95 -1.4" }); cam.appendChild(hud);
    prompt = surface(3.2, 0.7, 256, textBox("…"), { position: "0 3.08 -3.2" }); scene.appendChild(prompt);
    bubble = surface(2.7, 0.62, 256, textBox("…"), { position: "0.2 2.4 -3.0" }); scene.appendChild(bubble);
    scene.addEventListener("enter-vr", function () {
      if (AFRAME.utils.device.isMobile() && !AFRAME.utils.device.checkHeadsetConnected()) $("gaze").setAttribute("visible", "true");
      start();
    });
    var ready = function () {
      document.fonts && document.fonts.ready.then(function () {
        redraw(hud); setPrompt("حجرة حمولة المركبة"); setBubble("أنا رائد! هيا نبدأ.");
        go.disabled = false; go.textContent = "ابدأ الرحلة";
      });
    };
    if (scene.hasLoaded) ready(); else scene.addEventListener("loaded", ready);
    function fit() {   /* portrait phones: widen the view so the whole row of cards stays on screen */
      var asp = window.innerWidth / window.innerHeight, v = asp >= 1 ? 80 : Math.min(108, 2 * Math.atan(Math.tan(40 * Math.PI / 180) / asp) * 180 / Math.PI);
      cam.setAttribute("camera", "fov", v);
    }
    fit(); window.addEventListener("resize", fit);
    go.addEventListener("click", start);
  }

  loadScript(AF[0]).catch(function () { return loadScript(AF[1]); }).then(build).catch(function () {
    err.hidden = false; err.textContent = "تعذّر تحميل المشهد. تحقق من الاتصال بالإنترنت ثم أعد فتح الصفحة.";
    go.textContent = "غير متاح";
  });
})();
