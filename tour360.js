/* tour360.html?path=N : stand in the middle and turn around. The stations of paths[].activity.stations stand in a
   circle around the viewer; the camera never moves, the viewer only looks around (drag, or turn the phone).
   A-Frame cannot draw Arabic text, so station badges are drawn on a canvas, and every question is an HTML dialog.
   No WebGL (or the libraries do not load): the same stations as HTML cards. ?flat=1 forces that view. */
(function () {
  "use strict";
  var U = window.UI, S = U.data, $ = U.$, ID = S.identity || {}, C = U.C, col = U.color;
  var AFRAME_URLS = [
    "https://cdn.jsdelivr.net/npm/aframe@1.6.0/dist/aframe-v1.6.0.min.js",
    "https://aframe.io/releases/1.6.0/aframe.min.js"
  ];
  var RADIUS = 5, EYE = 1.6;
  var HEAD = '"' + ((ID.fonts && ID.fonts.heading) || "IBM Plex Sans Arabic") + '", "Segoe UI", Tahoma, sans-serif';
  var LET = ["أ", "ب", "ج", "د"];

  var n = parseInt(U.param("path"), 10);
  var paths = S.paths || [];
  var P = paths.filter(function (p) { return p.n === n && p.activity && p.activity.stations; })[0]
       || (isNaN(n) ? paths.filter(function (p) { return p.activity && p.activity.stations; })[0] : null);
  U.muteButton($("mute"));
  if (!P) { $("intro").hidden = true; $("missing").hidden = false; document.body.classList.add("is-flat"); return; }
  var A = P.activity, ST = A.stations, total = ST.length;
  var state = { done: ST.map(function () { return false; }), firstTry: 0, tried: ST.map(function () { return false; }), mode: null, open: -1 };
  window.TOUR = state; // for testing in the browser console
  document.title = A.title + " · " + (ID.book_title || "");

  /* angle of station k: the first straight ahead, the next ones to the left (the reading direction of Arabic) */
  function angle(k) { return -k * (2 * Math.PI / total); }

  /* ---------- intro ---------- */
  var EMO = ID.emoji || "⭐";
  $("i-emoji").textContent = EMO; $("f-emoji").textContent = EMO;
  $("i-kicker").textContent = U.pathLabel(P) + " · " + P.name;
  $("i-title").textContent = A.title; $("f-title").textContent = A.title;
  $("f-kicker").textContent = U.pathLabel(P) + " · " + P.name;
  $("i-lead").textContent = "سترحل بين ستة كواكب بقفزة ضوئية، وفي كل كوكب محطة تنتظرك.";
  ["التفت حولك: اسحب الشاشة أو حرّك الجوال.", "اضغط على المحطة المضيئة لتفتح سؤالها.", "اضغط على البوابة الزرقاء للقفز إلى الكوكب التالي.", "أجب عن المحطات كلها ثم اذهب إلى مركز القيادة."]
    .forEach(function (t) { $("i-how").appendChild(U.el("li", "", t)); });

  function webglOK() {
    try { var c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); }
    catch (e) { return false; }
  }
  var want3d = U.param("flat") !== "1" && webglOK();
  var ready = null;
  if (want3d) { ready = loadLibs(); ready.catch(function () { /* handled when the tour starts */ }); }
  else flat("هذا الجهاز لا يعرض المشهد ثلاثي الأبعاد، فهذه المحطات نفسها في بطاقات.");

  $("go").addEventListener("click", function () {
    $("intro").hidden = true;
    // iPhone asks for motion permission only after a tap
    try {
      if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === "function") DeviceOrientationEvent.requestPermission().catch(function () {});
    } catch (e) { /* no motion: drag still works */ }
    if (state.mode === "flat") { var first = document.querySelector(".st-card"); if (first) first.focus(); return; }
    $("loading").hidden = false;
    ready.then(build, function () { $("loading").hidden = true; flat("تعذّر تحميل المشهد ثلاثي الأبعاد، فهذه المحطات نفسها في بطاقات."); });
  });

  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement("script"); s.src = src; s.crossOrigin = "anonymous";
      s.onload = res; s.onerror = function () { s.remove(); rej(new Error(src)); };
      document.head.appendChild(s);
    });
  }
  function loadLibs() {
    var p = loadScript(AFRAME_URLS[0]).catch(function () { return loadScript(AFRAME_URLS[1]); });
    return p.then(function () { return preload(0); })
      .then(function () { return document.fonts && document.fonts.load ? Promise.race([document.fonts.load("700 46px " + HEAD), new Promise(function (r) { setTimeout(r, 2500); })]) : null; });
  }

  /* ---------- the badge of a station, drawn on a canvas ---------- */
  function badge(k) {
    var cv = document.createElement("canvas"); cv.width = cv.height = 512;
    var g = cv.getContext("2d"), done = state.done[k], ring = done ? C.ok : C.accent2;
    g.clearRect(0, 0, 512, 512);
    var halo = g.createRadialGradient(256, 256, 170, 256, 256, 256);
    halo.addColorStop(0, col.rgba(ring, 0.45)); halo.addColorStop(1, col.rgba(ring, 0));
    g.fillStyle = halo; g.beginPath(); g.arc(256, 256, 256, 0, 7); g.fill();
    g.fillStyle = C.surface; g.beginPath(); g.arc(256, 256, 200, 0, 7); g.fill();
    g.lineWidth = 18; g.strokeStyle = ring; g.beginPath(); g.arc(256, 256, 200, 0, 7); g.stroke();
    g.textAlign = "center"; g.textBaseline = "middle";
    g.font = '150px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    g.fillText(ST[k].emoji || EMO, 256, 222);
    g.direction = "rtl"; g.fillStyle = col.ensure(C.ink, C.surface, 7);
    var fs = 46, title = ST[k].title || "";
    do { g.font = "700 " + fs + "px " + HEAD; fs -= 2; } while (g.measureText(title).width > 330 && fs > 24);
    g.fillText(title, 256, 345);
    // number (or a tick when done) at the top
    g.direction = "ltr";
    var dotc = done ? C.ok : C.accent2;
    g.fillStyle = dotc; g.beginPath(); g.arc(256, 62, 46, 0, 7); g.fill();
    g.lineWidth = 8; g.strokeStyle = C.surface; g.stroke();
    var onRing = col.contrast(C.surface, dotc) >= col.contrast(C.ink, dotc) ? C.surface : C.ink;
    if (done) {
      g.strokeStyle = onRing; g.lineWidth = 12; g.lineCap = "round"; g.lineJoin = "round";
      g.beginPath(); g.moveTo(232, 64); g.lineTo(250, 82); g.lineTo(282, 46); g.stroke();
    } else {
      g.fillStyle = onRing; g.font = "700 50px " + HEAD; g.fillText(U.ar(k + 1), 256, 66);
    }
    return cv;
  }

  /* ---------- the 3D scene: six planets (panoramas), hotspots, a light jump between them ---------- */
  var PLANETS = [
    { name: "كوكب البلّور", emoji: "🔮", file: "pano1_crystal.jpg", hello: "وصلنا إلى كوكب البلّور! كل شيء هنا يلمع.", hz: 110 },
    { name: "كوكب المحيط", emoji: "🌊", file: "pano2_ocean.jpg", hello: "هذا كوكب المحيط. اسمع الموج الهادئ.", hz: 98 },
    { name: "كوكب الحمم", emoji: "🌋", file: "pano3_lava.jpg", hello: "كوكب الحمم دافئ جداً، ابقَ بعيداً عن النار.", hz: 82 },
    { name: "كوكب الجليد", emoji: "🧊", file: "pano4_ice.jpg", hello: "برد! هذا كوكب الجليد.", hz: 123 },
    { name: "كوكب الغابة", emoji: "🌴", file: "pano5_jungle.jpg", hello: "كوكب الغابة مليء بالأشجار العجيبة.", hz: 87 },
    { name: "كوكب الصحراء", emoji: "🏜️", file: "pano6_desert.jpg", hello: "آخر كوكب: الصحراء. اذهب إلى مركز القيادة.", hz: 104 }
  ];
  var NP = PLANETS.length;
  var STY = [0, -0.9, 0.8, -0.5, 0.6, 0.2];        // yaw (radians) of the station / command centre on each planet
  var scene = null, cam = null, sky = null, world = null, marks = [], targets = [], dragMoved = 0, jumping = false;
  var cache = {};
  function stationOf(p) { return p < total ? p : -1; }
  function planetUrl(p) { return "img/" + PLANETS[p].file; }
  function preload(p) {
    var u = planetUrl(p);
    if (!cache[u]) cache[u] = new Promise(function (res) { var im = new Image(); im.onload = function () { res(u); }; im.onerror = function () { res(u); }; im.src = u; });
    return cache[u];
  }
  function injectStyle() {
    var st = document.createElement("style");
    st.textContent =
      "body.tour{background:#050316}" +
      ".warp{position:fixed;inset:0;z-index:25;pointer-events:none;opacity:0;" +
        "background:radial-gradient(circle at 50% 50%,#fff 0,#c4b5fd 8%,rgba(124,58,237,.55) 30%,rgba(5,3,22,.9) 70%);}" +
      ".warp::before{content:'';position:absolute;inset:-50%;" +
        "background:repeating-conic-gradient(from 0deg,rgba(255,255,255,.85) 0 .6deg,transparent .6deg 6deg);" +
        "-webkit-mask:radial-gradient(circle,transparent 8%,#000 60%);mask:radial-gradient(circle,transparent 8%,#000 60%);}" +
      ".warp.on{animation:warp-in .55s ease-in forwards}.warp.off{animation:warp-out .7s ease-out forwards}" +
      ".warp.on::before{animation:warp-spin .55s linear forwards}" +
      "@keyframes warp-in{from{opacity:0}to{opacity:1}}@keyframes warp-out{from{opacity:1}to{opacity:0}}" +
      "@keyframes warp-spin{from{transform:scale(.4) rotate(0)}to{transform:scale(1.6) rotate(40deg)}}" +
      ".pname{position:fixed;z-index:9;top:calc(70px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);margin:0;padding:8px 20px;" +
        "border-radius:999px;background:rgba(5,3,22,.72);color:#fff;font-family:var(--head);font-weight:700;font-size:20px;white-space:nowrap;" +
        "border:2px solid #EC4899;box-shadow:0 0 18px rgba(236,72,153,.55)}" +
      ".pname.pop{animation:pname .9s var(--ease) both}@keyframes pname{from{opacity:0;transform:translate(-50%,-14px) scale(.9)}to{opacity:1;transform:translate(-50%,0) scale(1)}}" +
      ".toast{position:fixed;z-index:20;left:50%;bottom:calc(86px + env(safe-area-inset-bottom));transform:translateX(-50%);max-width:min(92vw,460px);margin:0;" +
        "padding:12px 18px;border-radius:16px;background:#fff;color:#1B2430;font-family:var(--head);font-weight:700;font-size:17px;line-height:1.5;text-align:center;" +
        "box-shadow:0 8px 28px rgba(0,0,0,.4);border-bottom:4px solid #7C3AED;animation:pname .35s var(--ease) both}" +
      "@media (prefers-reduced-motion:reduce){.warp.on,.warp.off,.warp.on::before{animation-duration:.01s}}" +
      ".tour-top{background:rgba(255,255,255,.94)}";
    document.head.appendChild(st);
    var w = document.createElement("div"); w.className = "warp"; w.id = "warp"; w.setAttribute("aria-hidden", "true"); document.body.appendChild(w);
    var pn = document.createElement("p"); pn.className = "pname"; pn.id = "pname"; pn.hidden = true; pn.setAttribute("aria-live", "polite"); document.body.appendChild(pn);
  }
  var toastT = 0;
  function toast(t) {
    var old = document.querySelector(".toast"); if (old) old.remove();
    var d = U.el("p", "toast", t); d.setAttribute("role", "status"); document.body.appendChild(d);
    clearTimeout(toastT); toastT = setTimeout(function () { d.remove(); }, 3600);
  }

  /* sounds made in the browser: a low space hum that follows the planet, and a whoosh for the jump */
  var ac = null, hum = null;
  function audio() {
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume(); return ac; } catch (e) { return null; }
  }
  function startHum() {
    var a = audio(); if (!a || hum) return;
    var g = a.createGain(); g.gain.value = 0; g.connect(a.destination);
    var o1 = a.createOscillator(), o2 = a.createOscillator(), lfo = a.createOscillator(), lg = a.createGain();
    o1.type = "sine"; o2.type = "triangle"; o1.frequency.value = PLANETS[0].hz; o2.frequency.value = PLANETS[0].hz * 1.5;
    lfo.frequency.value = 0.18; lg.gain.value = 0.012; lfo.connect(lg); lg.connect(g.gain);
    o1.connect(g); o2.connect(g); o1.start(); o2.start(); lfo.start();
    hum = { g: g, o1: o1, o2: o2 };
    (function tick() { if (hum) { var tgt = U.isMuted() ? 0 : 0.035; hum.g.gain.value += (tgt - hum.g.gain.value) * 0.08; } requestAnimationFrame(tick); })();
  }
  function humTo(p) { if (hum && ac) { hum.o1.frequency.setTargetAtTime(PLANETS[p].hz, ac.currentTime, 0.6); hum.o2.frequency.setTargetAtTime(PLANETS[p].hz * 1.5, ac.currentTime, 0.6); } }
  function whoosh() {
    if (U.isMuted()) return; var a = audio(); if (!a) return;
    var t = a.currentTime, len = Math.floor(a.sampleRate * 1.2), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var s = a.createBufferSource(); s.buffer = buf;
    var f = a.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 3;
    f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(5000, t + 0.55); f.frequency.exponentialRampToValueAtTime(400, t + 1.2);
    var g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
    s.connect(f); f.connect(g); g.connect(a.destination); s.start(t);
  }

  function pill(text, color) {
    var cv = document.createElement("canvas"); cv.width = 640; cv.height = 160;
    var g = cv.getContext("2d");
    g.fillStyle = "rgba(5,3,22,.82)"; g.beginPath(); g.roundRect ? g.roundRect(8, 8, 624, 144, 72) : g.rect(8, 8, 624, 144); g.fill();
    g.lineWidth = 8; g.strokeStyle = color; g.stroke();
    g.textAlign = "center"; g.textBaseline = "middle"; g.direction = "rtl"; g.fillStyle = "#fff";
    var fs = 62; do { g.font = "700 " + fs + "px " + HEAD; fs -= 2; } while (g.measureText(text).width > 560 && fs > 26);
    g.fillText(text, 320, 84);
    return cv;
  }
  function plate(emoji, title, ring) {
    var cv = document.createElement("canvas"); cv.width = cv.height = 512; var g = cv.getContext("2d");
    var halo = g.createRadialGradient(256, 256, 170, 256, 256, 256);
    halo.addColorStop(0, col.rgba(ring, 0.5)); halo.addColorStop(1, col.rgba(ring, 0));
    g.fillStyle = halo; g.beginPath(); g.arc(256, 256, 256, 0, 7); g.fill();
    g.fillStyle = C.surface; g.beginPath(); g.arc(256, 256, 200, 0, 7); g.fill();
    g.lineWidth = 18; g.strokeStyle = ring; g.beginPath(); g.arc(256, 256, 200, 0, 7); g.stroke();
    g.textAlign = "center"; g.textBaseline = "middle";
    g.font = '150px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.fillText(emoji, 256, 222);
    g.direction = "rtl"; g.fillStyle = col.ensure(C.ink, C.surface, 7);
    var fs = 46; do { g.font = "700 " + fs + "px " + HEAD; fs -= 2; } while (g.measureText(title).width > 330 && fs > 24);
    g.fillText(title, 256, 345);
    return cv;
  }
  function texPlane(cv, w, h) {
    var T = AFRAME.THREE, tex = new T.CanvasTexture(cv);
    if ("colorSpace" in tex) tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    return { mesh: new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: T.DoubleSide })), tex: tex };
  }
  function place(yaw, y) {
    var r = document.createElement("a-entity");
    r.setAttribute("position", (RADIUS * Math.sin(yaw)).toFixed(3) + " " + (EYE + (y || 0)) + " " + (-RADIUS * Math.cos(yaw)).toFixed(3));
    r.setAttribute("rotation", "0 " + (-yaw * 180 / Math.PI).toFixed(2) + " 0");
    return r;
  }
  function bob(el, k) { if (!U.reduced()) el.setAttribute("animation__float", "property: position; from: 0 -0.06 0; to: 0 0.06 0; dir: alternate; loop: true; dur: " + (1600 + k * 170) + "; easing: easeInOutSine"); }
  function hit(el, fn) {
    el.classList.add("hit");
    el.addEventListener("click", function () { if (dragMoved < 12) fn(); });
    el.addEventListener("mouseenter", function () { el.object3D.scale.set(1.12, 1.12, 1.12); scene.canvas && (scene.canvas.style.cursor = "pointer"); });
    el.addEventListener("mouseleave", function () { el.object3D.scale.set(1, 1, 1); scene.canvas && (scene.canvas.style.cursor = ""); });
  }
  function glow(parent, colr, k) {
    var beam = document.createElement("a-cylinder");
    beam.setAttribute("radius", "0.025"); beam.setAttribute("height", EYE - 0.7); beam.setAttribute("position", "0 " + (-(EYE - 0.7) / 2 - 0.7) + " 0");
    beam.setAttribute("material", "shader: flat; transparent: true; opacity: 0.55; color: " + colr); parent.appendChild(beam);
    var pad = document.createElement("a-ring");
    pad.setAttribute("radius-inner", "0.35"); pad.setAttribute("radius-outer", "0.5"); pad.setAttribute("rotation", "-90 0 0");
    pad.setAttribute("position", "0 " + (-EYE + 0.03) + " 0");
    pad.setAttribute("material", "shader: flat; transparent: true; opacity: 0.8; color: " + colr);
    if (!U.reduced()) pad.setAttribute("animation__pulse", "property: scale; from: 0.8 0.8 0.8; to: 1.25 1.25 1.25; dir: alternate; loop: true; dur: 1100; easing: easeInOutSine");
    parent.appendChild(pad); return { beam: beam, pad: pad };
  }

  /* fill the world with the hotspots of planet p */
  function populate(p) {
    while (world.firstChild) world.removeChild(world.firstChild);
    marks = []; targets = [];
    var yS = STY[p], k = stationOf(p), calm = U.reduced();
    // 1) the station (a question) or, on the last planet, the command centre
    var root = place(yS), face = document.createElement("a-entity");
    if (k >= 0) {
      face.setAttribute("station-badge", "k: " + k); bob(face, k);
      hit(face, function () { openStation(k); });
      var gl = glow(root, state.done[k] ? C.ok : C.accent2);
      marks.push({ k: k, face: face, beam: gl.beam, pad: gl.pad });
      targets.push({ yaw: yS, kind: "st", k: k });
    } else {
      var cp = texPlane(plate("🏆", "مركز القيادة", C.accent), 1.35, 1.35);
      face.setObject3D("mesh", cp.mesh); bob(face, 2);
      hit(face, function () {
        if (state.done.every(Boolean)) { finish(); return; }
        var left = state.done.filter(function (d) { return !d; }).length;
        toast("بقيت " + U.ar(left) + " من المحطات. تنقّل بين الكواكب وأجب عنها.");
      });
      glow(root, C.accent);
      targets.push({ yaw: yS, kind: "hq" });
    }
    root.appendChild(face); world.appendChild(root);
    // 2) the light-jump portal to the next planet
    var yP = yS + 2.5, nx = (p + 1) % NP, pr = place(yP, -0.1), ring = document.createElement("a-torus");
    ring.setAttribute("radius", "0.55"); ring.setAttribute("radius-tubular", "0.07"); ring.setAttribute("segments-tubular", "40");
    ring.setAttribute("material", "shader: flat; color: #67E8F9; transparent: true; opacity: .95");
    if (!calm) ring.setAttribute("animation__spin", "property: rotation; to: 0 0 360; loop: true; dur: 5000; easing: linear");
    var disc = document.createElement("a-circle"); disc.setAttribute("radius", "0.5");
    disc.setAttribute("material", "shader: flat; color: #7C3AED; transparent: true; opacity: .6; side: double");
    if (!calm) disc.setAttribute("animation__p", "property: scale; from: .7 .7 .7; to: 1 1 1; dir: alternate; loop: true; dur: 900; easing: easeInOutSine");
    var lab = document.createElement("a-entity"), lp = texPlane(pill("⚡ قفزة إلى " + PLANETS[nx].name, "#67E8F9"), 1.6, 0.4);
    lab.setObject3D("mesh", lp.mesh); lab.setAttribute("position", "0 -0.85 0");
    var pw = document.createElement("a-entity"); pw.appendChild(ring); pw.appendChild(disc);
    pw.setAttribute("position", "0 0.1 0"); bob(pw, 4);
    hit(pw, function () { jump(nx); }); hit(lab, function () { jump(nx); });
    pr.appendChild(pw); pr.appendChild(lab); world.appendChild(pr);
    targets.push({ yaw: yP, kind: "portal" });
    // 3) live orbs: glowing, floating, they react when touched
    [-1.55, 1.7].forEach(function (off, i) {
      var orb = place(yS + off, 0.5 + i * 0.5), sp = document.createElement("a-sphere");
      sp.setAttribute("radius", "0.22"); sp.setAttribute("material", "shader: flat; color: " + (i ? "#F9A8D4" : "#A5F3FC") + "; transparent: true; opacity: .9");
      var halo = document.createElement("a-sphere"); halo.setAttribute("radius", "0.4");
      halo.setAttribute("material", "shader: flat; color: #ffffff; transparent: true; opacity: .22");
      if (!calm) { sp.setAttribute("animation__f", "property: position; from: 0 -0.15 0; to: 0 0.2 0; dir: alternate; loop: true; dur: " + (1300 + i * 400) + "; easing: easeInOutSine");
        halo.setAttribute("animation__s", "property: scale; from: .8 .8 .8; to: 1.4 1.4 1.4; dir: alternate; loop: true; dur: " + (900 + i * 300) + "; easing: easeInOutSine"); }
      sp.appendChild(halo);
      hit(sp, function () {
        U.sfx.drop(); toast("رائد: " + PLANETS[p].hello);
        if (!calm) { sp.setAttribute("animation__pop", "property: scale; from: 1.9 1.9 1.9; to: 1 1 1; dur: 450; easing: easeOutBack"); }
      });
      orb.appendChild(sp); world.appendChild(orb);
    });
  }

  var cur = -1;
  function arrive(p) {
    cur = p; sky.setAttribute("src", planetUrl(p)); populate(p); humTo(p);
    var pn = $("pname"); pn.hidden = false; pn.textContent = PLANETS[p].emoji + " " + PLANETS[p].name + " · " + U.ar(p + 1) + " من " + U.ar(NP);
    pn.classList.remove("pop"); void pn.offsetWidth; pn.classList.add("pop");
    dock(); preload((p + 1) % NP);
  }
  function jump(p) {
    if (jumping || p === cur || state.open >= 0) return;
    jumping = true; whoosh();
    var w = $("warp"); w.className = "warp on";
    var wait = new Promise(function (r) { setTimeout(r, U.reduced() ? 120 : 560); });
    Promise.all([wait, preload(p)]).then(function () {
      arrive(p); w.className = "warp off";
      setTimeout(function () { jumping = false; w.className = "warp"; }, U.reduced() ? 120 : 700);
    });
  }

  function build() {
    registerBadge(); injectStyle();
    var host = $("scene-host");
    scene = document.createElement("a-scene");
    scene.setAttribute("renderer", "antialias: true; colorManagement: true");
    scene.setAttribute("vr-mode-ui", "enabled: false");
    scene.setAttribute("loading-screen", "enabled: false");
    scene.setAttribute("device-orientation-permission-ui", "enabled: false");
    scene.setAttribute("cursor", "rayOrigin: mouse; fuse: false");
    scene.setAttribute("raycaster", "objects: .hit; far: 60");
    scene.setAttribute("background", "color: #050316");
    sky = document.createElement("a-sky"); sky.setAttribute("radius", "60"); sky.setAttribute("material", "shader: flat; color: #ffffff");
    sky.setAttribute("src", planetUrl(0)); scene.appendChild(sky);
    world = document.createElement("a-entity"); scene.appendChild(world);
    cam = document.createElement("a-entity");
    cam.setAttribute("camera", "fov: 75");
    cam.setAttribute("look-controls", "reverseMouseDrag: false; touchEnabled: true; magicWindowTrackingEnabled: true; pointerLockEnabled: false");
    cam.setAttribute("position", "0 " + EYE + " 0");
    scene.appendChild(cam);
    host.appendChild(scene);
    scene.addEventListener("loaded", function () {
      $("loading").hidden = true;
      state.mode = "3d";
      $("radar").hidden = false; $("dock").hidden = false; $("hint").hidden = false;
      setTimeout(function () { $("hint").hidden = true; }, 7000);
      var cv = scene.canvas, sx = 0, sy = 0;
      cv.addEventListener("pointerdown", function (e) { sx = e.clientX; sy = e.clientY; dragMoved = 0; });
      cv.addEventListener("pointermove", function (e) { if (e.buttons || e.pointerType === "touch") dragMoved = Math.max(dragMoved, Math.hypot(e.clientX - sx, e.clientY - sy)); });
      arrive(0); radarLoop(); startHum();
    });
  }
  function registerBadge() {
    if (AFRAME.components["station-badge"]) return;
    AFRAME.registerComponent("station-badge", {
      schema: { k: { type: "int" } },
      init: function () {
        var T = AFRAME.THREE;
        this.tex = new T.CanvasTexture(badge(this.data.k));
        if ("colorSpace" in this.tex) this.tex.colorSpace = T.SRGBColorSpace;
        this.tex.anisotropy = 4;
        var m = new T.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, side: T.DoubleSide });
        this.el.setObject3D("mesh", new T.Mesh(new T.PlaneGeometry(1.35, 1.35), m));
      },
      redraw: function () { this.tex.image = badge(this.data.k); this.tex.needsUpdate = true; }
    });
  }

  /* radar: where the station and the portal are, relative to where you look */
  function yaw() { return cam ? cam.object3D.rotation.y : 0; }
  function radarLoop() {
    var g = $("r-dots");
    (function frame() {
      var y = yaw(), html = "";
      targets.forEach(function (t) {
        var b = t.yaw + y, x = 50 + 34 * Math.sin(b), yy = 50 - 34 * Math.cos(b);
        var c = t.kind === "portal" ? "#22D3EE" : (t.kind === "st" && state.done[t.k]) ? C.ok : C.accent2;
        html += '<circle class="dot" cx="' + x.toFixed(1) + '" cy="' + yy.toFixed(1) + '" r="7" fill="' + c + '"/>';
      });
      g.innerHTML = html;
      requestAnimationFrame(frame);
    })();
  }
  /* the dock: one chip per planet */
  function dock() {
    var d = $("dock"); d.innerHTML = "";
    PLANETS.forEach(function (pl, p) {
      var k = stationOf(p), dn = k >= 0 && state.done[k];
      var b = U.el("button", "chip" + (dn ? " done" : "") + (p === cur ? " here" : ""));
      b.type = "button"; b.setAttribute("aria-label", pl.name + (k >= 0 ? "، المحطة " + (k + 1) + (dn ? "، تمّت" : "") : "، مركز القيادة") + (p === cur ? "، أنت هنا" : ""));
      b.innerHTML = '<span class="emoji" aria-hidden="true"></span><span class="n" aria-hidden="true"></span>';
      b.firstChild.textContent = pl.emoji;
      if (dn) b.lastChild.innerHTML = U.ICON.check; else b.lastChild.textContent = U.ar(p + 1);
      if (p === cur) b.style.boxShadow = "0 0 0 4px #EC4899";
      b.addEventListener("click", function () { jump(p); });
      d.appendChild(b);
    });
  }

  /* ---------- flat fallback ---------- */
  function flat(note) {
    state.mode = "flat";
    document.body.classList.add("is-flat");
    $("flat").hidden = false; $("f-note").textContent = note;
    cards();
    update();
  }
  function cards() {
    var box = $("f-cards"); box.innerHTML = "";
    ST.forEach(function (s, k) {
      var b = U.el("button", "st-card" + (state.done[k] ? " done" : "")); b.type = "button";
      b.innerHTML = '<span class="emoji" aria-hidden="true"></span><span></span><small></small>';
      b.children[0].textContent = s.emoji || EMO;
      b.children[1].textContent = s.title;
      b.children[2].textContent = state.done[k] ? "✓ تمّت" : "المحطة " + U.ar(k + 1);
      b.addEventListener("click", function () { openStation(k); });
      box.appendChild(b);
    });
  }

  /* ---------- station dialog (HTML, so Arabic renders) ---------- */
  function update() {
    var c = state.done.filter(Boolean).length;
    $("count").textContent = U.ar(c) + " من " + U.ar(total);
    if (state.mode === "3d") {
      dock();
      marks.forEach(function (m) {
        var k = m.k, bc = m.face.components["station-badge"]; if (bc && bc.tex) bc.redraw();
        var colr = state.done[k] ? C.ok : C.accent2;
        m.beam.setAttribute("material", "color", colr); m.pad.setAttribute("material", "color", colr);
      });
    } else if (state.mode === "flat") cards();
  }
  var lastFocus = null;
  function openStation(k) {
    if (state.open >= 0) return;
    state.open = k; lastFocus = document.activeElement;
    var s = ST[k], ov = U.el("div", "overlay"), dlg = U.el("div", "dialog");
    dlg.setAttribute("role", "dialog"); dlg.setAttribute("aria-modal", "true"); dlg.setAttribute("aria-labelledby", "st-q");
    var em = U.el("span", "emoji big", s.emoji || EMO); em.setAttribute("aria-hidden", "true");
    dlg.appendChild(em);
    dlg.appendChild(U.el("p", "st-num", "المحطة " + U.ar(k + 1) + " · " + s.title));
    var q = U.el("h2", "", s.question); q.id = "st-q"; dlg.appendChild(q);
    var opts = U.el("div", "options"); opts.setAttribute("role", "group"); opts.setAttribute("aria-labelledby", "st-q");
    var fb = U.el("p", "fb"); fb.hidden = true; fb.setAttribute("aria-live", "polite");
    var closeBtn = U.el("button", "btn block ghost", "أغلق"); closeBtn.type = "button";
    var order = s.options.map(function (_, i) { return i; });
    if (s.shuffle) order = U.shuffle(order);
    order.forEach(function (i, pos) {
      var b = U.el("button", "opt"); b.type = "button"; b.dataset.k = i;
      b.innerHTML = '<span class="letter" aria-hidden="true">' + LET[pos] + '</span><span class="txt"></span><span class="mark" aria-hidden="true"></span>';
      b.querySelector(".txt").textContent = s.options[i];
      b.setAttribute("aria-label", LET[pos] + "، " + s.options[i]);
      b.addEventListener("click", function () { answer(i, b); });
      opts.appendChild(b);
    });
    dlg.appendChild(opts); dlg.appendChild(fb); dlg.appendChild(closeBtn);
    ov.appendChild(dlg); document.body.appendChild(ov);
    if (state.done[k]) { // already answered: show it solved
      Array.prototype.forEach.call(opts.children, function (b) { b.disabled = true; if (+b.dataset.k === s.answer) { b.classList.add("right"); b.querySelector(".mark").innerHTML = U.ICON.check; } else b.classList.add("dim"); });
      fb.hidden = false; fb.className = "fb good"; fb.textContent = s.feedback[s.answer] || "";
      closeBtn.textContent = "متابعة"; closeBtn.className = "btn block";
    }
    dlg.tabIndex = -1; dlg.style.outline = "none"; dlg.focus(); // focus the dialog, not an option (no option looks pre-chosen)
    if (s.audio && s.audio.stem) U.say(s.audio.stem);
    function answer(i, b) {
      var ok = i === s.answer;
      fb.hidden = false; fb.className = "fb " + (ok ? "good" : "bad");
      fb.textContent = s.feedback[i] || (ok ? "صحيح." : "حاول مرة أخرى.");
      if (s.audio && s.audio.fb && s.audio.fb[i]) U.say(s.audio.fb[i]);
      if (ok) {
        if (!state.tried[k]) state.firstTry += 1;
        state.done[k] = true; U.sfx.right();
        Array.prototype.forEach.call(opts.children, function (x) { x.disabled = true; if (x !== b) x.classList.add("dim"); });
        b.classList.add("right"); b.querySelector(".mark").innerHTML = U.ICON.check;
        closeBtn.textContent = state.done.every(Boolean) ? "أكمل الجولة ←" : "متابعة ←"; closeBtn.className = "btn block";
        closeBtn.focus();
        update();
      } else {
        state.tried[k] = true; U.sfx.wrong();
        b.disabled = true; b.classList.add("wrong"); b.querySelector(".mark").innerHTML = U.ICON.cross;
        fb.textContent += " جرّب الإجابة الأخرى.";
      }
    }
    function close() {
      ov.remove(); document.removeEventListener("keydown", esc); state.open = -1;
      if (lastFocus && lastFocus.focus) lastFocus.focus();
      if (state.done.every(Boolean) && !state.finished) finish();
    }
    function esc(e) { if (e.key === "Escape") close(); }
    closeBtn.addEventListener("click", close);
    ov.addEventListener("click", function (e) { if (e.target === ov) close(); });
    document.addEventListener("keydown", esc);
  }

  function finish() {
    state.finished = true;
    var ov = U.el("div", "overlay"), dlg = U.el("div", "dialog");
    dlg.setAttribute("role", "dialog"); dlg.setAttribute("aria-modal", "true"); dlg.setAttribute("aria-labelledby", "end-t");
    var em = U.el("span", "emoji big", "🏆"); em.setAttribute("aria-hidden", "true");
    var h = U.el("h2", "", "أكملت الجولة!"); h.id = "end-t";
    var stars = U.el("div", "stars");
    var st = state.firstTry === total ? 3 : state.firstTry >= total / 2 ? 2 : 1;
    stars.setAttribute("aria-label", st + " نجوم من 3");
    for (var k = 0; k < 3; k++) stars.appendChild(U.el("span", k < st ? "on" : "", "⭐"));
    var back = U.el("button", "btn block", "ارجع إلى الكتاب"); back.type = "button";
    var stay = U.el("button", "btn block ghost", "تجوّل مرة أخرى"); stay.type = "button";
    dlg.appendChild(em); dlg.appendChild(stars); dlg.appendChild(h);
    dlg.appendChild(U.el("p", "", "زرت المحطات " + U.ar(total) + " كلها، وأجبت من المحاولة الأولى عن " + U.ar(state.firstTry) + "."));
    dlg.appendChild(back); dlg.appendChild(stay);
    ov.appendChild(dlg); document.body.appendChild(ov);
    U.sfx.win(); U.confetti(3200);
    back.focus();
    back.addEventListener("click", function () { U.backToBook(P.page); });
    stay.addEventListener("click", function () { ov.remove(); });
  }
})();
