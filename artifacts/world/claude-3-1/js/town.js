'use strict';
// 按地图把岛造出来。凡是挡人的东西，画的时候同时登记一个方块（G.solid）。
(function () {
  const { clamp, lerp, smooth, rng, fbm, hash } = MX;
  const G = window.G;
  const { PLAIN, PLASTER, TILE, STONE, WOOD, LEAF, GLOW, INNER, GROUND, BARK } = G.MAT;
  const B = G.mesh = new G.Builder(32);      // 主要景物
  const D = G.detail = new G.Builder(24);    // 近处才画的草、落叶
  const F = G.far = new G.Builder(1); F.fixed = new G.Chunk();  // 远处海上的山
  const glows = G.glows = [];                // 所有的灯 [x, y, z, 光晕大小, 照多远（整数米）, 多亮, 哪户人家]
  const rnd = rng(77);
  const ground = G.ground, solid = G.solid, frame = G.frame;

  const C = {
    wall: [0.95, 0.93, 0.88], tile: [0.36, 0.38, 0.42], dark: [0.24, 0.25, 0.28], wood: [0.50, 0.33, 0.21], brown: [0.36, 0.24, 0.16],
    stone: [0.70, 0.68, 0.63], pale: [0.80, 0.78, 0.72], red: [0.72, 0.17, 0.12], gold: [0.92, 0.70, 0.28], paper: [1, 0.78, 0.46],
    lamp: [1, 0.36, 0.15], inwall: [0.88, 0.80, 0.68], infloor: [0.58, 0.44, 0.32], bark: [0.42, 0.34, 0.27]
  };

  // ================= 地面 =================
  G.terrain = [];
  (function () {
    const { X0, Z0, NX, NZ } = G.grid, VW = NX + 1, H = G.H, S = 28;
    const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    const tint = (x, z) => {
      const n = fbm(x * 0.06, z * 0.06, 5), m = fbm(x * 0.21, z * 0.21, 9);
      let c = mix([0.43, 0.52, 0.25], [0.66, 0.60, 0.31], smooth(0.35, 0.7, n));
      c = mix(c, [0.36, 0.45, 0.22], smooth(0.5, 0.8, m) * 0.5);
      c = mix(c, [0.66, 0.59, 0.48], smooth(46, 49, z) * smooth(0.25, 0.6, m) * 0.85);      // 南城是夯土
      c = mix(c, [0.92, 0.70, 0.20], smooth(30, 9, Math.hypot(x, z + 72)) * (0.45 + 0.5 * m)); // 大树下满地金叶
      const f = G.places.field;
      if (x > f.x1 && x < f.x2 && z > f.z1 && z < f.z2) c = mix(c, [0.56, 0.44, 0.26], 0.8);
      return c;
    };
    for (let bj = 0; bj < NZ; bj += S) for (let bi = 0; bi < NX; bi += S) {
      const ch = new G.Chunk(), map = new Map();
      const v = (i, j) => {
        const q = j * VW + i; let k = map.get(q);
        if (k === undefined) {
          const x = i + X0, z = j + Z0;
          const dx = H[j * VW + Math.min(NX, i + 1)] - H[j * VW + Math.max(0, i - 1)];
          const dz = H[Math.min(NZ, j + 1) * VW + i] - H[Math.max(0, j - 1) * VW + i];
          const n = MX.norm([-dx / 2, 1, -dz / 2]);
          k = ch.vert(x, H[q], z, n[0], n[1], n[2], 1 - smooth(-0.6, 0.6, G.roadDist(x, z)), tint(x, z), 1, GROUND);
          map.set(q, k);
        }
        return k;
      };
      for (let j = bj; j < Math.min(NZ, bj + S); j++) for (let i = bi; i < Math.min(NX, bi + S); i++) {
        if (!G.inside(i + X0 + 0.5, j + Z0 + 0.5)) continue;
        const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1);
        ch.tri(a, c, b); ch.tri(b, c, d);
      }
      if (ch.ni) G.terrain.push(ch);
    }
  })();

  // ================= 小零件 =================
  // 在局部坐标里放方块 / 登记挡人
  const local = (T) => ({
    box(u1, y1, v1, u2, y2, v2, c, m, p = 0, k = 1) {
      const a = T(u1, v1), b = T(u2, v2);
      B.box(Math.min(a[0], b[0]), y1, Math.min(a[1], b[1]), Math.max(a[0], b[0]), y2, Math.max(a[1], b[1]), c, m, p, k);
    },
    solid(u1, y1, v1, u2, y2, v2) { const a = T(u1, v1), b = T(u2, v2); solid(a[0], y1, a[1], b[0], y2, b[1]); },
    quad(a, b, c, d, col, m, p = 0, k = 1) {
      const w = q => { const t = T(q[0], q[2]); return [t[0], q[1], t[1]]; };
      B.quad(w(a), w(b), w(c), w(d), col, m, p, k);
    }
  });
  function lantern(x, y, z, s, rope = 0.5, reach = 8, power = 1, home = undefined) {
    B.cyl(x, z, [[y - 0.24 * s, 0.1 * s], [y - 0.13 * s, 0.21 * s], [y + 0.13 * s, 0.21 * s], [y + 0.24 * s, 0.1 * s]], 8, C.lamp, GLOW, 0.85);
    B.cyl(x, z, [[y + 0.23 * s, 0.12 * s], [y + 0.29 * s, 0.1 * s]], 6, C.brown, PLAIN);
    B.cyl(x, z, [[y - 0.29 * s, 0.1 * s], [y - 0.23 * s, 0.12 * s]], 6, C.brown, PLAIN);
    B.box(x - 0.01, y + 0.28 * s, z - 0.01, x + 0.01, y + rope * s, z + 0.01, C.brown, PLAIN);
    B.box(x - 0.02 * s, y - 0.5 * s, z - 0.02 * s, x + 0.02 * s, y - 0.28 * s, z + 0.02 * s, C.gold, PLAIN);
    glows.push([x, y, z, 1.7 * s, reach, power, home]);
  }
  // 沿 x 方向的小屋顶
  function ridgeRoof(x1, x2, z, y, hw, rise) {
    for (const s of [1, -1]) {
      B.quad([x1, y + rise, z], [x2, y + rise, z], [x2, y, z + s * hw], [x1, y, z + s * hw], C.tile, TILE);
      B.quad([x1, y + rise - 0.1, z], [x2, y + rise - 0.1, z], [x2, y - 0.1, z + s * hw], [x1, y - 0.1, z + s * hw], C.red, WOOD, 0, 0.8);
      B.quad([x1, y, z + s * hw], [x2, y, z + s * hw], [x2, y - 0.1, z + s * hw], [x1, y - 0.1, z + s * hw], C.dark, PLAIN);
    }
    B.box(x1 - 0.1, y + rise - 0.06, z - 0.12, x2 + 0.1, y + rise + 0.16, z + 0.12, C.dark, PLAIN);
    B.box(x1 - 0.22, y + rise + 0.05, z - 0.1, x1 + 0.12, y + rise + 0.36, z + 0.1, C.dark, PLAIN);
    B.box(x2 - 0.12, y + rise + 0.05, z - 0.1, x2 + 0.22, y + rise + 0.36, z + 0.1, C.dark, PLAIN);
  }
  // 四面坡屋檐：外圈 o（四角翘起 lift）到内圈 i
  function skirt(cx, cz, y0, o, y1, i, lift) {
    for (let f = 0; f < 4; f++) {
      const L = local(frame(cx, cz, f));
      for (const s of [1, -1]) {
        const a = [0, y0, o], b = [s * o, y0 + lift, o], c = [s * i, y1, i], d = [0, y1, i];
        L.quad(a, b, c, d, C.tile, TILE);
        const g = q => [q[0], q[1] - 0.13, q[2]];
        L.quad(g(a), g(b), g(c), g(d), C.red, WOOD, 0, 0.75);
        L.quad(a, b, g(b), g(a), C.dark, PLAIN);
      }
    }
  }
  function post(x, z, y1, y2, r, col, sides = 10) {
    B.cyl(x, z, [[y1, r], [y2, r]], sides, col, WOOD);
    solid(x - r, y1, z - r, x + r, y2, z + r);
  }

  // ================= 边界石栏和水巷 =================
  function parapet(x1, z1, x2, z2, off) {   // 一段沿边的石栏，下面直插海里
    const alongX = z1 === z2, len = alongX ? Math.abs(x2 - x1) : Math.abs(z2 - z1);
    const ax = Math.min(x1, x2), az = Math.min(z1, z2), n = Math.ceil(len / 4), W = 0.3;
    for (let i = 0; i < n; i++) {
      const s0 = i / n * len, s1 = (i + 1) / n * len;
      let top = -9;
      for (let k = 0; k <= 8; k++) for (const o of [-off, off]) {
        const s = lerp(s0, s1, k / 8);
        top = Math.max(top, alongX ? ground(ax + s, az + o) : ground(ax + o, az + s));
      }
      top += 0.95;
      const e0 = i === 0 ? W : 0, e1 = i === n - 1 ? W : 0;
      const q = alongX ? [ax + s0 - e0, az - W, ax + s1 + e1, az + W] : [ax - W, az + s0 - e0, ax + W, az + s1 + e1];
      B.box(q[0], -3, q[1], q[2], top, q[3], C.stone, STONE);
      B.box(q[0] - 0.05, top, q[1] - 0.05, q[2] + 0.05, top + 0.1, q[3] + 0.05, C.pale, STONE);
      solid(q[0], -3, q[1], q[2], top + 0.1, q[3]);
      const px = alongX ? ax + s0 : ax, pz = alongX ? az : az + s0;
      B.box(px - 0.27, top + 0.1, pz - 0.27, px + 0.27, top + 0.4, pz + 0.27, C.stone, STONE);
    }
  }
  const OUT = G.outline, CA = G.canal;
  for (let i = 0; i < OUT.length; i++) {
    const a = OUT[i], b = OUT[(i + 1) % OUT.length];
    if (a[0] === b[0]) {
      const z1 = Math.min(a[1], b[1]), z2 = Math.max(a[1], b[1]);
      if (z1 < CA.z1 && z2 > CA.z2) { parapet(a[0], z1, a[0], CA.z1, 1); parapet(a[0], CA.z2, a[0], z2, 1); }
      else parapet(a[0], z1, a[0], z2, 1);
    } else parapet(a[0], a[1], b[0], b[1], 1);
  }
  // 水巷两岸：石驳岸 + 矮石栏，只在桥头断开
  {
    let xs = [-102.3];
    for (const b of G.bridges.slice().sort((p, q) => p.x - q.x)) xs.push(b.x - b.half - b.rail, b.x + b.half + b.rail);
    xs.push(96.3);
    const y = G.QUAY;
    B.box(-102.3, -2.4, 35.95, 96.3, y + 0.03, 37.05, C.stone, STONE);
    B.box(-102.3, -2.4, 42.95, 96.3, y + 0.03, 44.05, C.stone, STONE);
    for (let i = 0; i < xs.length; i += 2) {
      const n = Math.ceil((xs[i + 1] - xs[i]) / 5);
      for (let k = 0; k < n; k++) {
        const a = lerp(xs[i], xs[i + 1], k / n), b = lerp(xs[i], xs[i + 1], (k + 1) / n);
        for (const z of [35.55, 44.05]) {
          B.box(a, y - 0.3, z, b, y + 0.75, z + 0.4, C.pale, STONE);
          B.box(a, y + 0.75, z - 0.04, b, y + 0.85, z + 0.44, C.stone, STONE);
          B.box(a - 0.02, y, z - 0.06, a + 0.3, y + 1.05, z + 0.46, C.stone, STONE);
          solid(a, y - 0.3, z, b, y + 0.85, z + 0.4);
        }
      }
    }
  }
  // 石拱桥
  for (const b of G.bridges) {
    const x1 = b.x - b.half - b.rail, x2 = b.x + b.half + b.rail, mid = G.QUAY + b.rise - 0.45;
    const under = z => { const t = (z - 40) / 2.8; return Math.abs(t) < 1 ? -0.2 + (mid + 0.2) * Math.sqrt(1 - t * t) : -2; };
    for (let z = b.z1; z < b.z2 - 1e-6; z += 0.25) {
      const w = z + 0.25, ya = G.deck(b, z) + 0.02, yb = G.deck(b, w) + 0.02, ua = under(z), ub = under(w);
      B.quad([x1, ya, z], [x1, yb, w], [x2, yb, w], [x2, ya, z], C.pale, STONE);
      for (const x of [x1, x2]) B.quad([x, ua, z], [x, ub, w], [x, yb, w], [x, ya, z], C.stone, STONE);
      if (ua > -1.9 || ub > -1.9) B.quad([x1, ua, z], [x1, ub, w], [x2, ub, w], [x2, ua, z], C.stone, STONE, 0, 0.7);
    }
    for (let z = b.z1; z < b.z2; z++) {
      const h0 = G.deck(b, z), h1 = G.deck(b, z + 1), hm = G.deck(b, z + 0.5);
      const lo = Math.min(h0, h1) - 0.35, hi = Math.max(h0, h1, hm) + 0.8;
      for (const x of [x1, x2 - b.rail]) {
        B.box(x, lo, z, x + b.rail, hi, z + 1, C.pale, STONE);
        solid(x, lo, z, x + b.rail, hi, z + 1);
        if ((z - b.z1) % 2 === 0) B.box(x - 0.03, lo, z - 0.01, x + b.rail + 0.03, hi + 0.22, z + 0.28, C.stone, STONE);
      }
    }
  }

  // ================= 房子：每一间都能进 =================
  function windowAt(L, u, w, y0, y1, vOut, vIn) {
    const a = Math.min(vOut, vIn), b = Math.max(vOut, vIn), n = 3;
    L.box(u - w / 2, y0, a - 0.03, u + w / 2, y1, b + 0.03, C.paper, GLOW, 0.3);
    const bar = (u1, ya, u2, yb) => L.box(u1, ya, a - 0.07, u2, yb, b + 0.07, C.brown, WOOD);
    bar(u - w / 2 - 0.08, y0 - 0.08, u + w / 2 + 0.08, y0); bar(u - w / 2 - 0.08, y1, u + w / 2 + 0.08, y1 + 0.08);
    bar(u - w / 2 - 0.08, y0, u - w / 2, y1); bar(u + w / 2, y0, u + w / 2 + 0.08, y1);
    for (let i = 1; i <= n; i++) { const q = u - w / 2 + w * i / (n + 1); bar(q - 0.018, y0, q + 0.018, y1); }
    const m = lerp(y0, y1, 0.62); bar(u - w / 2, m - 0.018, u + w / 2, m + 0.018);
  }

  function house(h) {
    const T = frame(h.cx, h.cz, h.f), L = local(T), b = h.h, W = h.w / 2, V = h.d / 2, t = 0.3;
    const tall = h.kind === 2, H = tall ? 5.5 : 3.0, sl = 0.55, base = b - 1.5;
    const dw = h.kind === 1 ? 4.2 : 1.7, dh = h.kind === 1 ? 2.45 : 2.35, u0 = h.doorU;
    const R = b + H + sl * V, top = b + H - 0.12;
    const tone = 0.94 + rnd() * 0.08;

    // 前后墙
    const segs = [[-W + t, u0 - dw / 2], [u0 + dw / 2, W - t]];
    for (const s of segs) {
      if (s[1] - s[0] < 0.05) continue;
      L.box(s[0], base, V - t, s[1], top, V, C.wall, PLASTER, 0, tone);
      L.box(s[0], base, V - 0.1, s[1], b + 0.42, V + 0.05, C.stone, STONE);
      L.box(s[0], b, V - t - 0.02, s[1], top, V - t, C.inwall, INNER);
      L.solid(s[0], base, V - t, s[1], b + H, V + 0.05);
    }
    L.box(u0 - dw / 2, b + dh, V - t, u0 + dw / 2, top, V, C.wall, PLASTER, 0, tone);
    L.box(u0 - dw / 2, b + dh, V - t - 0.02, u0 + dw / 2, top, V - t, C.inwall, INNER);
    L.box(-W + t, base, -V, W - t, top, -V + t, C.wall, PLASTER, 0, tone);
    L.box(-W + t, base, -V - 0.05, W - t, b + 0.42, -V + 0.1, C.stone, STONE);
    L.box(-W + t, b, -V + t, W - t, top, -V + t + 0.02, C.inwall, INNER);
    L.solid(-W, base, -V - 0.05, W, b + H, -V + t);

    // 两侧山墙
    const ry = v => R - sl * Math.abs(v);
    for (const s of [1, -1]) {
      const u1 = s > 0 ? W - t : -W, u2 = s > 0 ? W : -W + t;
      if (h.kind === 0) {              // 一级级跌落的马头墙
        const e = V + 0.4, c1 = 0.36 * V, c2 = 0.72 * V;
        for (const q of [[-c1, c1, R + 0.55], [c1, c2, ry(c1) + 0.5], [-c2, -c1, ry(c1) + 0.5], [c2, e, ry(c2) + 0.5], [-e, -c2, ry(c2) + 0.5]]) {
          L.box(u1, base, q[0], u2, q[2], q[1], C.wall, PLASTER, 0, tone);
          L.box(u1 - 0.14, q[2], q[0] - 0.1, u2 + 0.14, q[2] + 0.12, q[1] + 0.1, C.dark, PLAIN);
          L.box(u1 + 0.02, q[2] + 0.12, q[0] - 0.02, u2 - 0.02, q[2] + 0.27, q[1] + 0.02, C.dark, PLAIN, 0, 0.85);
        }
        L.solid(u1, base, -e, u2, b + H, e);
      } else {
        L.box(u1, base, -V, u2, top, V, C.wall, PLASTER, 0, tone);
        for (const u of [u1, u2]) L.quad([u, top, -V], [u, top, V], [u, R - 0.19, 0], [u, R - 0.19, 0], C.wall, PLASTER, 0, tone);
        L.solid(u1, base, -V - 0.05, u2, b + H, V + 0.05);
      }
      const ui = s > 0 ? W - t - 0.02 : -W + t;
      L.box(ui, b, -V + t, ui + 0.02, top, V - t, C.inwall, INNER);
      const uo = s > 0 ? W - 0.1 : -W - 0.05;
      L.box(uo, base, -V, uo + 0.15, b + 0.42, V, C.stone, STONE);
    }

    // 屋顶：前后两坡，微微下凹
    const E = V + 0.75, over = h.kind === 0 ? -0.05 : 0.5, U = W + over;
    const yv = v => R - sl * v - 0.16 * Math.sin(Math.PI * v / E), cut = [0, 0.3 * E, 0.62 * E, E];
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) {
      const v1 = cut[i], v2 = cut[i + 1], y1 = yv(v1), y2 = yv(v2), th = 0.14;
      L.quad([-U, y1, s * v1], [U, y1, s * v1], [U, y2, s * v2], [-U, y2, s * v2], C.tile, TILE);
      L.quad([-U, y1 - th, s * v1], [U, y1 - th, s * v1], [U, y2 - th, s * v2], [-U, y2 - th, s * v2], C.brown, INNER);
      for (const u of [-U, U]) L.quad([u, y1, s * v1], [u, y2, s * v2], [u, y2 - th, s * v2], [u, y1 - th, s * v1], C.brown, WOOD);
      if (i === 2) L.quad([-U, y2, s * v2], [U, y2, s * v2], [U, y2 - th, s * v2], [-U, y2 - th, s * v2], C.dark, PLAIN);
    }
    L.box(-U, R - 0.08, -0.16, U, R + 0.2, 0.16, C.dark, PLAIN);
    if (h.kind !== 0) for (const s of [1, -1]) L.box(s * U - 0.18, R + 0.05, -0.12, s * U + 0.18, R + 0.45, 0.12, C.dark, PLAIN);

    // 地板、门槛、门框
    L.box(-W + t, b - 0.3, -V + t, W - t, b + 0.03, V - t, C.infloor, INNER);
    L.box(u0 - dw / 2, b - 0.3, V - t, u0 + dw / 2, b + 0.03, V + 0.35, C.pale, STONE);
    const j = 0.13;
    L.box(u0 - dw / 2 - j, b, V - t - 0.05, u0 - dw / 2, b + dh + 0.2, V + 0.09, C.brown, WOOD);
    L.box(u0 + dw / 2, b, V - t - 0.05, u0 + dw / 2 + j, b + dh + 0.2, V + 0.09, C.brown, WOOD);
    L.box(u0 - dw / 2, b + dh, V - t - 0.05, u0 + dw / 2, b + dh + 0.2, V + 0.09, C.brown, WOOD);

    // 门扇向外敞开，贴着墙
    if (h.kind !== 1) for (const s of [1, -1]) {
      const a = u0 + s * (dw / 2 + j), c = a + s * 0.76;
      L.box(Math.min(a, c), b + 0.06, V + 0.05, Math.max(a, c), b + dh - 0.04, V + 0.11, C.red, WOOD);
      const m = (a + c) / 2, y = b + 1.5, r = 0.2, z = V + 0.12;
      L.quad([m, y - r, z], [m + r, y, z], [m, y + r, z], [m - r, y, z], C.gold, PLAIN);
    }
    // 前窗、后窗
    for (const s of segs) {
      const right = s[0] > u0, a = right ? s[0] + (h.kind === 1 ? 0.35 : 1.1) : s[0] + 0.3, c = right ? s[1] - 0.3 : s[1] - (h.kind === 1 ? 0.35 : 1.1);
      if (c - a >= 0.8) windowAt(L, (a + c) / 2, Math.min(1.4, c - a), b + 1.0, b + 2.1, V, V - t);
    }
    for (const u of [-W * 0.45, W * 0.45]) windowAt(L, u, 1.1, b + 1.35, b + 2.2, -V, -V + t);

    if (tall) {                       // 二楼：木楼面、一排花窗、腰檐
      L.box(-W + t, b + 2.95, -V + t, W - t, b + 3.1, V - t, C.brown, INNER);
      L.box(-W + 0.04, b + 3.25, V, W - 0.04, top - 0.1, V + 0.08, C.wood, WOOD);
      const n = 3, ww = 1.5;
      for (let i = 0; i < n; i++) windowAt(L, (i - 1) * (h.w - 1.4) / n, ww, b + 3.75, b + 4.85, V + 0.08, V - 0.1);
      L.quad([-W - 0.3, b + 3.3, V + 0.04], [W + 0.3, b + 3.3, V + 0.04], [W + 0.3, b + 2.75, V + 1.05], [-W - 0.3, b + 2.75, V + 1.05], C.tile, TILE);
      L.quad([-W - 0.3, b + 3.18, V + 0.04], [W + 0.3, b + 3.18, V + 0.04], [W + 0.3, b + 2.63, V + 1.05], [-W - 0.3, b + 2.63, V + 1.05], C.brown, WOOD);
      L.quad([-W - 0.3, b + 2.75, V + 1.05], [W + 0.3, b + 2.75, V + 1.05], [W + 0.3, b + 2.63, V + 1.05], [-W - 0.3, b + 2.63, V + 1.05], C.dark, PLAIN);
    }
    // 门口两盏灯笼
    for (const s of [1, -1]) { const p = T(u0 + s * (dw / 2 + 0.5), V + 0.5); lantern(p[0], b + 2.3, p[1], 0.9, tall ? 0.7 : 0.33, 7, 0.8, h.id); }

    // 屋里的家什
    const item = (u1, y1, v1, u2, y2, v2, c, k = 1) => { L.box(u1, b + y1, v1, u2, b + y2, v2, c, INNER, 0, k); L.solid(u1, b, v1, u2, b + y2, v2); };
    if (h.kind === 1) {
      item(-2.0, 0, V - 1.15, 0.3, 0.9, V - 0.5, C.wood);
      const goods = [[0.85, 0.35, 0.15], [0.9, 0.7, 0.25], [0.5, 0.6, 0.3], [0.75, 0.5, 0.3]];
      for (let i = 0; i < 4; i++) L.box(-1.85 + i * 0.52, b + 0.9, V - 1.02, -1.45 + i * 0.52, b + 1.05 + rnd() * 0.12, V - 0.62, goods[i], INNER);
      item(-W + t + 0.1, 0, -V + t + 0.02, W - t - 0.1, 2.0, -V + t + 0.42, C.brown);
      for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) {
        const u = -W + 0.75 + i * (h.w - 1.5) / 8, g = goods[Math.floor(rnd() * 4)];
        L.box(u - 0.17, b + 0.3 + r * 0.58, -V + t + 0.42, u + 0.17, b + 0.55 + r * 0.58 + rnd() * 0.15, -V + t + 0.5, g, INNER);
      }
      L.box(-1.4, b + 2.48, V + 0.08, 1.4, b + 2.64, V + 0.13, C.gold, PLAIN);
      const p = T(1.6, 0); lantern(p[0], b + 2.45, p[1], 0.8, 2.8, 7, 1.1, h.id);
    } else {
      const side = u0 > 0 ? -1 : 1, m = side * 1.95;       // 桌子放在门的另一侧
      item(m - 0.65, 0, -0.1, m + 0.65, 0.76, 0.75, C.wood);
      for (const s of [1, -1]) item(m + s * 1.0 - 0.18, 0, 0.14, m + s * 1.0 + 0.18, 0.44, 0.5, C.brown);
      L.box(m - 0.08, b + 0.76, 0.24, m + 0.08, b + 1.06, 0.4, C.paper, GLOW, 0.8);
      const g = T(m, 0.32); glows.push([g[0], b + 0.95, g[1], 1.5, 7, 1.1, h.id]);
      item(-W + t + 0.02, 0, -V + t + 0.02, -W + t + 2.1, 0.48, -V + t + 1.4, C.wood);            // 床
      L.box(-W + t + 0.06, b + 0.48, -V + t + 0.06, -W + t + 2.05, b + 0.6, -V + t + 1.36, [[0.62, 0.25, 0.22], [0.28, 0.40, 0.52], [0.45, 0.52, 0.34]][h.id % 3], INNER);
      L.box(-W + t + 0.1, b + 0.6, -V + t + 0.2, -W + t + 0.5, b + 0.72, -V + t + 1.2, C.wall, INNER);
      item(W - t - 1.8, 0, -V + t + 0.02, W - t - 0.05, 1.8, -V + t + 0.45, C.brown);              // 柜子
      const k = -side * (W - t - 0.65);
      item(k - 0.6, 0, V - t - 0.8, k + 0.6, 0.82, V - t - 0.03, C.stone);                         // 灶
      L.box(k - 0.25, b + 0.82, V - t - 0.65, k + 0.25, b + 0.94, V - t - 0.18, C.dark, INNER);
    }
    // 门外的水缸
    if (rnd() < 0.6) {
      const s = rnd() < 0.5 ? 1 : -1, u = s * (W - 0.7);
      if (Math.abs(u - u0) > dw / 2 + 1.25) {
        const p = T(u, V + 0.5), r = 0.34;
        B.cyl(p[0], p[1], [[b - 0.3, r * 0.7], [b + 0.35, r], [b + 0.7, r * 0.86]], 10, C.brown, STONE);
        solid(p[0] - r, b - 0.3, p[1] - r, p[0] + r, b + 0.7, p[1] + r);
      }
    }
  }
  for (const h of G.houses) house(h);

  // ================= 南街：牌坊、过街灯 =================
  (function gate() {
    const g = G.QUAY, z = G.places.gate.z;
    for (const s of [1, -1]) {
      for (const q of [[3.0, 5.6], [5.6, 4.2]]) {
        const x = s * q[0];
        B.box(x - 0.24, g - 0.3, z - 0.24, x + 0.24, g + q[1], z + 0.24, C.pale, STONE);
        B.box(x - 0.42, g - 0.3, z - 0.55, x + 0.42, g + 0.8, z + 0.55, C.stone, STONE);
        solid(x - 0.42, g - 0.3, z - 0.55, x + 0.42, g + 0.8, z + 0.55);
        solid(x - 0.24, g - 0.3, z - 0.24, x + 0.24, g + q[1], z + 0.24);
      }
      const a = s > 0 ? 3.0 : -5.6, b = s > 0 ? 5.6 : -3.0;
      B.box(a, g + 3.2, z - 0.16, b, g + 3.5, z + 0.16, C.red, WOOD); B.box(a, g + 3.85, z - 0.16, b, g + 4.1, z + 0.16, C.red, WOOD);
      ridgeRoof(a - (s > 0 ? -0.1 : 0.6), b + (s > 0 ? 0.6 : -0.1), z, g + 4.2, 0.85, 0.55);
    }
    B.box(-3, g + 4.0, z - 0.18, 3, g + 4.35, z + 0.18, C.red, WOOD); B.box(-3, g + 5.2, z - 0.18, 3, g + 5.55, z + 0.18, C.red, WOOD);
    B.box(-1.3, g + 4.35, z - 0.12, 1.3, g + 5.2, z + 0.12, C.gold, PLAIN); B.box(-1.18, g + 4.45, z - 0.15, 1.18, g + 5.1, z + 0.15, [0.10, 0.24, 0.33], PLAIN);
    for (const x of [-0.6, 0, 0.6]) for (const s of [1, -1])   // 匾上三片金叶
      B.quad([x, g + 4.55, z + s * 0.16], [x + 0.2, g + 4.85, z + s * 0.16], [x, g + 5.0, z + s * 0.16], [x - 0.2, g + 4.85, z + s * 0.16], C.gold, PLAIN);
    ridgeRoof(-3.7, 3.7, z, g + 5.65, 1.15, 0.8);
    for (const x of [-2, 2]) lantern(x, g + 3.6, z, 1.15, 0.5, 9, 1.2);
  })();
  (function strings() {
    const south = G.houses.filter(h => h.cz > 47 && Math.abs(h.cx) < 9 && (h.f === 1 || h.f === 3));
    for (const h of south) {
      if (h.f !== 1) continue;
      const o = south.find(q => q.f === 3 && Math.abs(q.cz - h.cz) < q.w / 2 - 0.6);
      if (!o) continue;
      const z = h.cz, y = x => G.QUAY + 4.6 - 0.75 * (1 - (x / 6.6) * (x / 6.6)), n = 12;
      for (let i = 0; i < n; i++) {
        const a = lerp(-6.6, 6.6, i / n), b = lerp(-6.6, 6.6, (i + 1) / n);
        B.limb([a, y(a), z], [b, y(b), z], 0.018, 0.018, 4, C.brown, PLAIN);
      }
      for (const x of [-2.6, -1.3, 0, 1.3, 2.6]) lantern(x, y(x) - 0.45, z, 0.9, 0.5, 6, 0.7);
    }
  })();

  // ================= 放零碎东西前先看有没有空 =================
  const used = [];
  const KEEP = [[-9, 74, 9, 83],[-18, -56, 18, -50], [-99, -17, -67, 29], [-92, -72, -69, -29], [50, -86, 66, -68], [81, -10, 93, 2], [-7, -120, 7, -106]];
  function clearSpot(x, z, r, roadGap) {
    if (z > 32 - r && z < 48 + r) return false;
    if (G.roadDist(x, z) < r + roadGap) return false;
    const m = r + 0.9;
    if (!G.inside(x - m, z - m) || !G.inside(x + m, z - m) || !G.inside(x - m, z + m) || !G.inside(x + m, z + m)) return false;
    for (const k of KEEP) if (x + r > k[0] && x - r < k[2] && z + r > k[1] && z - r < k[3]) return false;
    for (const h of G.houses) {
      if (Math.abs(x - h.cx) < h.hx + m && Math.abs(z - h.cz) < h.hz + m) return false;
      const d = h.door, along = h.f === 1 || h.f === 3;        // 门前留路
      const u = along ? z - d[1] : x - d[0], v = along ? (x - d[0]) * (h.f === 1 ? 1 : -1) : (z - d[1]) * (h.f === 0 ? 1 : -1);
      if (Math.abs(u) < 1.5 + r + (h.kind === 1 ? 1.2 : 0) && v > -0.5 && v < 7) return false;
    }
    for (const o of used) if (Math.hypot(x - o[0], z - o[1]) < r + o[2] + 0.9) return false;
    return true;
  }
  const claim = (x, z, r) => used.push([x, z, r]);

  // ================= 广场：井、摊子 =================
  function stall(x, z, f, cloth) {
    const L = local(frame(x, z, f)), g = ground(x, z), T = frame(x, z, f);
    for (const u of [-1.3, 1.3]) for (const v of [-0.8, 0.8]) { const p = T(u, v); post(p[0], p[1], g - 0.4, g + 2.5, 0.055, C.brown, 6); }
    L.box(-1.2, g - 0.4, 0.05, 1.2, g + 0.85, 0.7, C.wood, WOOD); L.solid(-1.2, g - 0.4, 0.05, 1.2, g + 0.85, 0.7);
    L.quad([-1.55, g + 2.85, -0.1], [1.55, g + 2.85, -0.1], [1.55, g + 2.25, 1.35], [-1.55, g + 2.25, 1.35], cloth, PLAIN);
    L.quad([-1.55, g + 2.85, -0.1], [1.55, g + 2.85, -0.1], [1.55, g + 2.35, -1.1], [-1.55, g + 2.35, -1.1], cloth, PLAIN);
    const col = [[0.88, 0.45, 0.14], [0.78, 0.18, 0.14], [0.93, 0.75, 0.3], [0.46, 0.58, 0.25]];
    for (let i = 0; i < 12; i++) {
      const p = T(-1.0 + (i % 6) * 0.4, i < 6 ? 0.24 : 0.52);
      B.ball(p[0], g + 0.93, p[1], 0.13, 0.1, 0.13, 6, 4, col[(i >> 1) % 4], PLAIN);
    }
    claim(x, z, 1.7);
  }
  stall(-7.6, 11.6, 1, [0.80, 0.30, 0.20]); stall(-7.6, 25.6, 1, [0.90, 0.72, 0.38]); stall(7.8, 26, 3, [0.32, 0.46, 0.52]);
  (function well() {
    const x = 7.6, z = 11.6, g = ground(x, z);
    B.cyl(x, z, [[g - 0.4, 0.85], [g + 0.7, 0.8]], 12, C.pale, STONE);
    B.cyl(x, z, [[g + 0.7, 0.58], [g + 0.71, 0.58]], 12, [0.05, 0.09, 0.1], PLAIN);
    G.roundSolid(x, z, 0.85, g - 0.4, g + 0.7);
    for (const s of [1, -1]) post(x + s * 1.05, z, g - 0.4, g + 2.5, 0.08, C.brown, 6);
    B.limb([x - 1.05, g + 1.9, z], [x + 1.05, g + 1.9, z], 0.07, 0.07, 6, C.wood, WOOD);
    ridgeRoof(x - 1.5, x + 1.5, z, g + 2.45, 0.9, 0.55);
    claim(x, z, 1.5);
  })();

  // ================= 月洞门 =================
  (function moon() {
    const z = -53, b = ground(0, z), t = 0.22, cy = b + 1.35, r = 1.65, top = b + 3.7;
    const half = y => { const q = r * r - (y - cy) * (y - cy); return q > 0 ? Math.sqrt(q) : 0; };
    for (const s of [1, -1]) {
      const a = s > 0 ? 1.7 : -16, c = s > 0 ? 16 : -1.7;
      B.box(a, b - 1.2, z - t, c, top, z + t, C.wall, PLASTER);
      B.box(a, b - 1.2, z - t - 0.05, c, b + 0.4, z + t + 0.05, C.stone, STONE);
      solid(a, b - 1.2, z - t - 0.05, c, top, z + t + 0.05);
      const n = 34;
      for (let i = 0; i < n; i++) {
        const y1 = lerp(b - 0.25, top, i / n), y2 = lerp(b - 0.25, top, (i + 1) / n);
        for (const q of [z - t, z + t]) B.quad([s * half(y1), y1, q], [s * 1.7, y1, q], [s * 1.7, y2, q], [s * half(y2), y2, q], C.wall, PLASTER);
      }
      for (let k = 0; k < 7; k++) {                 // 门洞两边的弧形，用一层层方块贴合
        const y = k * 0.3;
        solid(s * (half(b + y) + half(b + y + 0.3)) / 2, b + y, z - t - 0.05, s * 1.7, b + y + 0.3, z + t + 0.05);
      }
    }
    for (let i = 0; i < 40; i++) {                  // 石圈
      const a = i / 40 * 6.28319, c = (i + 1) / 40 * 6.28319, P = (g, q, w) => [Math.cos(g) * q, cy + Math.sin(g) * q, z + w];
      if (cy + Math.sin(a) * r < b - 0.3 && cy + Math.sin(c) * r < b - 0.3) continue;
      B.quad(P(a, r, -t - 0.06), P(c, r, -t - 0.06), P(c, r, t + 0.06), P(a, r, t + 0.06), C.stone, STONE);
      for (const w of [-t - 0.06, t + 0.06]) B.quad(P(a, r, w), P(c, r, w), P(c, r + 0.16, w), P(a, r + 0.16, w), C.stone, STONE);
    }
    ridgeRoof(-16.2, 16.2, z, top, 0.55, 0.32);
    for (const x of [-9, -5, 5, 9]) {               // 花窗（只是透亮，不能过人）
      B.box(x - 0.6, b + 1.3, z - t - 0.03, x + 0.6, b + 2.3, z + t + 0.03, C.dark, PLAIN);
      for (let i = 0; i < 4; i++) for (const s of [1, -1]) B.quad([x - 0.5 + i * 0.25, b + 1.4, z + s * (t + 0.04)], [x - 0.42 + i * 0.25, b + 1.4, z + s * (t + 0.04)],
        [x - 0.17 + i * 0.25, b + 2.2, z + s * (t + 0.04)], [x - 0.25 + i * 0.25, b + 2.2, z + s * (t + 0.04)], C.pale, PLAIN);
    }
    for (const s of [1, -1]) lantern(s * 2.3, b + 2.6, z + 0.55, 1.1);
    for (const s of [1, -1]) B.box(s * 2.3 - 0.02, b + 3.1, z + 0.2, s * 2.3 + 0.02, b + 3.16, z + 0.57, C.brown, WOOD);
  })();

  // ================= 山顶的大银杏 =================
  const GOLD1 = [0.90, 0.60, 0.11], GOLD2 = [1.0, 0.83, 0.28];
  (function bigTree() {
    const x = 0, z = -72, g = ground(x, z);
    B.cyl(x, z, [[g - 0.6, 3.15], [g + 0.35, 2.75], [g + 1.4, 2.35], [g + 4, 2.05], [g + 8, 1.75], [g + 12, 1.35], [g + 17, 0.8], [g + 22, 0.3]], 14, C.bark, BARK, 0, 1, 0.07);
    G.roundSolid(x, z, 2.8, g - 0.6, g + 1.4);
    G.roundSolid(x, z, 2.3, g + 1.4, g + 12);
    const tops = [];
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + 0.3; tops.push([Math.cos(a) * 8.6, 17 + Math.sin(i * 2.3) * 1.2, Math.sin(a) * 8.6, 5.3, 3.9]); }
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + 0.9; tops.push([Math.cos(a) * 5, 22.5 + Math.sin(i * 1.7), Math.sin(a) * 5, 5.0, 3.9]); }
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + 0.1; tops.push([Math.cos(a) * 12.4, 13.6 + Math.sin(i * 3.1) * 0.8, Math.sin(a) * 12.4, 3.7, 2.5]); }
    tops.push([0, 27, 0, 4.4, 3.6], [0, 19, 0, 6, 4]);
    for (const q of tops) {
      B.leaves(x + q[0], g + q[1], z + q[2], q[3], q[4], q[3], 340, 0.62, GOLD1, GOLD2, rnd, 0.6);
      const l = Math.hypot(q[0], q[2]);
      if (l > 1) {
        const y0 = g + 6 + (q[1] - 12) * 0.45;
        const m = [x + q[0] * 0.45, lerp(y0, g + q[1], 0.45) + 0.5, z + q[2] * 0.45];
        B.limb([x + q[0] / l * 0.6, y0, z + q[2] / l * 0.6], m, 0.75, 0.42, 7, C.bark, BARK);
        B.limb(m, [x + q[0] * 0.95, g + q[1], z + q[2] * 0.95], 0.42, 0.14, 7, C.bark, BARK);
      }
    }
    for (let i = 0; i < 46; i++) {                  // 枝上垂下的红绳和木牌
      const a = rnd() * 6.283, l = 4 + rnd() * 8, X = x + Math.cos(a) * l, Z = z + Math.sin(a) * l, y = g + 4.2 + rnd() * 3, up = g + 13;
      B.box(X - 0.008, y, Z - 0.008, X + 0.008, up, Z + 0.008, C.red, PLAIN);
      B.box(X - 0.09, y - 0.32, Z - 0.012, X + 0.09, y, Z + 0.012, i % 3 ? C.red : C.gold, PLAIN);
    }
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * 6.283 + 0.2, l = 6.5 + (i % 3) * 1.4, X = x + Math.cos(a) * l, Z = z + Math.sin(a) * l, y = g + 4.4 + (i % 4) * 0.7;
      B.box(X - 0.01, y, Z - 0.01, X + 0.01, g + 13, Z + 0.01, C.brown, PLAIN);
      lantern(X, y, Z, 1.3, 0.5, 10, 1.4);
    }
    for (const sx of [1, -1]) for (const sz of [1, -1]) {   // 四条石凳
      const X = sx * 5.2, Z = z + sz * 5.2, q = ground(X, Z);
      B.box(X - 1, q - 0.3, Z - 0.25, X + 1, q + 0.46, Z + 0.25, C.pale, STONE); solid(X - 1, q - 0.3, Z - 0.25, X + 1, q + 0.46, Z + 0.25);
      claim(X, Z, 1.1);
    }
    claim(x, z, 13.5);
  })();
  function stoneLamp(x, z) {
    const g = ground(x, z);
    B.box(x - 0.28, g - 0.3, z - 0.28, x + 0.28, g + 0.25, z + 0.28, C.stone, STONE);
    B.box(x - 0.13, g + 0.25, z - 0.13, x + 0.13, g + 0.95, z + 0.13, C.pale, STONE);
    B.box(x - 0.2, g + 0.95, z - 0.2, x + 0.2, g + 1.32, z + 0.2, C.paper, GLOW, 0.75);
    B.cyl(x, z, [[g + 1.32, 0.42], [g + 1.42, 0.36], [g + 1.66, 0.05]], 4, C.stone, STONE);
    solid(x - 0.28, g - 0.3, z - 0.28, x + 0.28, g + 1.66, z + 0.28);
    glows.push([x, g + 1.14, z, 1.6, 7, 0.9]); claim(x, z, 0.35);
  }
  for (const z of [-56.5, -60.5]) for (const s of [1, -1]) stoneLamp(s * 3.9, z);
  for (const z of [-85, -91, -97, -103]) for (const s of [1, -1]) stoneLamp(s * 2.3, z);

  // ================= 塔、亭 =================
  (function pagoda() {
    const x = 58, z = -78, b = ground(x, z), S = 3.4, t = 0.3;
    for (let f = 0; f < 4; f++) {
      const L = local(frame(x, z, f));
      for (const s of [[-S, -0.95], [0.95, S]]) {
        L.box(s[0], b - 1, S - t, s[1], b + 3.3, S, C.red, WOOD, 0, 1.05);
        L.box(s[0], b - 1, S - 0.1, s[1], b + 0.4, S + 0.05, C.stone, STONE);
        L.solid(s[0], b - 1, S - t, s[1], b + 3.3, S + 0.05);
      }
      L.box(-0.95, b + 2.4, S - t, 0.95, b + 3.3, S, C.red, WOOD);
    }
    B.box(x - S + t, b - 0.3, z - S + t, x + S - t, b + 0.03, z + S - t, C.pale, STONE);
    B.box(x - 0.6, b - 0.3, z - 0.6, x + 0.6, b + 0.95, z + 0.6, C.pale, STONE); solid(x - 0.6, b - 0.3, z - 0.6, x + 0.6, b + 0.95, z + 0.6);
    B.ball(x, b + 1.3, z, 0.34, 0.34, 0.34, 10, 8, C.paper, GLOW, 1); glows.push([x, b + 1.3, z, 3, 8, 1.3]);
    let y = b + 3.15, half = S;
    for (let i = 0; i < 6; i++) {
      const next = half - 0.42, tall = 2.5 - i * 0.16;
      skirt(x, z, y - 0.15, half + 1.25, y + 0.75, next - 0.1, 0.45);
      if (i < 5) {
        B.box(x - next, y, z - next, x + next, y + 0.75 + tall, z + next, C.red, WOOD);
        for (let f = 0; f < 4; f++) {
          const T = frame(x, z, f), L = local(T);
          L.box(-next * 0.5, y + 1.15, next, next * 0.5, y + 0.45 + tall, next + 0.05, C.paper, GLOW, 0.4);
          for (const u of [-0.5, -0.17, 0.17, 0.5]) L.box(next * u - 0.05, y + 1.1, next, next * u + 0.05, y + 0.5 + tall, next + 0.09, C.brown, WOOD);
          const p = T(half + 0.95, half + 0.95); lantern(p[0], y - 0.35, p[1], 0.75, 0.5, 6, 0.8);
        }
        y += 0.75 + tall; half = next;
      } else {
        B.cyl(x, z, [[y + 0.6, next], [y + 1.7, 0.35], [y + 2.1, 0.42], [y + 2.3, 0.2], [y + 4.6, 0.03]], 8, C.gold, PLAIN);
      }
    }
  })();
  function pavilion(x, z, f, core) {
    const T = frame(x, z, f), L = local(T), b = ground(x, z), P = 2.1;
    B.box(x - 2.7, b - 0.6, z - 2.7, x + 2.7, b + 0.03, z + 2.7, C.pale, STONE);
    for (const u of [-P, P]) for (const v of [-P, P]) { const p = T(u, v); post(p[0], p[1], b - 0.3, b + 3.1, 0.15, C.red); }
    for (const q of [[-P - 0.22, -1.95, -P + 0.2, 1.95], [P - 0.2, -1.95, P + 0.22, 1.95], [-1.95, -P - 0.22, 1.95, -P + 0.2]]) {
      L.box(q[0], b - 0.1, q[1], q[2], b + 0.46, q[3], C.wood, WOOD); L.solid(q[0], b - 0.1, q[1], q[2], b + 0.46, q[3]);
    }
    for (const q of [[-P - 0.22, -1.95, -P - 0.12, 1.95], [P + 0.12, -1.95, P + 0.22, 1.95], [-1.95, -P - 0.22, 1.95, -P - 0.12]]) {
      L.box(q[0], b + 0.46, q[1], q[2], b + 0.95, q[3], C.red, WOOD); L.solid(q[0], b + 0.46, q[1], q[2], b + 0.95, q[3]);
    }
    for (let k = 0; k < 4; k++) local(frame(x, z, k)).box(-P, b + 2.7, P - 0.1, P, b + 2.95, P + 0.1, C.red, WOOD);
    skirt(x, z, b + 2.85, 3.4, b + 3.75, 1.5, 0.5); skirt(x, z, b + 3.75, 1.5, b + 5.2, 0.06, 0);
    B.ball(x, b + 5.35, z, 0.2, 0.3, 0.2, 8, 6, C.gold, PLAIN);
    if (core === 'bell') {
      B.cyl(x, z, [[b + 0.75, 0.62], [b + 1.1, 0.54], [b + 1.9, 0.47], [b + 2.15, 0.25]], 14, [0.45, 0.42, 0.26], PLAIN);
      B.box(x - 0.04, b + 2.1, z - 0.04, x + 0.04, b + 4.4, z + 0.04, C.brown, WOOD);
      G.roundSolid(x, z, 0.62, b + 0.75, b + 2.15);
    } else {
      B.cyl(x, z, [[b, 0.25], [b + 0.68, 0.22], [b + 0.69, 0.6], [b + 0.8, 0.6]], 12, C.pale, STONE);
      G.roundSolid(x, z, 0.6, b, b + 0.8);
    }
    for (const u of [-1.5, 1.5]) { const p = T(u, 2.75); lantern(p[0], b + 2.4, p[1], 0.9, 0.72); }
    claim(x, z, 4);
  }
  pavilion(G.places.seaPavilion.x, G.places.seaPavilion.z, 3, 'table');
  pavilion(G.places.bell.x, G.places.bell.z, 0, 'bell');

  // ================= 码头：船、货物、灯 =================
  function crate(x, z, s) {
    const g = ground(x, z);
    B.box(x - s, g - 0.2, z - s, x + s, g + s * 2, z + s, C.wood, WOOD);
    for (const q of [-1, 1]) { B.box(x - s - 0.03, g + s - q * s * 0.8 - 0.05, z - s - 0.03, x + s + 0.03, g + s - q * s * 0.8 + 0.05, z + s + 0.03, C.brown, WOOD); }
    solid(x - s, g - 0.2, z - s, x + s, g + s * 2, z + s); claim(x, z, s * 1.4);
  }
  for (const q of [[-13, 89.8, 0.5], [-14.2, 90.4, 0.42], [-30, 90, 0.5], [12, 89.9, 0.55], [13.3, 90.3, 0.42], [22, 89.8, 0.5], [3.1, 112.8, 0.42], [-2.9, 95.5, 0.4]]) crate(q[0], q[1], q[2]);
  function lampPost(x, z, dx, dz) {
    const g = ground(x, z);
    post(x, z, g - 0.4, g + 3.0, 0.08, C.brown, 7);
    B.box(Math.min(x, x + dx * 0.6) - 0.03, g + 2.86, Math.min(z, z + dz * 0.6) - 0.03, Math.max(x, x + dx * 0.6) + 0.03, g + 2.93, Math.max(z, z + dz * 0.6) + 0.03, C.brown, WOOD);
    lantern(x + dx * 0.55, g + 2.4, z + dz * 0.55, 1, 0.5, 9, 1.25);
    claim(x, z, 0.15);
  }
  for (const z of [94, 100, 110]) for (const s of [1, -1]) lampPost(s * 3.4, z, -s, 0);
  // 船：u 沿船身
  function boat(x, z, f, len, wid, cover) {
    const T = frame(x, z, f), L = local(T), n = 8, P = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n * 2 - 1;
      P.push([t * len / 2, wid / 2 * Math.pow(1 - Math.abs(t) * Math.abs(t) * 0.86, 0.8), 0.5 + 0.55 * wid / 1.5 * t * t]);
    }
    for (let i = 0; i < n; i++) {
      const a = P[i], b = P[i + 1];
      for (const s of [1, -1]) {
        L.quad([a[0], -0.3, s * a[1] * 0.6], [b[0], -0.3, s * b[1] * 0.6], [b[0], b[2], s * b[1]], [a[0], a[2], s * a[1]], C.brown, WOOD);
        L.quad([a[0], a[2], s * a[1]], [b[0], b[2], s * b[1]], [b[0], b[2], s * (b[1] - 0.1)], [a[0], a[2], s * (a[1] - 0.1)], C.wood, WOOD);
      }
      L.quad([a[0], a[2] - 0.22, -a[1]], [b[0], b[2] - 0.22, -b[1]], [b[0], b[2] - 0.22, b[1]], [a[0], a[2] - 0.22, a[1]], C.wood, WOOD, 0, 0.8);
    }
    if (cover) for (let i = 0; i < 8; i++) {
      const a = Math.PI * i / 8, c = Math.PI * (i + 1) / 8, r = wid / 2 * 0.95, l = len * 0.22;
      L.quad([-l, 0.45 + Math.sin(a) * r * 1.25, Math.cos(a) * r], [l, 0.45 + Math.sin(a) * r * 1.25, Math.cos(a) * r],
        [l, 0.45 + Math.sin(c) * r * 1.25, Math.cos(c) * r], [-l, 0.45 + Math.sin(c) * r * 1.25, Math.cos(c) * r], C.dark, WOOD);
    }
    L.solid(-len / 2, -0.3, -wid / 2, len / 2, 0.75, wid / 2);
    return { T, L };
  }
  boat(-31, 40.6, 0, 6.5, 1.7, true); boat(24, 39.2, 2, 6.5, 1.7, true); boat(74, 40.8, 0, 6, 1.6, true); boat(-72, 39.4, 2, 6, 1.6, false);
  boat(-6.3, 103, 1, 6.5, 1.7, true); boat(-8.8, 99, 3, 5, 1.5, false); boat(-22, 95, 0, 6, 1.6, true);
  (function junk() {                                  // 停在码头东边的大帆船
    const x = 9.6, z = 104, { L } = boat(x, z, 1, 15, 4.4, false);
    L.box(3.6, 0.6, -1.5, 6.2, 2.3, 1.5, C.wood, WOOD); L.box(3.4, 2.3, -1.7, 6.4, 2.45, 1.7, C.red, WOOD);
    for (const q of [[-3.6, 9, 3.2], [1.2, 12, 4.2]]) {
      const p = frame(x, z, 1)(q[0], 0);
      B.cyl(p[0], p[1], [[0, 0.16], [q[1] + 0.8, 0.07]], 7, C.brown, WOOD);
      const n = 6, w = q[2];
      for (let i = 0; i < n; i++) {
        const y1 = lerp(2.6, q[1], i / n), y2 = lerp(2.6, q[1], (i + 1) / n), a = 1 - 0.05 * i * i / 3, b = 1 - 0.05 * (i + 1) * (i + 1) / 3;
        L.quad([q[0] - w * 0.35 * a, y1, 0.15], [q[0] + w * 0.65 * a, y1, 0.55], [q[0] + w * 0.65 * b, y2, 0.55], [q[0] - w * 0.35 * b, y2, 0.15], [0.74, 0.36, 0.20], PLAIN, 0, 0.92 + 0.12 * (i % 2));
        const s0 = frame(x, z, 1)(q[0] - w * 0.35 * a, 0.16), s1 = frame(x, z, 1)(q[0] + w * 0.65 * a, 0.56);
        B.limb([s0[0], y1, s0[1]], [s1[0], y1, s1[1]], 0.04, 0.04, 4, C.brown, WOOD);
      }
    }
    const p = frame(x, z, 1)(6.9, 0); lantern(p[0], 2.6, p[1], 1.2);
  })();

  // ================= 沿路的灯 =================
  for (const r of G.roads) {
    if (!r.kind) continue;
    let side = 1;
    for (let i = 10; i < r.line.length - 6; i += 22) {
      const p = r.line[i]; side = -side;
      for (const s of [side, -side]) {
        const x = p.x + p.nx * s * (r.half + 0.42), z = p.z + p.nz * s * (r.half + 0.42);
        if (!clearSpot(x, z, 0.1, 0.12)) continue;
        lampPost(x, z, -p.nx * s, -p.nz * s); break;
      }
    }
  }

  // ================= 田和竹林 =================
  (function field() {
    const f = G.places.field, S1 = [0.62, 0.50, 0.16], S2 = [0.98, 0.80, 0.34];
    for (let x = f.x1 + 0.6; x < f.x2 - 0.5; x += 0.62) for (let z = f.z1 + 0.6; z < f.z2 - 0.5; z += 0.62) {
      if (G.roadDist(x, z) < 0.5) continue;
      const pi = Math.floor((x - f.x1) / 10), pj = Math.floor((z - f.z1) / 11), a = (x - f.x1) - pi * 10, b = (z - f.z1) - pj * 11;
      if (a < 0.6 || b < 0.6) continue;               // 田埂
      const cut = hash(pi, pj, 4) < 0.3;
      const X = x + (rnd() - 0.5) * 0.2, Z = z + (rnd() - 0.5) * 0.2;
      D.tuft(X, ground(X, Z), Z, cut ? 0.14 : 0.82, cut ? 0.08 : 0.34, cut ? 3 : 7, S1, S2, rnd);
    }
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) {
      const x = f.x1 + i * 10 + 5.3, z = f.z1 + j * 11 + 5.8;
      if (hash(i, j, 4) >= 0.3 || G.roadDist(x, z) < 2) continue;
      const g = ground(x, z);
      B.cyl(x, z, [[g - 0.2, 1.0], [g + 0.7, 1.05], [g + 1.7, 0.45], [g + 2.1, 0.04]], 11, [0.86, 0.70, 0.36], PLASTER);
      G.roundSolid(x, z, 1.02, g - 0.2, g + 1.4);
    }
    const x = -84, z = 14, g = ground(x, z);          // 稻草人
    post(x, z, g - 0.2, g + 1.75, 0.05, C.brown, 6);
    B.limb([x - 0.8, g + 1.25, z], [x + 0.8, g + 1.32, z], 0.04, 0.04, 5, C.brown, WOOD);
    B.quad([x - 0.7, g + 1.3, z + 0.06], [x + 0.7, g + 1.36, z + 0.06], [x + 0.35, g + 0.55, z + 0.1], [x - 0.35, g + 0.5, z + 0.1], [0.32, 0.42, 0.52], PLAIN);
    B.ball(x, g + 1.62, z, 0.17, 0.2, 0.17, 8, 6, [0.88, 0.74, 0.46], PLAIN);
    B.cyl(x, z, [[g + 1.7, 0.45], [g + 1.95, 0.04]], 10, [0.80, 0.62, 0.30], PLAIN);
  })();
  (function bamboo() {
    const q = G.places.bamboo, c1 = [0.34, 0.48, 0.17], c2 = [0.62, 0.72, 0.30], pts = [];
    for (let k = 0; k < 2600 && pts.length < 270; k++) {
      const x = lerp(q.x1, q.x2, rnd()), z = lerp(q.z1, q.z2, rnd());
      if (G.roadDist(x, z) < 0.35 || !G.inside(x - 1, z - 1) || !G.inside(x + 1, z + 1) || !G.inside(x - 1, z + 1)) continue;
      if (pts.some(p => Math.hypot(p[0] - x, p[1] - z) < 1.15)) continue;
      if (G.houses.some(h => Math.abs(x - h.cx) < h.hx + 1 && Math.abs(z - h.cz) < h.hz + 1)) continue;
      pts.push([x, z]);
      const g = ground(x, z), h = 7 + rnd() * 3.5, r = 0.05 + rnd() * 0.02, lx = (rnd() - 0.5) * 0.5, lz = (rnd() - 0.5) * 0.5, col = [0.48 + rnd() * 0.1, 0.60, 0.28];
      B.limb([x, g - 0.2, z], [x + lx, g + h, z + lz], r, r * 0.5, 5, col, PLAIN);
      solid(x - r - 0.02, g - 0.2, z - r - 0.02, x + r + 0.02, g + 3, z + r + 0.02);
      for (let i = 0; i < 4; i++) {
        const t = 0.5 + i * 0.15, a = rnd() * 6.283, l = 0.5 + rnd() * 0.4;
        B.leaves(x + lx * t + Math.cos(a) * l, g + h * t, z + lz * t + Math.sin(a) * l, 0.8, 0.55, 0.8, 24, 0.3, c1, c2, rnd, 1, false);
      }
    }
  })();

  // ================= 树和石头 =================
  const KIND = [
    [[0.33, 0.44, 0.17], [0.60, 0.66, 0.28]],        // 绿树
    [GOLD1, GOLD2],                                  // 小银杏
    [[0.66, 0.20, 0.10], [0.95, 0.46, 0.17]],        // 红枫
    [[0.17, 0.31, 0.20], [0.34, 0.47, 0.25]]         // 松
  ];
  function tree(x, z, k, s) {
    const g = ground(x, z), r = 0.2 * s, th = (k === 3 ? 3.7 : 2.8) * s, c = KIND[k];
    B.cyl(x, z, [[g - 0.5, r * 1.5], [g + 0.35, r * 1.08], [g + th * 1.1, r * 0.65]], 7, C.bark, BARK);
    solid(x - r * 1.1, g - 0.5, z - r * 1.1, x + r * 1.1, g + th, z + r * 1.1);
    if (k === 3) {
      B.limb([x, g + th, z], [x + 0.2, g + th + 2.7 * s, z], r * 0.65, r * 0.25, 6, C.bark, BARK);
      for (let i = 0; i < 4; i++) {
        const a = i * 2.2 + rnd(), o = (1 - i * 0.24) * s, rx = (1.95 - i * 0.36) * s;
        B.leaves(x + Math.cos(a) * o, g + th - 0.3 + i * 0.95 * s, z + Math.sin(a) * o, rx, 0.5 * s, rx, 52, 0.36 * s, c[0], c[1], rnd, 0.4);
      }
    } else {
      const n = 3, a0 = rnd() * 6.283;
      for (let i = 0; i < n; i++) {
        const a = a0 + i / n * 6.283, o = 0.95 * s, rr = (1.45 + rnd() * 0.3) * s;
        B.leaves(x + Math.cos(a) * o, g + th + (0.85 + rnd() * 0.5) * s, z + Math.sin(a) * o, rr, rr * 0.86, rr, 50, 0.4 * s, c[0], c[1], rnd, 0.8);
      }
      B.leaves(x, g + th + 2.3 * s, z, 1.5 * s, 1.25 * s, 1.5 * s, 50, 0.4 * s, c[0], c[1], rnd, 0.8);
    }
    claim(x, z, 0.8);
  }
  function rock(x, z, s, g) {
    const rx = s * (0.8 + rnd() * 0.5), rz = s * (0.8 + rnd() * 0.5), ry = Math.max(0.85, s * (0.75 + rnd() * 0.4)), y = g + ry * 0.2;
    B.ball(x, y, z, rx, ry, rz, 9, 6, [0.60, 0.58, 0.54], STONE, 0, 1, 0.16, Math.floor(rnd() * 1e6));
    const y1 = g - ry * 0.6, y2 = y + ry * 0.62;
    solid(x - rx * 0.9, y1, z - rz * 0.42, x + rx * 0.9, y2, z + rz * 0.42);
    solid(x - rx * 0.42, y1, z - rz * 0.9, x + rx * 0.42, y2, z + rz * 0.9);
    solid(x - rx * 0.68, y1, z - rz * 0.68, x + rx * 0.68, y2, z + rz * 0.68);
    claim(x, z, Math.max(rx, rz));
  }
  function scatter(x1, z1, x2, z2, want, kinds) {
    for (let k = 0, n = 0; k < want * 12 && n < want; k++) {
      const x = lerp(x1, x2, rnd()), z = lerp(z1, z2, rnd());
      const s = 0.95 + rnd() * 0.55;
      if (!clearSpot(x, z, 1.35, 0.1)) continue;
      const t = kinds[Math.floor(rnd() * kinds.length)];
      if (t === 9) rock(x, z, 0.7 + rnd() * 0.7, ground(x, z)); else tree(x, z, t, s);
      n++;
    }
  }
  scatter(-54, -122, 56, -92, 54, [1, 2, 2, 3, 3, 9]);
  scatter(56, -96, 88, -20, 44, [2, 3, 3, 1, 9]);
  scatter(-78, -98, -28, -74, 28, [2, 1, 3, 9]);
  scatter(-60, -58, 60, 28, 66, [0, 0, 1, 1, 2, 9]);
  scatter(66, -18, 94, 32, 24, [0, 3, 1, 9]);
  scatter(-92, -28, -62, 34, 14, [0, 2, 9]);
  scatter(-100, 48, 94, 90, 40, [0, 0, 1]);
  // 海里的礁石
  for (let i = 0; i < OUT.length; i++) {
    const a = OUT[i], b = OUT[(i + 1) % OUT.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
    if (l < 18 || a[1] > 88 || Math.abs(a[1] - b[1]) > 0 && Math.abs(a[0]) > 95) continue;
    for (let s = 5; s < l - 4; s += 7 + rnd() * 9) {
      const px = lerp(a[0], b[0], s / l), pz = lerp(a[1], b[1], s / l), o = 2.6 + rnd() * 2;
      const e = G.inside(px + nx * 2, pz + nz * 2) ? -1 : 1;
      rock(px + nx * e * o, pz + nz * e * o, 1.1 + rnd(), -0.4);
    }
  }

  // ================= 草和落叶 =================
  const indoors = (x, z) => G.houses.some(h => Math.abs(x - h.cx) < h.hx + 0.25 && Math.abs(z - h.cz) < h.hz + 0.25);
  for (let k = 0; k < 11000; k++) {
    const x = lerp(-101, 95, rnd()), z = lerp(-123, 90, rnd()), f = G.places.field;
    if (z > 34.5 && z < 45.5 || z > 47 && rnd() < 0.6) continue;
    if (x > f.x1 && x < f.x2 && z > f.z1 && z < f.z2) continue;
    if (KEEP.slice(4).some(k => x > k[0] + 3 && x < k[2] - 3 && z > k[1] + 3 && z < k[3] - 3)) continue;   // 塔和亭子的地板
    if (G.roadDist(x, z) < 0.35 || !G.inside(x - 0.5, z - 0.5) || !G.inside(x + 0.5, z + 0.5) || indoors(x, z)) continue;
    const n = fbm(x * 0.06, z * 0.06, 5), dry = smooth(0.35, 0.7, n);
    const a = [lerp(0.34, 0.52, dry), lerp(0.42, 0.46, dry), 0.19], b = [lerp(0.58, 0.88, dry), lerp(0.68, 0.76, dry), lerp(0.30, 0.40, dry)];
    D.tuft(x, ground(x, z), z, 0.22 + rnd() * 0.3, 0.28, 6, a, b, rnd);
    if (rnd() < 0.09) {                               // 小野花
      const g = ground(x, z) + 0.34, c = [[1, 1, 0.95], [0.95, 0.55, 0.65], [0.80, 0.65, 0.95]][Math.floor(rnd() * 3)];
      D.quad([x - 0.05, g, z], [x, g, z - 0.05], [x + 0.05, g, z], [x, g, z + 0.05], c, LEAF, 0.4);
    }
  }
  function fallen(x, z) {
    if (!G.inside(x, z) || z > 32.5 && z < 47.5 || indoors(x, z)) return;
    const a = rnd() * 6.283, s = 0.05 + rnd() * 0.05, c = Math.cos(a) * s, d = Math.sin(a) * s;
    const p = (u, v) => [u, ground(u, v) + 0.028, v];
    D.quad(p(x + c, z + d), p(x - d, z + c), p(x - c * 0.7, z - d * 0.7), p(x + d, z - c), rnd() < 0.5 ? GOLD1 : GOLD2, LEAF, 0);
  }
  // 落叶越靠近山顶越密，像在带路
  for (const r of G.roads.slice(0, 2)) for (const p of r.line) {
    const near = smooth(170, 25, Math.hypot(p.x, p.z + 72)), n = Math.floor(near * 9 + rnd());
    for (let i = 0; i < n; i++) { const o = (rnd() * 2 - 1); fallen(p.x + p.nx * r.half * o * 1.15, p.z + p.nz * r.half * o * 1.15); }
  }
  for (let i = 0; i < 5200; i++) { const a = rnd() * 6.283, l = 2.8 + 21 * Math.pow(rnd(), 0.8); fallen(Math.cos(a) * l, -72 + Math.sin(a) * l); }

  // ================= 海上远山 =================
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * 6.283 + rnd() * 0.16, l = 420 + rnd() * 900, h = (45 + rnd() * 95) * (0.6 + l / 1400), r = h * (0.45 + rnd() * 0.5);
    const x = Math.cos(a) * l, z = Math.sin(a) * l;
    F.cyl(x, z, [[-6, r], [h * 0.3, r * 0.86], [h * 0.62, r * 0.62], [h * 0.86, r * 0.34], [h, r * 0.06]], 13, [0.42, 0.50, 0.40], PLAIN, 0, 1, 0.16);
    if (rnd() < 0.6) F.cyl(x + r * 1.1, z + r * 0.3, [[-6, r * 0.7], [h * 0.25, r * 0.55], [h * 0.5, r * 0.3], [h * 0.6, r * 0.04]], 11, [0.42, 0.50, 0.40], PLAIN, 0, 1, 0.16);
  }

  G.indexSolids();
})();
