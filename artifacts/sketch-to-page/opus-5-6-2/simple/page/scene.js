/* 刮画风格的鮟鱇鱼:全部由刻线组成,线的粗细由鱼灯的位置实时决定。
   鱼的坐标直接沿用草图照片里的像素坐标,再整体缩放进 #fish 这个框。 */
(() => {
  const $ = id => document.getElementById(id);
  const page = $('page'), cv = $('scene'), ctx = cv.getContext('2d');
  const box = $('fish'), title = $('title'), depthEl = $('depth'), btn = $('dive');
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  // ---------- 小工具 ----------
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join()})`;

  function spline(p, step = 4) {             // Catmull-Rom,按步长取点
    const out = [];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c;
      const n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
      for (let k = 0; k < n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)));
      }
    }
    out.push(p[p.length - 1].slice());
    return out;
  }
  function inside(poly, x, y) {
    let r = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) r = !r;
    }
    return r;
  }
  const grid = Array.from({ length: 4096 }, rnd);
  const cell = (x, y) => grid[((x & 63) + (y & 63) * 64)];
  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j);
    return lerp(lerp(cell(i, j), cell(i + 1, j), u), lerp(cell(i, j + 1), cell(i + 1, j + 1), u), v);
  }
  const yAt = (line, x) => {
    for (let i = 1; i < line.length; i++) if (line[i][0] >= x) {
      const a = line[i - 1], b = line[i];
      return lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0] || 1));
    }
    return line[line.length - 1][1];
  };

  // ---------- 鱼的轮廓(草图坐标) ----------
  const BOX = { x: 1092, y: 492, w: 648, h: 412 };
  const LURE = [1168, 579];
  const top = spline([[1217, 748], [1230, 698], [1262, 650], [1322, 614], [1385, 600], [1450, 607], [1520, 640], [1585, 698], [1648, 738]]);
  const bot = spline([[1221, 810], [1258, 860], [1312, 889], [1380, 898], [1450, 881], [1530, 833], [1596, 772], [1648, 758]]);
  const lipU = spline([[1217, 748], [1268, 764], [1318, 767], [1356, 762]]);
  const lipL = spline([[1221, 810], [1268, 819], [1312, 804], [1356, 762]]);
  const body = [...top, ...bot.slice().reverse(), ...lipL, ...lipU.slice().reverse()];
  const mouth = [...lipU, ...lipL.slice().reverse(), [1233, 790], [1231, 766]];
  const tailEdge = spline([[1728, 667], [1716, 700], [1708, 742], [1717, 785], [1732, 823]]);
  const tail = [[1642, 735], ...spline([[1648, 738], [1690, 700], [1728, 667]]), ...tailEdge, ...spline([[1732, 823], [1690, 790], [1648, 759]]), [1642, 761]];
  const dorsalEdge = spline([[1387, 602], [1402, 574], [1420, 551], [1440, 545], [1468, 559], [1503, 588]]);
  const pecEdge = spline([[1455, 766], [1484, 748], [1509, 739], [1523, 758], [1528, 780], [1520, 792], [1490, 795], [1460, 795]]);
  const EYE = [1320, 692, 22];

  // ---------- 刻线:每个点存 x, y, 法线, 抖动 ----------
  const warts = Array.from({ length: 90 }, () => [lerp(1235, 1610, rnd()), lerp(620, 885, rnd()), lerp(4, 10, rnd())]);
  const relief = (x, y) => {
    let h = noise(x / 26, y / 22) * 9 + noise(x / 9 + 40, y / 9) * 2.6;
    for (const [a, b, r] of warts) {
      const q = ((x - a) ** 2 + (y - b) ** 2) / (r * r);
      if (q < 6) h += Math.exp(-q) * r * .7;
    }
    return h;
  };
  const cuts = [];
  for (let xb = 1212; xb < 1652; xb += 3.7) {
    const y0 = yAt(top, xb), y1 = yAt(bot, xb), bulge = (y1 - y0) * .13, wob = rnd() * 9;
    let run = [];
    const flush = () => { if (run.length > 1) cuts.push(run); run = []; };
    for (let y = y0 - 30; y < y1 + 30; y += 3.6) {
      const v = clamp((y - y0) / (y1 - y0));
      const x = xb + bulge * Math.sin(Math.PI * v) + (noise(xb / 7, y / 30 + wob) - .5) * 2.2;
      const eye = Math.hypot(x - EYE[0], y - EYE[1]) < EYE[2] + 4;
      if (eye || !inside(body, x, y) || inside(pecEdge, x, y)) { flush(); continue; }
      const T = yAt(top, x), B = yAt(bot, x), w = clamp((y - T) / (B - T));
      let nx = clamp((x - 1375) / 250, -.8, .62), ny = (w * 2 - 1) * .92;
      nx -= relief(x + 2, y) / 4 - relief(x - 2, y) / 4;
      ny -= relief(x, y + 2) / 4 - relief(x, y - 2) / 4;
      // 眼眶凹陷、嘴角阴影、鳃线
      const e = Math.hypot(x - EYE[0], y - EYE[1]);
      let dark = e < 40 ? lerp(.35, 1, (e - 26) / 14) : 1;
      dark *= 1 - .75 * Math.exp(-(((x - 1424 - 20 * Math.sin((y - 700) / 45)) / 6) ** 2)) * smooth(668, 700, y) * (1 - smooth(812, 850, y));
      dark *= lerp(.4, 1, smooth(4, 30, Math.hypot(x - 1360, (y - 765) * 1.3)));
      const nz = Math.sqrt(Math.max(.06, 1 - Math.min(.94, nx * nx + ny * ny)));
      run.push([x, y, nx, ny, nz, dark * (.82 + rnd() * .36)]);
    }
    flush();
  }
  function edge(line, sx, sy, gain = 1.3) {   // 轮廓线
    cuts.push(line.map(([x, y], i) => {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
      let nx = b[1] - a[1], ny = a[0] - b[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      if (nx * sx + ny * sy < 0) { nx = -nx; ny = -ny; }
      return [x, y, nx * .7, ny * .7, .7, gain * (.85 + rnd() * .3), .55];
    }));
  }
  edge(top, -.3, -1); edge(bot, -.3, 1); edge(lipU, -.4, -1, 1.6); edge(lipL, -.4, -1, 1.8);
  edge(spline([[1226, 740], [1270, 755], [1318, 758], [1350, 754]]), -.4, -1, .9);
  edge(spline([[1230, 820], [1270, 829], [1316, 814], [1350, 780]]), -.4, -1, .9);

  function ray(a, b, bend, gain, floor = .3) { // 鳍条
    const n = Math.max(4, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5)), out = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, s = Math.sin(Math.PI * t) * bend;
      out.push([lerp(a[0], b[0], t) + s * .3, lerp(a[1], b[1], t) + s, -.35, -.3, .85, gain * lerp(1.15, .55, t) * (.8 + rnd() * .4), floor * (1 - t * .5)]);
    }
    return out;
  }
  const at = (line, t) => line[Math.round(clamp(t) * (line.length - 1))];
  for (let i = 0; i <= 30; i++) {
    const t = i / 30, e = at(tailEdge, t);
    cuts.push(ray([1650, lerp(740, 757, t)], [e[0] - rnd() * 5, e[1]], (.5 - t) * -16, i % 3 ? .6 : 1.25));
  }
  edge(tail.slice(1, -1), .2, -1, 1.1);
  for (let i = 1; i <= 21; i++) {
    const t = i / 21, x = lerp(1390, 1503, t);
    cuts.push(ray([x, yAt(top, x) - 2], at(dorsalEdge, .16 + t * .82), 0, i % 3 ? .6 : 1.2));
  }
  edge(dorsalEdge, -.2, -1, 1.2);
  const pec = [];
  for (let i = 0; i <= 15; i++) {
    const t = i / 15, r = ray([1457, lerp(768, 793, t)], at(pecEdge, .12 + t * .76), (.5 - t) * -5, i % 3 ? .7 : 1.3, .4);
    pec.push(r);
  }
  pec.push(pecEdge.map(([x, y]) => [x, y, -.3, -.5, .8, 1.25, .6]));

  const teethU = [[.05, 25], [.15, 36], [.25, 21], [.35, 33], [.45, 22], [.56, 25], [.66, 15], [.76, 14], [.86, 8]];
  const teethL = [[.06, 30], [.16, 22], [.25, 35], [.35, 20], [.45, 24], [.56, 14], [.66, 11]];
  const tooth = (line, [t, len], dir) => {
    const [x, y] = at(line, t), w = 2.6 + len * .1;
    return { x, y: y + dir * -1, w, tip: [x + 4 + len * .1, y + dir * len], mid: [x - 1, y + dir * len * .5] };
  };
  const teeth = [...teethL.map(t => tooth(lipL, t, -1)), ...teethU.map(t => tooth(lipU, t, 1))];

  // 灯的光芒:10 道来自草图,其余是更细的刻痕
  const beams = [];
  for (let i = 0; i < 10; i++) beams.push([i / 10 * 6.283 + .02 + (rnd() - .5) * .16, 35 + rnd() * 4, 66 + rnd() * 9, 2.5]);
  for (let i = 0; i < 84; i++) { const r = 34 + rnd() * 60; beams.push([rnd() * 6.283, r, r + 8 + rnd() * 26, .5 + rnd() * .8]); }

  // ---------- 状态 ----------
  let W, H, dpr, S, OX, OY, wavesY, heroY, narrow, spots, titleAt;
  let d = 0, target = 0, from = 0, t0 = 0, speed = 0, boost = 0, hover = false;
  const lure = { x: 0, y: 0, vx: 0, vy: 0 }, aim = { x: 0, y: 0 };
  const DUR = 5200;
  const snow = Array.from({ length: 130 }, () => [rnd(), rnd(), .4 + rnd() * 1.1, rnd() * 6.28]);

  function layout() {
    W = page.clientWidth; H = page.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = glCv.width = Math.round(W * dpr); cv.height = glCv.height = Math.round(H * dpr);
    const p = page.getBoundingClientRect(), r = box.getBoundingClientRect(), c = document.querySelector('.copy').getBoundingClientRect();
    S = Math.min(r.width / BOX.w, r.height / BOX.h);
    OX = r.left - p.left + (r.width - BOX.w * S) / 2 - BOX.x * S;
    OY = r.top - p.top + (r.height - BOX.h * S) / 2 - BOX.y * S;
    heroY = document.querySelector('.bar').offsetHeight;
    narrow = getComputedStyle(box).position === 'relative';
    wavesY = heroY + (H - heroY) * (narrow ? .835 : .815);
    const cb = c.bottom - p.top, ct = c.top - p.top, k = clamp(W / 1440, .55, 1.3);
    const tr = title.getBoundingClientRect(); titleAt = [tr.left - p.left, tr.top - p.top];
    if (gl) buildWaves();
    const under = (cb + wavesY) / 2;
    spots = narrow
      ? { k, siph: null, jelly: [W * .85, c.bottom - p.top - 14], lantern: [W * .3, wavesY - 26], dragon: [W * .72, wavesY - 18] }
      : { k, siph: [W * .07, W * .5, (heroY + ct) / 2], jelly: [W * .9, heroY + (r.top - p.top - heroY) * .5 + 8 * k], lantern: [W * .36, under], dragon: [W * .73, Math.max(under, r.bottom - p.top + 12)] };
  }

  // ---------- 刻线用 WebGL 画:明暗、线宽、颜色都在着色器里算 ----------
  let L, amb, key;
  const glCv = document.createElement('canvas'), gl = glCv.getContext('webgl2', { alpha: true, antialias: false });
  const VS = wave => `#version 300 es
  precision highp float;
  layout(location=0) in vec4 a0; layout(location=1) in vec3 a1;
  layout(location=2) in vec4 b0; layout(location=3) in vec3 b1;
  uniform vec2 res, org, lamp; uniform float sc, amb, key, R, sway, flap, floorK, t, amp, lam;
  out float vD, vW, vL;
  ${wave ? `
  // a0 = x, 基线 y, 相位, 第几道细线   a1 = 断续, 粗细抖动, 两端收细
  vec3 pt(vec4 p, vec3 q) {
    float ang = p.x / lam + p.z + t * .35, y = p.y + sin(ang) * amp * (1. - p.w * .1);
    float dl = length(vec2(p.x - lamp.x, (y - lamp.y) * .8)) / R * 640.;
    float l = amb * (p.w > 0. ? .5 : .95) + key * .9 / (1. + dl * dl / 52900.) * (.7 - .5 * cos(ang) * clamp((p.x - lamp.x) / R * 4., -1., 1.));
    return vec3(p.x, y, (p.w > 0. ? l * 1.5 * q.x : l * 1.7 * q.y + .5) * (.35 + .65 * q.z));
  }` : `
  // a0 = x, y, 法线 xy   a1 = 法线 z, 增益, 最小线宽(+10 表示胸鳍)
  vec3 pt(vec4 p, vec3 q) {
    vec3 d = vec3(lamp - p.xy, 95. - q.x * 60.); float l = length(d);
    float diff = max(0., dot(vec3(p.zw, q.x), d) / l + .12);
    float w = key * diff / (1. + l * l / 46225.) + amb * (.2 + .5 * max(0., .3 - p.w * .8 + q.x * .2));
    float s = max(0., (p.x - 1480.) / 250.), k = (p.x - 1455.) / 70.;
    float y = p.y + sway * s * s + (q.z > 5. ? flap * k * k : 0.);
    return vec3(p.x, y, min(3.5, max(w * q.y * 3.5, mod(q.z, 10.) * floorK * 2.)));
  }`}
  void main() {
    vec3 A = pt(a0, a1), B = pt(b0, b1);
    vec2 pa = (A.xy * sc + org), pb = (B.xy * sc + org), dir = normalize(pb - pa), nor = vec2(-dir.y, dir.x);
    float e = float(gl_VertexID & 1), side = float(gl_VertexID >> 1) * 2. - 1.;
    float w = mix(A.z, B.z, e); vW = smoothstep(.1, .4, w) * w * sc;
    float h = max(vW, 1.) * .5 + 1.;
    vD = side * h;
    float over = .35 * smoothstep(1.2, 2.4, vW); vec2 p = mix(pa - dir * over, pb + dir * over, e) + nor * side * h;
    vL = distance(mix(A.xy, B.xy, e), lamp) / R;
    gl_Position = vec4(p.x / res.x * 2. - 1., 1. - p.y / res.y * 2., 0., 1.);
  }`;
  const FS = `#version 300 es
  precision highp float;
  in float vD, vW, vL; uniform vec3 far; out vec4 o;
  void main() {
    float w = max(vW, 1.), a = clamp(w * .5 - abs(vD) + .5, 0., 1.) * min(vW, 1.);
    vec3 c = mix(vec3(1., .992, .91), vec3(.969, .945, .682), clamp(vL / .16, 0., 1.));
    c = mix(c, vec3(.812, .878, .663), clamp((vL - .16) / .18, 0., 1.));
    c = mix(c, vec3(.525, .737, .69), clamp((vL - .34) / .26, 0., 1.));
    c = mix(c, far, clamp((vL - .6) / .4, 0., 1.));
    o = vec4(c * a, a);
  }`;
  function program(wave) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS(wave)], [gl.FRAGMENT_SHADER, FS]]) {
      const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(p, sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh));
    }
    gl.linkProgram(p);
    const vao = gl.createVertexArray(), buf = gl.createBuffer(), loc = {};
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    [[0, 4, 0], [1, 3, 16], [2, 4, 28], [3, 3, 44]].forEach(([i, n, off]) => {
      gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 56, off); gl.vertexAttribDivisor(i, 1);
    });
    for (const u of ['res', 'org', 'lamp', 'sc', 'amb', 'key', 'R', 'sway', 'flap', 'floorK', 't', 'amp', 'lam', 'far']) loc[u] = gl.getUniformLocation(p, u);
    return { p, vao, buf, loc, n: 0 };
  }
  function upload(pr, lines) {                // 每条折线拆成相邻两点一段
    const v = [];
    for (const l of lines) for (let i = 1; i < l.length; i++) v.push(...l[i - 1], ...l[i]);
    gl.bindBuffer(gl.ARRAY_BUFFER, pr.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    pr.n = v.length / 14;
  }
  function engrave(pr, u) {
    if (!gl) return;
    gl.viewport(0, 0, glCv.width, glCv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(pr.p); gl.bindVertexArray(pr.vao);
    for (const k in u) { const q = u[k]; Array.isArray(q) ? gl[`uniform${q.length}f`](pr.loc[k], ...q) : gl.uniform1f(pr.loc[k], q); }
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, pr.n);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(glCv, 0, 0); ctx.restore();
  }
  const fishGL = gl && program(false), waveGL = gl && program(true);
  if (gl) upload(fishGL, [...cuts, ...pec.map(l => l.map(p => [...p.slice(0, 6), (p[6] || 0) + 10]))].map(l => l.map(p => p.length > 6 ? p : [...p, 0])));

  // 五道波浪,一道比一道短;只在尺寸变化时重新生成
  let waveAmp, waveLam;
  function buildWaves() {
    const hh = H - heroY, gap = Math.min(hh * .036, 34), lines = [];
    waveAmp = Math.min(gap * .36, 12); waveLam = Math.max(W * .27, 210) / 6.283;
    [[.018, .975], [.03, .97], [.044, .94], [.056, .935], [.07, .908]].forEach(([a, b], n) => {
      for (let c = 0; c < 5; c++) {
        const l = [];
        for (let x = a * W; x <= b * W; x += 6) l.push([
          x, wavesY + n * gap + c * gap * .15 + (noise(x / 40, n * 9 + c) - .5) * 2.4, n * .85, c,
          smooth(.36 + c * .06, .74, noise(x / 54 + n * 7, n * 5 + c * 1.7)), .85 + .3 * noise(x / 12, n),
          Math.min(1, (x - a * W) / 60, (b * W - x) / 60)]);
        lines.push(l);
      }
    });
    upload(waveGL, lines);
  }
  function lit(cx, cy, R, far) {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    g.addColorStop(0, '#fffde8'); g.addColorStop(.16, '#f7f1ae'); g.addColorStop(.34, '#cfe0a9');
    g.addColorStop(.6, '#86bcb0'); g.addColorStop(1, far);
    return g;
  }
  const trace = (pts, warp) => { ctx.beginPath(); pts.forEach((p, i) => { const q = warp(p[0], p[1]); i ? ctx.lineTo(...q) : ctx.moveTo(...q); }); ctx.closePath(); };

  // ---------- 深处还亮着的 ----------
  const halos = {};
  function halo(c) {                          // 柔和光晕,每种颜色只画一次
    if (halos[c]) return halos[c];
    const s = halos[c] = document.createElement('canvas'), q = s.getContext('2d'), g = q.createRadialGradient(32, 32, 0, 32, 32, 32);
    s.width = s.height = 64;
    for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, c + Math.round(150 * (1 - i / 6) ** 2.4).toString(16).padStart(2, '0'));
    q.fillStyle = g; q.fillRect(0, 0, 64, 64);
    return s;
  }
  function dot(x, y, r, a, c) {
    if (r > .9 * spots.k) { ctx.globalAlpha = a * .55; ctx.drawImage(halo(c), x - r * 5, y - r * 5, r * 10, r * 10); }
    ctx.fillStyle = c; ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  function neighbours(t) {
    const { k, siph, jelly, lantern, dragon } = spots, on = i => smooth(.8 + i * .035, .9 + i * .035, d);
    if (siph && on(0)) {                      // 管水母:一条发光的长绳
      const [a, b, y] = siph;
      for (let i = 0; i < 74; i++) {
        const u = i / 73, x = lerp(a, b, u), yy = y + Math.sin(u * 7 - t * .5) * 15 * k + Math.sin(u * 17 - t * .8) * 4 * k;
        const wave = .3 + .7 * Math.max(0, Math.sin(u * 9 - t * 1.7)) ** 3;
        dot(x, yy, (i % 4 ? 1.1 : 2.1) * k, on(0) * wave, '#8fdcf0');
        if (i % 4 === 0) for (let j = 1; j < 5; j++) dot(x + Math.sin(t + i + j * .5) * 2 * j * k, yy + j * 5.5 * k, .7 * k, on(0) * wave * (.8 - j * .15), '#8fdcf0');
      }
    }
    if (on(1)) {                              // 水母
      const [x, y0] = jelly, p = Math.sin(t * 1.5), y = y0 + Math.sin(t * .6) * 5, w = (26 - p * 3) * k, h = (22 + p * 2) * k;
      for (let m = -4; m <= 4; m++) for (let i = 0; i < 10; i++) {
        const v = i / 9 * 1.57;
        dot(x + Math.sin(v) * w * m / 4, y - Math.cos(v) * h, .85 * k, on(1) * (.35 + .5 * i / 9), '#a8e8d2');
      }
      for (let m = -3; m <= 3; m++) for (let j = 1; j < 11; j++)
        dot(x + w * m / 4 + Math.sin(t * 1.1 - j * .5 + m) * j * .7 * k, y + j * 4.6 * k, .75 * k, on(1) * (.75 - j * .065), '#a8e8d2');
    }
    if (on(2)) for (let f = 0; f < 5; f++) {  // 灯笼鱼
      const s = (1 - f * .07) * k, x = lantern[0] + (f * 74 - 150) * k + Math.sin(t * .4 + f) * 10, y = lantern[1] + Math.sin(f * 2.4) * 15 * k + Math.sin(t * .8 + f * 1.7) * 4;
      const a = on(2) * (.72 + .28 * Math.sin(t * 2 + f * 2));
      ctx.globalAlpha = a * .5; ctx.strokeStyle = '#b9dcea'; ctx.lineWidth = .9;
      ctx.beginPath(); ctx.moveTo(x - 24 * s, y); ctx.quadraticCurveTo(x - 6 * s, y - 13 * s, x + 20 * s, y - 1 * s);
      ctx.lineTo(x + 29 * s, y - 8 * s); ctx.lineTo(x + 26 * s, y); ctx.lineTo(x + 29 * s, y + 7 * s); ctx.lineTo(x + 20 * s, y + 1 * s);
      ctx.quadraticCurveTo(x - 6 * s, y + 13 * s, x - 24 * s, y); ctx.stroke();
      dot(x - 16 * s, y - 2 * s, 1.9 * s, a, '#e6f7ff');
      for (let i = 0; i < 8; i++) dot(x + (-13 + i * 4.3) * s, y + (4.6 - Math.abs(i - 2.6) * .7) * s, 1.05 * s, a, '#9adcf5');
    }
    if (on(3)) {                              // 黑龙鱼:自带红灯
      const [x0, y0] = dragon, x = x0 + Math.sin(t * .3) * 14, a = on(3);
      for (let i = 0; i < 26; i++) dot(x + (i * 4.6 + 8) * k, y0 + Math.sin(i * .28 - t * 1.4) * i * .22 * k, .85 * k, a * (.8 - i * .022), '#e9b7a0');
      dot(x, y0 - 2 * k, 3 * k, a, '#ff6f4d');
    }
    ctx.globalAlpha = 1;
  }

  // ---------- 一帧 ----------
  function draw(ms) {
    const t = still.matches ? 1.2 : ms / 1000;
    const dark = 1 - (1 - d) ** 2.6;
    amb = lerp(1, .035, dark);
    key = lerp(2.5, 2.9, dark) * (1 + boost * .4) * (1 + (still.matches ? 0 : .035 * Math.sin(t * 7.3) * Math.sin(t * 2.9)));
    const bob = still.matches ? 0 : Math.sin(t * .8) * 5;
    L = [LURE[0] + lure.x, LURE[1] + lure.y];
    const px = OX + L[0] * S, py = OY + (L[1] + bob) * S;

    // 水
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    let g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, mix([20, 78, 100], [1, 4, 7], dark)); g.addColorStop(.55, mix([10, 47, 66], [1, 3, 5], dark)); g.addColorStop(1, mix([4, 24, 37], [0, 1, 3], dark));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    g = ctx.createRadialGradient(px, py, 0, px, py, 400 * S);
    g.addColorStop(0, `rgba(240,240,170,${.3 + boost * .12})`); g.addColorStop(.22, 'rgba(170,205,150,.13)'); g.addColorStop(.6, 'rgba(80,140,140,.04)'); g.addColorStop(1, 'rgba(60,120,130,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    // 海雪:下潜时向上飞掠
    ctx.lineCap = 'round';
    const fall = d * H * 9;
    for (const [u, v, r, ph] of snow) {
      const y = (((v * H - fall * (.6 + r * .5) + t * 5 * r) % H) + H) % H, x = u * W + Math.sin(t * .4 + ph) * 7;
      const near = Math.max(0, 1 - Math.hypot(x - px, y - py) / (420 * S));
      ctx.globalAlpha = clamp(.26 * (1 - dark) + near * .6 + Math.min(.4, speed * .9) * r + dark * .1);
      ctx.strokeStyle = '#d5e9dc'; ctx.lineWidth = r * 1.25;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + .1 + speed * 150 * r); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 波浪
    const farRGB = [112, 168, 182].map((v, i) => Math.round(lerp(v, [38, 66, 80][i], dark))), far = `rgb(${farRGB})`, res = [cv.width, cv.height];
    const light = { res, amb, key, far: farRGB.map(v => v / 255), t };
    engrave(waveGL, { ...light, org: [0, 0], sc: dpr, lamp: [px, py], R: 640 * S, amp: waveAmp * lerp(1, .7, dark), lam: waveLam });

    if (d > .78) neighbours(t);

    // 鱼
    ctx.setTransform(dpr * S, 0, 0, dpr * S, dpr * OX, dpr * (OY + bob * S));
    const sway = still.matches ? 0 : Math.sin(t * 1.7) * 9, flap = still.matches ? 0 : Math.sin(t * 2.3) * 5;
    const warp = (x, y) => x < 1480 ? [x, y] : [x, y + sway * ((x - 1480) / 250) ** 2];
    const warpPec = (x, y) => [x, y + flap * ((x - 1455) / 70) ** 2 + (x < 1480 ? 0 : sway * ((x - 1480) / 250) ** 2)];
    const skin = mix([5, 27, 40], [1, 3, 5], dark), ink = lit(L[0], L[1], 600, far);
    ctx.fillStyle = skin;
    for (const s of [tail, [...dorsalEdge, ...top.filter(p => p[0] > 1387 && p[0] < 1503).reverse()], body]) { trace(s, warp); ctx.fill(); }
    ctx.fillStyle = mix([2, 13, 20], [0, 1, 2], dark); trace(mouth, warp); ctx.fill();

    // 牙
    for (const q of teeth) {
      ctx.beginPath(); ctx.moveTo(q.x - q.w, q.y);
      ctx.quadraticCurveTo(q.mid[0] - q.w * .5, q.mid[1], q.tip[0], q.tip[1]);
      ctx.quadraticCurveTo(q.mid[0] + q.w * 1.1, q.mid[1], q.x + q.w, q.y); ctx.closePath();
      ctx.fillStyle = ink; ctx.globalAlpha = .93; ctx.fill(); ctx.globalAlpha = 1;
      ctx.strokeStyle = skin; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(q.x + q.w * .3, q.y); ctx.quadraticCurveTo(q.mid[0] + q.w * .75, q.mid[1], lerp(q.mid[0], q.tip[0], .75), lerp(q.mid[1], q.tip[1], .7)); ctx.stroke();
    }

    ctx.fillStyle = skin; trace(pecEdge, warpPec); ctx.fill();
    engrave(fishGL, { ...light, org: [dpr * OX, dpr * (OY + bob * S)], sc: dpr * S, lamp: L, R: 600, sway, flap, floorK: lerp(1, .42, dark) });

    // 眼睛:瞳孔始终盯着灯
    const [ex, ey, er] = EYE, an = Math.atan2(L[1] - ey, L[0] - ex), ux = Math.cos(an), uy = Math.sin(an);
    ctx.strokeStyle = ink; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(ex, ey, er, 0, 7); ctx.stroke();
    ctx.lineWidth = 1.15; ctx.beginPath();
    for (let i = 0; i < 40; i++) {
      const a = i / 40 * 6.283, f = .5 + .5 * Math.cos(a - an - Math.PI), r0 = 11.5, r1 = r0 + 2 + 5.5 * f + (i % 2) * 1.5;
      ctx.moveTo(ex + ux * 2 + Math.cos(a) * r0, ey + uy * 2 + Math.sin(a) * r0); ctx.lineTo(ex + Math.cos(a) * r1, ey + Math.sin(a) * r1);
    }
    ctx.stroke();
    ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(ex + ux * 2.5, ey + uy * 2.5, 9.5, 0, 7); ctx.fillStyle = '#01060a'; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fffde8'; ctx.beginPath(); ctx.arc(ex + ux * 6, ey + uy * 6, 2.9, 0, 7); ctx.fill();

    // 钓竿
    const X = lure.x, Y = lure.y;
    const rod = spline([[1323, 618], [1314 + X * .06, 572 + Y * .04], [1288 + X * .25, 524 + Y * .2], [1240 + X * .55, 502 + Y * .5], [1205 + X * .85, 511 + Y * .85], [L[0] + 8, L[1] - 21]], 3);
    ctx.lineCap = 'butt';
    for (const [style, extra] of [[skin, 3.5], [ink, 0]]) {
      ctx.strokeStyle = style;
      for (let i = 1; i < rod.length; i++) {
        if (!extra && i % 9 === 0 && i < rod.length * .7) continue;
        ctx.lineWidth = lerp(6, 2.4, Math.sqrt(i / rod.length)) + extra;
        ctx.beginPath(); ctx.moveTo(...rod[i - 1]); ctx.lineTo(rod[i][0] + (rod[i][0] - rod[i - 1][0]) * .15, rod[i][1] + (rod[i][1] - rod[i - 1][1]) * .15); ctx.stroke();
      }
    }
    // 灯
    ctx.lineCap = 'round'; ctx.strokeStyle = '#fbf6bf';
    beams.forEach(([a, r0, r1, w], i) => {
      const f = still.matches ? .8 : .72 + .28 * Math.sin(t * 2.1 + i * 2.4), aa = a + (i < 10 ? 0 : t * .02), k = 1 + boost * .16;
      ctx.globalAlpha = i < 10 ? .75 + .25 * f : f * .6 * (1 - (r0 - 34) / 90);
      ctx.lineWidth = w; ctx.beginPath();
      ctx.moveTo(L[0] + Math.cos(aa) * r0, L[1] + Math.sin(aa) * r0); ctx.lineTo(L[0] + Math.cos(aa) * lerp(r0, r1, .75 + .25 * f) * k, L[1] + Math.sin(aa) * lerp(r0, r1, .75 + .25 * f) * k); ctx.stroke();
    });
    ctx.globalAlpha = 1;
    g = ctx.createRadialGradient(L[0] - 4, L[1] - 4, 2, L[0], L[1], 21);
    g.addColorStop(0, '#fff'); g.addColorStop(.55, '#fffce0'); g.addColorStop(1, '#f3e98c');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(L[0], L[1], 21, 0, 7); ctx.fill();

    // 标题的受光点
    title.style.setProperty('--lx', (px - titleAt[0]).toFixed(1) + 'px');
    title.style.setProperty('--ly', (py - titleAt[1]).toFixed(1) + 'px');
  }

  let prev = 0;
  function step(ms) {
    const dt = Math.min(.05, (ms - prev) / 1000 || .016); prev = ms;
    if (d !== target) {
      const u = clamp((ms - t0) / (DUR * Math.abs(target - from) || 1)), was = d;
      d = u >= 1 ? target : lerp(from, target, u * u * (3 - 2 * u));
      speed = lerp(speed, Math.abs(d - was) / dt, .2);
      depthEl.textContent = Math.round(d * 8000) || 8000;
    } else speed *= .9;
    boost = lerp(boost, hover ? 1 : 0, .1);
    const T = ms / 1000, ax = aim.x + Math.sin(T * .9) * 5, ay = aim.y + Math.sin(T * 1.3) * 4;
    lure.vx += ((ax - lure.x) * 26 - lure.vx * 4.2) * dt; lure.vy += ((ay - lure.y) * 26 - lure.vy * 4.2) * dt;
    lure.x += lure.vx * dt; lure.y += lure.vy * dt;
    draw(ms);
    requestAnimationFrame(step);
  }

  // ---------- 交互 ----------
  btn.addEventListener('click', () => {
    target = target ? 0 : 1; from = d; t0 = performance.now();
    btn.textContent = target ? '回到水面' : '开始下潜';
    if (still.matches) { d = target; draw(0); }
  });
  btn.addEventListener('pointerenter', () => hover = true);
  btn.addEventListener('pointerleave', () => hover = false);
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    const p = page.getBoundingClientRect(), dx = e.clientX - p.left - (OX + LURE[0] * S), dy = e.clientY - p.top - (OY + LURE[1] * S), q = Math.hypot(dx, dy) || 1, m = Math.min(34, q * .12);
    aim.x = dx / q * m; aim.y = dy / q * m;
  });
  document.documentElement.addEventListener('pointerleave', () => { aim.x = aim.y = 0; });

  const relayout = () => { layout(); if (still.matches) draw(0); };
  new ResizeObserver(relayout).observe(page);
  document.fonts?.ready.then(relayout);
  layout();
  if (still.matches) draw(0); else requestAnimationFrame(step);
})();
