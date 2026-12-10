/* solid3d.js — tiny dependency-free 3D renderer for the six solids (and flat shapes).
   Canvas 2D, flat shading, drag to rotate, optional auto-spin, face picking and vertex dots.
   Solid3D.mount(canvas, {shape, color, autoSpin, interactive, pickFaces, showVertices, onFace}) */
(function () {
  "use strict";
  var TAU = Math.PI * 2;
  var COLORS = { sphere: "#EC4899", cube: "#7C3AED", pyramid: "#F59E0B", cone: "#F97316", cylinder: "#14B8A6", prism: "#3B82F6",
                 square: "#7C3AED", circle: "#EC4899", triangle: "#F59E0B", rect: "#3B82F6" };
  var NAMES = { sphere: "كرة", cube: "مكعب", pyramid: "هرم", cone: "مخروط", cylinder: "أسطوانة", prism: "متوازي مستطيلات",
                square: "مربع", circle: "دائرة", triangle: "مثلث", rect: "مستطيل" };
  var FEM = { sphere: 1, cylinder: 1, square: 0, circle: 1 };
  var AL = { sphere: "الكرة", cube: "المكعب", pyramid: "الهرم", cone: "المخروط", cylinder: "الأسطوانة", prism: "متوازي المستطيلات" };
  var FACTS = {
    sphere:   { flat: 0, curved: true,  vertices: 0, rolls: "تتدحرج في كل اتجاه" },
    cube:     { flat: 6, curved: false, vertices: 8, rolls: "لا يتدحرج" },
    prism:    { flat: 6, curved: false, vertices: 8, rolls: "لا يتدحرج" },
    pyramid:  { flat: 5, curved: false, vertices: 5, rolls: "لا يتدحرج" },
    cone:     { flat: 1, curved: true,  vertices: 1, rolls: "يتدحرج في دائرة" },
    cylinder: { flat: 2, curved: true,  vertices: 0, rolls: "تتدحرج على جنبها" }
  };

  /* ---------- meshes: {v:[[x,y,z]], f:[{i:[...], sharp:bool, g:groupId}], dots:[vertex idx]} ---------- */
  function box(w, h, d) {
    var x = w / 2, y = h / 2, z = d / 2;
    var v = [[-x,-y,-z],[x,-y,-z],[x,y,-z],[-x,y,-z],[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]];
    var f = [[0,3,2,1],[4,5,6,7],[0,1,5,4],[2,3,7,6],[1,2,6,5],[0,4,7,3]].map(function (i, g) { return { i: i, sharp: true, g: g }; });
    return { v: v, f: f, dots: [0,1,2,3,4,5,6,7] };
  }
  function pyramid() {
    var s = 0.62, h = 1.15, b = -0.5;
    var v = [[-s,b,-s],[s,b,-s],[s,b,s],[-s,b,s],[0,b + h,0]];
    var f = [[0,1,2,3],[0,4,1],[1,4,2],[2,4,3],[3,4,0]].map(function (i, g) { return { i: i, sharp: true, g: g }; });
    return { v: v, f: f, dots: [0,1,2,3,4] };
  }
  function lathe(N, top, bot, rTop, rBot, capTop, capBot) {
    var v = [], f = [], k;
    for (k = 0; k < N; k++) { var a = k / N * TAU; v.push([rTop * Math.cos(a), top, rTop * Math.sin(a)]); }
    for (k = 0; k < N; k++) { var b = k / N * TAU; v.push([rBot * Math.cos(b), bot, rBot * Math.sin(b)]); }
    var apex = -1;
    if (rTop === 0) { v.splice(0, N); v.unshift([0, top, 0]); apex = 0; }
    var off = apex === 0 ? 1 : N;
    for (k = 0; k < N; k++) {
      var n = (k + 1) % N;
      if (apex === 0) f.push({ i: [0, off + n, off + k], sharp: false, g: 1 });
      else f.push({ i: [k, n, N + n, N + k], sharp: false, g: 1 });
    }
    if (capTop && apex !== 0) { var t = []; for (k = 0; k < N; k++) t.push(k); f.push({ i: t, sharp: true, g: 0, rim: true }); }
    if (capBot) { var u = []; for (k = N - 1; k >= 0; k--) u.push(off + k); f.push({ i: u, sharp: true, g: 2, rim: true }); }
    return { v: v, f: f, dots: apex === 0 ? [0] : [] };
  }
  function sphere(R, la, lo) {
    var v = [], f = [], i, j;
    for (i = 0; i <= la; i++) {
      var th = i / la * Math.PI;
      for (j = 0; j < lo; j++) { var ph = j / lo * TAU; v.push([R * Math.sin(th) * Math.cos(ph), R * Math.cos(th), R * Math.sin(th) * Math.sin(ph)]); }
    }
    for (i = 0; i < la; i++) for (j = 0; j < lo; j++) {
      var a = i * lo + j, b = i * lo + (j + 1) % lo, c = (i + 1) * lo + (j + 1) % lo, d = (i + 1) * lo + j;
      f.push({ i: [a, b, c, d], sharp: false, g: 0 });
    }
    return { v: v, f: f, dots: [] };
  }
  function triPrism(w, h, d) {
    var x = w / 2, z = d / 2, t = h / 2;
    var v = [[-x,-t,-z],[x,-t,-z],[0,t,-z],[-x,-t,z],[x,-t,z],[0,t,z]];
    var f = [[0,2,1],[3,4,5],[0,1,4,3],[1,2,5,4],[2,0,3,5]].map(function (i, g) { return { i: i, sharp: true, g: g }; });
    return { v: v, f: f, dots: [] };
  }
  var MESH = {
    cube: function () { return box(1.05, 1.05, 1.05); },
    prism: function () { return box(1.5, 0.85, 0.85); },
    pyramid: pyramid,
    cone: function () { return lathe(36, 0.62, -0.55, 0, 0.6, false, true); },
    cylinder: function () { return lathe(36, 0.6, -0.6, 0.5, 0.5, true, true); },
    sphere: function () { return sphere(0.68, 14, 24); },
    square: function () { return box(1.1, 1.1, 0.05); },
    rect: function () { return box(1.5, 0.9, 0.05); },
    circle: function () { return lathe(40, 0.025, -0.025, 0.62, 0.62, true, true); },
    triangle: function () { return triPrism(1.25, 1.1, 0.05); }
  };

  /* ---------- colour helpers ---------- */
  function hex(h) { h = h.replace("#", ""); if (h.length === 3) h = h.replace(/./g, "$&$&"); var n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function shade(rgb, k) { return "rgb(" + rgb.map(function (c) { return Math.max(0, Math.min(255, Math.round(c * k))); }).join(",") + ")"; }
  function mix(rgb, to, t) { return rgb.map(function (c, i) { return c + (to[i] - c) * t; }); }

  function reduced() { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } }

  /* ---------- the viewer ---------- */
  function mount(canvas, opt) {
    opt = opt || {};
    var ctx = canvas.getContext("2d");
    var st = { yaw: 0.6, pitch: -0.42, vy: 0, vp: 0, drag: false, lx: 0, ly: 0, moved: 0, hover: -1, picked: {}, alive: true, visible: true, rollX: 0, hop: 0, rz: 0 };
    var mesh, base, shape, light = norm([-0.45, 0.75, -0.6]);
    function setShape(s) { shape = s; mesh = (MESH[s] || MESH.cube)(); base = hex(opt.color || COLORS[s] || "#7C3AED"); st.picked = {}; draw(); }
    function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
    function size() {
      var r = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      var w = Math.max(40, Math.round(r.width * dpr)), h = Math.max(40, Math.round(r.height * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    }
    function rot(p) {
      var cy = Math.cos(st.yaw), sy = Math.sin(st.yaw), cp = Math.cos(st.pitch), sp = Math.sin(st.pitch);
      var x = p[0] * cy + p[2] * sy, z = -p[0] * sy + p[2] * cy, y = p[1];
      var Y = y * cp - z * sp, Z = y * sp + z * cp;
      if (!st.rz) return [x, Y, Z];
      var cz = Math.cos(st.rz), sz = Math.sin(st.rz);
      return [x * cz - Y * sz, x * sz + Y * cz, Z];
    }
    var proj = [];
    function draw() {
      if (!mesh) return;
      size();
      var W = canvas.width, H = canvas.height, S = Math.min(W, H) * 0.42, cam = 4.2;
      ctx.clearRect(0, 0, W, H);
      var off = opt.roll ? st.rollX : 0, hy = st.hop > 0 ? Math.sin((1 - st.hop / 0.5) * Math.PI) * 0.32 : 0;
      var P = mesh.v.map(function (p) { var r = rot(p); var k = cam / (cam + r[2]); return { x: W / 2 + (r[0] + off) * S * k, y: H / 2 - (r[1] + hy) * S * k, z: r[2], r: r }; });
      // soft shadow
      ctx.save(); ctx.fillStyle = "rgba(30,27,58,.10)"; ctx.beginPath();
      ctx.ellipse(W / 2 + off * S, H / 2 + S * 0.92, S * 0.62, S * 0.12, 0, 0, TAU); ctx.fill(); ctx.restore();
      var list = [];
      mesh.f.forEach(function (f, idx) {
        // Newell normal: robust for polygons with a repeated vertex (sphere poles)
        var nx = 0, ny = 0, nz = 0;
        for (var q = 0; q < f.i.length; q++) {
          var A = P[f.i[q]].r, B = P[f.i[(q + 1) % f.i.length]].r;
          nx += (A[1] - B[1]) * (A[2] + B[2]); ny += (A[2] - B[2]) * (A[0] + B[0]); nz += (A[0] - B[0]) * (A[1] + B[1]);
        }
        var n = norm([nx, ny, nz]);
        // view vector from face centre to camera
        var cz = 0; f.i.forEach(function (k) { cz += P[k].z; }); cz /= f.i.length;
        var cx = 0, cyy = 0; f.i.forEach(function (k) { cx += P[k].r[0]; cyy += P[k].r[1]; }); cx /= f.i.length; cyy /= f.i.length;
        if (n[0] * cx + n[1] * cyy + n[2] * cz < 0) n = [-n[0], -n[1], -n[2]];   // convex solid: make the normal point outwards
        var vv = norm([-cx, -cyy, -cam - cz]);
        if (n[0] * vv[0] + n[1] * vv[1] + n[2] * vv[2] <= 0) return;   // back face
        list.push({ f: f, idx: idx, z: cz, n: n });
      });
      list.sort(function (p, q) { return q.z - p.z; });
      proj = [];
      list.forEach(function (it) {
        var f = it.f, lit = Math.max(0, it.n[0] * light[0] + it.n[1] * light[1] + it.n[2] * light[2]);
        var rgb = base;
        var isPick = opt.pickFaces && f.sharp && st.picked[f.g];
        if (isPick) rgb = [253, 214, 30];
        else if (opt.pickFaces && f.sharp && st.hover === f.g) rgb = mix(base, [255, 255, 255], 0.35);
        var col = shade(rgb, isPick ? 0.8 + 0.3 * lit : 0.55 + 0.6 * lit);
        ctx.beginPath();
        f.i.forEach(function (k, j) { var p = P[k]; if (j) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
        ctx.closePath();
        ctx.fillStyle = col; ctx.fill();
        ctx.lineJoin = "round";
        if (f.sharp && !f.rim) { ctx.strokeStyle = shade(base, 0.38); ctx.lineWidth = Math.max(1.5, S * 0.018); ctx.stroke(); }
        else { ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.stroke(); }
        if (f.rim) { ctx.strokeStyle = shade(base, 0.45); ctx.lineWidth = Math.max(1.2, S * 0.014); ctx.stroke(); }
        proj.push({ g: f.g, sharp: f.sharp, pts: f.i.map(function (k) { return [P[k].x, P[k].y]; }) });
      });
      if (opt.showVertices && mesh.dots.length) {
        mesh.dots.forEach(function (k) {
          var p = P[k]; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(4, S * 0.05), 0, TAU);
          ctx.fillStyle = p.z < 0.15 ? "#FDE047" : "rgba(253,224,71,.45)"; ctx.fill();
          ctx.strokeStyle = "#1E1B3A"; ctx.lineWidth = Math.max(1.2, S * 0.012); ctx.stroke();
        });
      }
    }
    function inside(pt, poly) {
      var c = false;
      for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        var a = poly[i], b = poly[j];
        if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
      }
      return c;
    }
    function hit(e) {
      var r = canvas.getBoundingClientRect(), k = canvas.width / r.width;
      var pt = [(e.clientX - r.left) * k, (e.clientY - r.top) * k];
      for (var i = proj.length - 1; i >= 0; i--) if (inside(pt, proj[i].pts)) return proj[i];
      return null;
    }
    var spin = opt.autoSpin !== false && !reduced(), last = 0, idle = 0;
    function frame(t) {
      if (!st.alive) return;
      var dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
      if (st.visible) {
        if (!st.drag && !rollState) {
          st.yaw += st.vy; st.pitch += st.vp; st.vy *= 0.94; st.vp *= 0.94;
          idle += dt;
          if (spin && idle > 1.2 && Math.abs(st.vy) < 0.002) st.yaw += dt * 0.55;
        }
        st.pitch = Math.max(-1.35, Math.min(1.35, st.pitch));
        if (opt.roll) step(dt);
        if (st.hop > 0) st.hop = Math.max(0, st.hop - dt);
        draw();
      }
      requestAnimationFrame(frame);
    }
    // rolling demo: curved shapes roll across, flat-faced shapes slide and stop
    var rollState = null;
    function step(dt) {
      if (!rollState) return;
      rollState.t += dt;
      var F = FACTS[shape] || {}, k = Math.min(1, rollState.t / 1.8), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      if (shape === "cone") { st.yaw += dt * 4; st.rollX = Math.sin(rollState.t * 4) * 0.25; }
      else if (shape === "sphere" || shape === "cylinder") {
        if (shape === "cylinder" && !rollState.laid) { rollState.laid = [st.yaw, st.pitch]; st.yaw = 0; st.pitch = -1.3; }
        st.rollX = -0.7 + 1.4 * e; st.rz = -(st.rollX + 0.7) / (shape === "sphere" ? 0.68 : 0.5);
      }
      else { st.rollX = 0.18 * Math.sin(Math.min(1, k * 3) * Math.PI); }
      if (rollState.t > 2.6) {
        if (rollState.laid) { st.yaw = rollState.laid[0]; st.pitch = rollState.laid[1]; }
        rollState = null; st.rollX = 0; st.rz = 0; opt.roll = false;
      }
    }
    canvas.style.touchAction = "none";
    if (opt.interactive !== false) {
      canvas.addEventListener("pointerdown", function (e) { st.drag = true; st.lx = e.clientX; st.ly = e.clientY; st.moved = 0; idle = 0; try { canvas.setPointerCapture(e.pointerId); } catch (x) {} });
      canvas.addEventListener("pointermove", function (e) {
        if (st.drag) {
          var dx = e.clientX - st.lx, dy = e.clientY - st.ly; st.lx = e.clientX; st.ly = e.clientY; st.moved += Math.abs(dx) + Math.abs(dy);
          st.vy = dx * 0.012; st.vp = dy * 0.012; st.yaw += st.vy; st.pitch += st.vp;
        } else if (opt.pickFaces) { var h = hit(e); st.hover = h && h.sharp ? h.g : -1; }
      });
      canvas.addEventListener("pointerup", function (e) {
        st.drag = false; idle = 0;
        if (st.moved < 8) {
          var h = hit(e);
          if (opt.pickFaces && h && h.sharp) { st.picked[h.g] = opt.pickOnce ? true : !st.picked[h.g]; if (opt.onFace) opt.onFace(Object.keys(st.picked).filter(function (k) { return st.picked[k]; }).length, h); }
          if (opt.onTap) opt.onTap();
        }
      });
      canvas.addEventListener("pointerleave", function () { st.hover = -1; });
    }
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { st.visible = es[0].isIntersecting; }).observe(canvas);
    setShape(opt.shape || "cube");
    requestAnimationFrame(frame);
    return {
      setShape: setShape,
      set: function (k, val) { opt[k] = val; if (k === "color") { base = hex(val); } draw(); },
      resetFaces: function () { st.picked = {}; draw(); },
      roll: function () { opt.roll = true; rollState = { t: 0 }; idle = -2; },
      view: function (yaw, pitch) { st.yaw = yaw; st.pitch = pitch; draw(); },
      nudge: function (dy, dp) { st.vy = dy * 0.06; st.vp = dp * 0.06; idle = -3; },
      hop: function () { st.hop = 0.5; },
      count: function () { return Object.keys(st.picked).filter(function (k) { return st.picked[k]; }).length; },
      destroy: function () { st.alive = false; }
    };
  }

  /* ---------- recognise a solid from Arabic text or an emoji ---------- */
  var EMOJI = [["⚽🏀🍊🌐🔮🏐⚾🎾🍉", "sphere"], ["🎲🧊🎁", "cube"], ["🥫🥁🕯🧻🔋", "cylinder"], ["🍦🥳", "cone"], ["📦📕🧱📚🧃", "prism"], ["⛺", "pyramid"],
               ["🟦⬛⬜🟥🟩🟨", "square"], ["🔵⚪🔴🟢🟡", "circle"], ["🔺🔻", "triangle"]];
  function fromText(t, flatToo) {
    if (!t) return null;
    if (/متوازي/.test(t)) return "prism";
    if (/مكعب/.test(t)) return "cube";
    if (/هرم/.test(t)) return "pyramid";
    if (/مخروط/.test(t)) return "cone";
    if (/أسطوان/.test(t)) return "cylinder";
    if (/كرة|الكرة/.test(t) && !/دائرة/.test(t)) return "sphere";
    if (flatToo) {
      if (/مربع/.test(t)) return "square";
      if (/مستطيل/.test(t)) return "rect";
      if (/دائرة/.test(t)) return "circle";
      if (/مثلث/.test(t)) return "triangle";
    }
    return null;
  }
  function fromEmoji(t) {
    if (!t) return null;
    for (var i = 0; i < EMOJI.length; i++) {
      var set = Array.from(EMOJI[i][0]);
      for (var j = 0; j < set.length; j++) if (t.indexOf(set[j]) >= 0) return EMOJI[i][1];
    }
    return null;
  }

  window.Solid3D = { mount: mount, NAMES: NAMES, AL: AL, FEM: FEM, COLORS: COLORS, FACTS: FACTS, fromText: fromText, fromEmoji: fromEmoji,
                     SOLIDS: ["sphere", "cube", "pyramid", "cone", "cylinder", "prism"] };
})();
