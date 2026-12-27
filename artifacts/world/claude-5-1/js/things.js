'use strict';
// 能做的事：每一件在哪、没做时什么样、做完什么样、过几天又添了什么。
// 每件事自己一块形状，做过没有只看 t.at（哪一刻做的，null 是没做过）。
// 会挡人的底座（花坛、画屏、架子、柱子）做之前就在，做完不会多出新的挡路东西。
(function () {
  const { lerp, smooth, rng } = MX;
  const G = window.G, { PLAIN, STONE, WOOD, LEAF, GLOW, BARK, TILE, GROUND } = G.MAT;
  const { ground, frame } = G, PI = Math.PI, S = Math.sin, C = Math.cos;
  const WOODC = [0.50, 0.33, 0.21], BROWN = [0.36, 0.24, 0.16], STONEC = [0.70, 0.68, 0.63], PALE = [0.80, 0.78, 0.72], RED = [0.84, 0.17, 0.12],
    GOLD = [0.98, 0.76, 0.26], LAMP = [1, 0.36, 0.15], PAPER = [0.95, 0.93, 0.86], STRAW = [0.90, 0.76, 0.42], INK = [0.16, 0.14, 0.16], DARK = [0.24, 0.25, 0.28],
    GREEN = [0.42, 0.58, 0.26], SOIL = [0.36, 0.26, 0.18];

  // ================= 造形状用的工具：u 往旁边，v 朝着来的人 =================
  const kit = (b, T) => {
    const P = q => { const t = T(q[0], q[2]); return [t[0], q[1], t[1]]; };
    const o = T(0, 0), q = T(0, 1), nx = q[0] - o[0], nz = q[1] - o[1], h = b.fixed;
    const K = {
      box(u1, y1, v1, u2, y2, v2, c, m = PLAIN, p = 0, k = 1) {
        const a = T(u1, v1), d = T(u2, v2);
        b.box(Math.min(a[0], d[0]), y1, Math.min(a[1], d[1]), Math.max(a[0], d[0]), y2, Math.max(a[1], d[1]), c, m, p, k);
      },
      quad(a, c, d, e, col, m = PLAIN, p = 0, k = 1) { b.quad(P(a), P(c), P(d), P(e), col, m, p, k); },
      cyl(u, v, lv, n, c, m = PLAIN, p = 0, k = 1) { const t = T(u, v); b.cyl(t[0], t[1], lv, n, c, m, p, k); },
      limb(a, d, r0, r1, n, c, m = PLAIN) { b.limb(P(a), P(d), r0, r1, n, c, m); },
      ball(u, y, v, r, ry, c, m = PLAIN, p = 0) { const t = T(u, v); b.ball(t[0], y, t[1], r, ry, r, 9, 6, c, m, p); },
      leaves(u, y, v, r, ry, n, size, c1, c2, rnd, sway) { const t = T(u, v); b.leaves(t[0], y, t[1], r, ry, r, n, size, c1, c2, rnd, sway); },
      // 朝着人的扇面：整圈就是圆，小半圈就是一片银杏叶
      fan(u, y, v, ru, ry, a0, a1, n, col, m = PLAIN, p = 0) {
        const at = (x, z, w) => { const t = T(x, w); return h.vert(t[0], z, t[1], nx, 0, nz, p, col, 1, m); };
        const c = at(u, y, v), s = h.n;
        for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); at(u + C(a) * ru, y + S(a) * ry, v); }
        for (let i = 0; i < n; i++) h.tri(c, s + i, s + i + 1);
      },
      leaf(u, y, v, r, col, m, p) { K.fan(u, y - r * 0.5, v, r, r, 0.45, PI - 0.45, 6, col, m, p); K.box(u - r * 0.05, y - r * 0.95, v - 0.004, u + r * 0.05, y - r * 0.45, v + 0.004, col, m, p); },
      // 一幅垂着的布：下边会随风动
      sheet(u1, u2, top, bot, v, col, sway = 0.9, wave = 0.05, nu = 9, nv = 9) {
        const base = h.n;
        for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
          const s = i / nu, d = j / nv, yb = typeof bot === 'function' ? bot(s) : bot, f = s * 11 + u1 * 3;
          const t = T(lerp(u1, u2, s), v + wave * (0.3 + 0.7 * d) * S(f));
          h.vert(t[0], lerp(top, yb, d), t[1], nx * 0.92, 0.35, nz * 0.92, sway * d, col(s, d), 0.9 + 0.12 * C(f), LEAF);
        }
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, w = nu + 1; h.tri(a, a + w, a + 1); h.tri(a + 1, a + w, a + w + 1); }
      },
      lantern(u, y, v, s, rope) {
        K.cyl(u, v, [[y - 0.24 * s, 0.1 * s], [y - 0.13 * s, 0.21 * s], [y + 0.13 * s, 0.21 * s], [y + 0.24 * s, 0.1 * s]], 10, LAMP, GLOW, 0.85);
        for (const e of [[0.23, 0.12, 0.29, 0.1], [-0.29, 0.1, -0.23, 0.12]]) K.cyl(u, v, [[y + e[0] * s, e[1] * s], [y + e[2] * s, e[3] * s]], 6, GOLD);
        K.box(u - 0.01, y + 0.28 * s, v - 0.01, u + 0.01, y + rope, v + 0.01, BROWN);
        K.box(u - 0.025 * s, y - 0.5 * s, v - 0.025 * s, u + 0.025 * s, y - 0.28 * s, v + 0.025 * s, GOLD);
      },
      // 纸折的荷花灯
      lotus(u, y, v, r, col, turn) {
        for (const ring of [[1, 0.42, 9, 0], [0.68, 0.62, 7, 0.3]]) for (let i = 0; i < ring[2]; i++) {
          const a = turn + ring[3] + i / ring[2] * PI * 2, w = 0.36, R = r * ring[0], p = (g, l, z) => [u + C(g) * l, y + z, v + S(g) * l];
          K.quad(p(a, R * 0.25, 0.02), p(a - w, R * 0.68, r * ring[1] * 0.4), p(a, R, r * ring[1]), p(a + w, R * 0.68, r * ring[1] * 0.4), col, GLOW, 0.6);
        }
        K.ball(u, y + r * 0.34, v, r * 0.17, r * 0.24, [1, 0.80, 0.36], GLOW, 1);
      }
    };
    return K;
  };

  // ================= 找地方：离想放的位置最近的一块真空地 =================
  function room(x, z, r) {
    if (z > 33 && z < 47 || G.houseAt(x, z)) return false;
    for (const a of [-1, 1]) for (const b of [-1, 1]) if (!G.inside(x + a * (r + 0.2), z + b * (r + 0.2))) return false;
    const y = ground(x, z);
    for (const s of G.near(x, z)) {
      if (s.y2 <= y + 0.05 || s.y1 >= y + 2.7) continue;
      if (Math.hypot(x - MX.clamp(x, s.x1, s.x2), z - MX.clamp(z, s.z1, s.z2)) < r) return false;
    }
    return true;
  }
  const work = Object.values(G.work);
  // o: { w 半宽, back 人站多远, road 离路面多远 }
  function good(x, z, f, o) {
    const T = frame(x, z, f), st = T(0, o.back), g = ground(x, z);
    if (Math.abs(ground(st[0], st[1]) - g) > 0.5) return false;
    for (let u = -o.w; u <= o.w + 0.01; u += o.w / 3) for (const v of [-0.25, 0.25]) {
      const p = T(u, v);
      if (!room(p[0], p[1], 0.5) || G.roadDist(p[0], p[1]) < o.road || Math.abs(ground(p[0], p[1]) - g) > 0.3) return false;
    }
    for (let v = 0.5; v <= o.back + 0.3; v += 0.25) for (const u of [-0.45, 0, 0.45]) { const p = T(u, v); if (!room(p[0], p[1], 0.34)) return false; }
    for (const p of work) if (Math.hypot(p[0] - x, p[1] - z) < o.w + 1.2 || Math.hypot(p[0] - st[0], p[1] - st[1]) < 1.6) return false;
    for (const h of G.houses) if (Math.hypot(h.front[0] - x, h.front[1] - z) < o.w + 2.2) return false;
    for (const t of G.things) if (Math.hypot(t.tx - x, t.tz - z) < 5 || Math.hypot(t.x - st[0], t.z - st[1]) < 4) return false;
    return true;
  }
  function seek(x, z, f, o) {
    for (let r = 0; r < 9; r += 0.5) for (let i = 0; i < (r ? 20 : 1); i++) {
      const a = i / 20 * PI * 2, X = x + C(a) * r, Z = z + S(a) * r;
      if (good(X, Z, f, o)) return [X, Z];
    }
    return null;
  }

  // ================= 登记一件事 =================
  // kind 哪一种，name 按 E 做什么，was 做完以后怎么说，who 谁会记得，grow 往后几天还会添东西，build(K, g, 第几天, 随机数)：-1 是没做
  G.things = [];
  G.addThing = function (t) {
    t.at = null; t.stage = -1; t.v = 1;
    const v = t.T(0, 0), w = t.T(0, 1);
    t.tx = v[0]; t.tz = v[1]; t.dx = v[0] - w[0]; t.dz = v[1] - w[1];
    const p = t.T(0, t.back); t.x = p[0]; t.z = p[1];
    G.things.push(t);
    return t;
  };
  G.thingMesh = function (t) {                       // 照现在的样子造出形状；同一天总是同一个样子
    const b = new G.Builder(1); b.fixed = new G.Chunk();
    let s = 120; for (const c of t.id) s = Math.imul(s, 31) + c.charCodeAt(0) | 0;
    t.build(kit(b, t.T), t.g, t.stage, rng(s));
    return b.fixed;
  };
  G.room = room;
  const shine = (t, u, y, v, size, reach, power) => { const p = t.T(u, v); G.glows.push([p[0], y, p[1], size, reach, power, undefined, t]); };
  const block = (t, u1, v1, u2, v2, h) => { const a = t.T(u1, v1), b = t.T(u2, v2); G.solid(a[0], t.g - 0.4, a[1], b[0], t.g + h, b[1]); };
  function put(o, x, z, f, size) {
    const q = seek(x, z, f, size);
    if (!q) return null;
    return G.addThing(Object.assign({ T: frame(q[0], q[1], f), g: ground(q[0], q[1]), back: size.back }, o));
  }

  // ================= 种树：一天比一天高 =================
  const TREES = {
    '桂花': [[0.20, 0.38, 0.16], [0.40, 0.58, 0.24], GOLD, 0.045], '红枫': [[0.66, 0.16, 0.08], [0.98, 0.42, 0.15], null, 0],
    '柿子树': [[0.44, 0.44, 0.14], [0.80, 0.62, 0.20], [1, 0.46, 0.10], 0.075], '梅树': [[0.86, 0.44, 0.52], [1, 0.76, 0.80], [0.95, 0.20, 0.32], 0.04], '银杏': [[0.90, 0.60, 0.11], [1, 0.84, 0.28], null, 0]
  };
  function tree(id, x, z, f, sort, who) {
    const t = put({
      id, kind: '种树', name: '种一棵' + sort, was: '种的' + sort, gift: sort, who, grow: 3,
      build(K, g, stage, rnd) {
        K.cyl(0, 0, [[g - 0.5, 0.70], [g + 0.44, 0.66], [g + 0.5, 0.60]], 14, PALE, STONE);
        K.cyl(0, 0, [[g + 0.5, 0.54], [g + 0.54, 0.40]], 12, SOIL, GROUND);
        if (stage < 0) {                             // 翻好的土，插着一把铲
          K.limb([0.16, g + 0.42, 0], [0.34, g + 1.28, 0.1], 0.022, 0.022, 6, WOODC, WOOD);
          K.box(0.24, g + 1.25, 0.06, 0.44, g + 1.30, 0.12, WOODC, WOOD);
          return;
        }
        const c = TREES[sort], s = [1, 1.2, 1.42, 1.66][stage], y = g + 0.5 + 1.0 * s;
        K.limb([0, g + 0.4, 0], [0.05 * s, y + 0.3 * s, 0.03], 0.055 * s, 0.028 * s, 7, [0.42, 0.34, 0.27], BARK);
        const pads = [];
        for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2 + rnd(); pads.push([C(a) * 0.32 * s, y + (0.18 + rnd() * 0.25) * s, S(a) * 0.32 * s, 0.42 * s]); }
        pads.push([0, y + 0.72 * s, 0, 0.44 * s]);
        for (const q of pads) {
          K.limb([0, y - 0.1 * s, 0], [q[0], q[1], q[2]], 0.022 * s, 0.012 * s, 5, [0.42, 0.34, 0.27], BARK);
          K.leaves(q[0], q[1], q[2], q[3], q[3] * 0.85, 64, 0.13 * Math.sqrt(s), c[0], c[1], rnd, 0.6);
        }
        if (c[2]) for (let i = 0; i < 10 + stage * 8; i++) {
          const q = pads[i % 5], a = rnd() * PI * 2, e = rnd() * 1.6 - 0.8, l = Math.sqrt(1 - e * e);
          K.ball(q[0] + C(a) * l * q[3], q[1] + e * q[3] * 0.85, q[2] + S(a) * l * q[3], c[3] * Math.sqrt(s), c[3] * Math.sqrt(s), c[2]);
        }
        K.cyl(0.01, 0, [[g + 0.95, 0.075 * s], [g + 1.02, 0.075 * s]], 8, RED);   // 树干上系的红布条
        K.box(-0.07, g + 0.62, 0.06 * s, -0.02, g + 0.98, 0.06 * s + 0.015, RED); K.box(0.02, g + 0.70, 0.06 * s, 0.07, g + 0.98, 0.06 * s + 0.015, RED);
      }
    }, x, z, f, { w: 0.7, back: 2.7, road: 0.1 });
    if (t) G.roundSolid(t.tx, t.tz, 0.68, t.g - 0.4, t.g + 0.5);
  }

  // ================= 挂灯：夜里真的多一处亮 =================
  function lamp(id, x, z, f, who) {
    const t = put({
      id, kind: '挂灯', name: '挂两盏灯笼', was: '挂的灯笼', gift: '灯笼', who, grow: 1,
      build(K, g, stage) {
        K.cyl(0, 0, [[g - 0.4, 0.085], [g + 3.55, 0.07]], 8, BROWN, WOOD);
        K.box(-0.95, g + 3.16, -0.04, 0.95, g + 3.25, 0.04, BROWN, WOOD);
        for (const s of [-1, 1]) { K.limb([0, g + 2.85, 0], [s * 0.4, g + 3.18, 0], 0.03, 0.03, 5, BROWN, WOOD); K.box(s * 0.72 - 0.012, g + 3.0, -0.012, s * 0.72 + 0.012, g + 3.17, 0.012, GOLD); }
        if (stage < 0) return;
        for (const s of [-1, 1]) K.lantern(s * 0.72, g + 2.52, 0, 1.55, 0.55);
        K.box(-0.10, g + 1.75, 0.075, 0.10, g + 2.75, 0.09, RED); K.leaf(0, g + 2.5, 0.1, 0.085, GOLD); K.leaf(0, g + 2.1, 0.1, 0.085, GOLD);
        if (stage > 0) { K.lantern(0, g + 3.95, 0, 1.0, 0.3); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) K.ball(s * (0.25 + i * 0.12), g + 3.08, 0, 0.045, 0.045, RED); }
      }
    }, x, z, f, { w: 0.5, back: 2.8, road: 0.15 });
    if (!t) return;
    block(t, -0.08, -0.08, 0.08, 0.08, 3.5);
    for (const s of [-1, 1]) shine(t, s * 0.72, t.g + 2.52, 0, 2.6, 10, 1.1);
  }

  // ================= 画屏：空白的纸上有了画 =================
  function screen(id, x, z, f, no, title) {
    const t = put({
      id, kind: '画屏', name: '画一幅' + title, was: '画的' + title, gift: '画', who: '白先生', grow: 1,
      build(K, g, stage, rnd) {
        for (const s of [-1, 1]) { K.box(s * 1.16 - 0.05, g - 0.4, -0.06, s * 1.16 + 0.05, g + 2.32, 0.06, BROWN, WOOD); K.box(s * 1.16 - 0.06, g - 0.3, -0.34, s * 1.16 + 0.06, g + 0.14, 0.34, BROWN, WOOD); }
        K.box(-1.16, g + 0.56, -0.045, 1.16, g + 0.68, 0.045, BROWN, WOOD); K.box(-1.22, g + 2.12, -0.05, 1.22, g + 2.22, 0.05, BROWN, WOOD);
        K.box(-1.12, g + 0.66, -0.03, 1.12, g + 2.13, 0.02, WOODC, WOOD); K.box(-1.10, g + 0.69, 0.02, 1.10, g + 2.11, 0.03, PAPER);
        if (stage < 0) return;
        const y0 = g + 0.71, H = 1.38, W = 1.08, n = 36;
        const band = (from, to, col, v) => { for (let i = 0; i < n; i++) { const a = -W + 2 * W * i / n, b = a + 2 * W / n; K.quad([a, y0 + from(a), v], [b, y0 + from(b), v], [b, y0 + to(b), v], [a, y0 + to(a), v], col); } };
        const flat = c => () => c;
        if (no === 0) {                              // 山和海
          const sky = [[0.98, 0.72, 0.46], [0.97, 0.80, 0.60], [0.92, 0.86, 0.74], [0.78, 0.86, 0.88]];
          for (let i = 0; i < 4; i++) band(flat(0.42 + i * 0.24), flat(0.42 + i * 0.24 + 0.24), sky[i], 0.034);
          K.fan(0.48, y0 + 0.98, 0.037, 0.17, 0.17, 0, PI * 2, 22, [0.92, 0.24, 0.12]);
          const ridge = (h, k, p) => u => 0.42 + h * (0.55 + 0.45 * S(u * k + p)) + 0.03 * S(u * 17 + p);
          band(flat(0.40), ridge(0.52, 2.6, 0.4), [0.52, 0.68, 0.74], 0.040); band(flat(0.36), ridge(0.36, 3.7, 2.4), [0.28, 0.48, 0.56], 0.043); band(flat(0.30), ridge(0.18, 5.1, 4.2), [0.14, 0.30, 0.38], 0.046);
          band(flat(0), flat(0.42), [0.36, 0.60, 0.66], 0.049);
          for (let i = 0; i < 9; i++) { const u = -0.95 + rnd() * 1.5, y = y0 + 0.04 + rnd() * 0.3; K.box(u, y, 0.050, u + 0.2 + rnd() * 0.25, y + 0.012, 0.052, [0.80, 0.90, 0.90]); }
          K.fan(-0.35, y0 + 0.26, 0.054, 0.20, 0.09, PI, PI * 2, 10, INK); K.quad([-0.36, y0 + 0.28, 0.054], [-0.10, y0 + 0.30, 0.054], [-0.20, y0 + 0.60, 0.054], [-0.36, y0 + 0.66, 0.054], [0.90, 0.42, 0.20]);
        } else if (no === 1) {                       // 山顶的大银杏
          band(flat(0), flat(H), [0.62, 0.78, 0.80], 0.034); band(flat(0), u => 0.24 + 0.10 * C(u * 1.6), [0.92, 0.70, 0.24], 0.038);
          K.quad([-0.13, y0 + 0.2, 0.042], [0.13, y0 + 0.2, 0.042], [0.06, y0 + 0.95, 0.042], [-0.06, y0 + 0.95, 0.042], [0.34, 0.24, 0.18]);
          for (let i = 0; i < 46; i++) { const a = rnd() * PI * 2, l = Math.sqrt(rnd()); K.fan(C(a) * l * 0.66, y0 + 0.90 + S(a) * l * 0.34, 0.045 + i * 0.0003, 0.13, 0.10, 0, PI * 2, 9, [lerp(0.86, 1, rnd()), lerp(0.55, 0.86, rnd()), 0.16]); }
          for (let i = 0; i < 26; i++) K.leaf(-1 + rnd() * 2, y0 + 0.08 + rnd() * 0.5, 0.062, 0.035, GOLD);
          for (const p of [[-0.42, RED], [-0.28, [0.25, 0.42, 0.62]]]) { K.box(p[0] - 0.035, y0 + 0.24, 0.064, p[0] + 0.035, y0 + 0.38, 0.066, p[1]); K.fan(p[0], y0 + 0.41, 0.066, 0.03, 0.035, 0, PI * 2, 9, INK); }
        } else {                                     // 两条鱼
          band(flat(0), flat(H), [0.14, 0.44, 0.48], 0.034);
          for (let i = 0; i < 12; i++) { const u = -0.95 + rnd() * 1.9, y = y0 + 0.1 + rnd() * 1.2; K.fan(u, y, 0.037, 0.16, 0.012, 0, PI * 2, 10, [0.45, 0.72, 0.72]); }
          for (const q of [[-0.78, 1.15, 0.2], [-0.92, 0.94, 0.14], [0.82, 0.24, 0.22], [0.62, 0.12, 0.13]]) K.fan(q[0], y0 + q[1], 0.040, q[2], q[2] * 0.62, 0.5, PI * 2 + 0.2, 16, [0.34, 0.62, 0.30]);
          for (const q of [[-0.18, 0.88, 1, [0.98, 0.42, 0.12]], [0.22, 0.46, -1, [0.98, 0.94, 0.88]]]) {
            K.fan(q[0], y0 + q[1], 0.045, 0.34, 0.12, 0, PI * 2, 18, q[3]); K.fan(q[0] - q[2] * 0.27, y0 + q[1], 0.044, 0.24, 0.16, q[2] > 0 ? PI * 0.68 : -PI * 0.32, q[2] > 0 ? PI * 1.32 : PI * 0.32, 6, q[3]);
            K.fan(q[0] + q[2] * 0.02, y0 + q[1] + 0.03, 0.047, 0.12, 0.06, 0, PI * 2, 10, q[2] > 0 ? [1, 0.9, 0.8] : [0.92, 0.26, 0.12]); K.fan(q[0] + q[2] * 0.24, y0 + q[1] + 0.03, 0.048, 0.018, 0.018, 0, PI * 2, 8, INK);
          }
        }
        if (stage > 0) {                             // 第二天，白先生题了字、盖了印
          const u = no === 2 ? 0.86 : -0.88;
          K.box(u - 0.17, y0 + 0.62, 0.068, u + 0.15, y0 + 1.32, 0.070, PAPER);
          for (let c = 0; c < 2; c++) for (let i = 0; i < 5; i++) { const a = u + 0.04 - c * 0.14, y = y0 + 1.27 - i * 0.12; K.box(a - 0.03, y - 0.02, 0.071, a + 0.035, y, 0.073, INK); K.box(a - 0.008, y - 0.085, 0.071, a + 0.012, y, 0.073, INK); K.box(a - 0.03, y - 0.075, 0.071, a + 0.02, y - 0.06, 0.073, INK); }
          K.box(u - 0.04, y0 + 0.64, 0.072, u + 0.03, y0 + 0.70, 0.074, RED);
        }
      }
    }, x, z, f, { w: 1.2, back: 2.7, road: no === 1 ? -20 : 0.1 });
    if (t) block(t, -1.22, -0.12, 1.22, 0.12, 2.3);
  }

  // ================= 晾布：空架子上挂满染好的布 =================
  function cloth(id, x, z, f, who, cols) {
    const t = put({
      id, kind: '晾布', name: '晾上染好的布', was: '晾的布', gift: '布', who, grow: 1,
      build(K, g, stage, rnd) {
        for (const s of [-1, 1]) { K.cyl(s * 1.55, 0, [[g - 0.4, 0.06], [g + 2.85, 0.05]], 7, [0.70, 0.62, 0.34], WOOD); K.limb([s * 1.55, g + 1.3, 0], [s * 1.55, g - 0.1, -0.5], 0.035, 0.035, 5, [0.70, 0.62, 0.34], WOOD); }
        K.limb([-1.75, g + 2.72, 0], [1.75, g + 2.72, 0], 0.045, 0.045, 7, [0.76, 0.68, 0.38], WOOD); K.limb([-1.55, g + 0.5, 0], [1.55, g + 0.5, 0], 0.035, 0.035, 6, [0.76, 0.68, 0.38], WOOD);
        if (stage < 0) { for (let i = 0; i < 3; i++) K.limb([-0.9 + i * 0.62, g + 0.6, 0], [-0.45 + i * 0.62, g + 0.6, 0], 0.085, 0.085, 8, cols[i]); return; }   // 布卷好了搁在横杆上
        for (let i = 0; i < 3; i++) {
          const a = -1.44 + i * 0.98, b = a + 0.92, c = cols[i], bot = g + 0.62 + 0.10 * (i % 2);
          K.sheet(a, b, g + 2.76, bot, 0.06, (s, d) => d > 0.88 ? PAPER : c);
          if (stage > 0) for (let r = 0; r < 5; r++) for (let q = 0; q < 2; q++) { const d = (r + 0.5) / 5.6; K.leaf(a + 0.24 + q * 0.42 + (r % 2 ? 0.06 : -0.06), lerp(g + 2.7, bot, d), 0.135, 0.1, i === 1 ? PAPER : GOLD, LEAF, 0.9 * d); }
        }
      }
    }, x, z, f, { w: 1.7, back: 3.0, road: 0.1 });
    if (t) block(t, -1.62, -0.1, 1.62, 0.1, 2.75);
  }

  // ================= 愿牌：大树边的架子 =================
  function wish(id, x, z, f, who) {
    const t = put({
      id, kind: '许愿', name: '挂一块愿牌', was: '挂的愿牌', gift: '愿牌', who, grow: 2,
      build(K, g, stage, rnd) {
        for (const s of [-1, 1]) K.box(s * 1.25 - 0.06, g - 0.4, -0.06, s * 1.25 + 0.06, g + 2.3, 0.06, [0.62, 0.20, 0.14], WOOD);
        for (const y of [2.05, 1.3, 0.5]) K.box(-1.4, g + y, -0.035, 1.4, g + y + 0.08, 0.035, [0.62, 0.20, 0.14], WOOD);
        for (const s of [-1, 1]) K.quad([-1.6, g + 2.62, 0], [1.6, g + 2.62, 0], [1.6, g + 2.3, s * 0.42], [-1.6, g + 2.3, s * 0.42], [0.36, 0.38, 0.42], TILE);
        K.box(-1.65, g + 2.58, -0.06, 1.65, g + 2.68, 0.06, DARK);
        if (stage < 0) return;
        const tag = (u, y, w, l, c, d) => { K.box(u - 0.008, y - 0.1, 0.045, u + 0.008, y + 0.02, 0.06, RED); K.box(u - w, y - 0.08 - l, 0.04, u + w, y - 0.08, 0.065, c); K.leaf(u, y - 0.08 - l * 0.45, 0.07, w * 0.62, d); K.box(u - 0.02, y - 0.2 - l, 0.045, u + 0.02, y - 0.08 - l, 0.06, d); };
        tag(0, g + 2.05, 0.23, 0.50, GOLD, RED);      // 你的那一块最大
        for (let i = 0; i < 4; i++) for (const s of [-1, 1]) tag(s * (0.36 + i * 0.22), g + 2.05, 0.10, 0.42, RED, GOLD);
        for (let i = 0; i < 9; i++) if (stage > 1 || stage > 0 && i % 4 !== 1 || i % 4 === 0)tag(-1.0 + i * 0.25, g + 1.3, 0.095, 0.30, i % 3 ? RED : [0.96, 0.62, 0.16], i % 3 ? GOLD : RED);   // 别人跟着挂的
      }
    }, x, z, f, { w: 1.4, back: 2.6, road: -20 });
    if (t) block(t, -1.35, -0.1, 1.35, 0.1, 2.3);
  }

  // ================= 稻草人 =================
  function scare(id, x, z, f, robe, sash) {
    const t = put({
      id, kind: '稻草人', name: '给稻草人穿衣', was: '扎的稻草人', gift: '稻草人', who: '田叔', grow: 1,
      build(K, g, stage) {
        K.cyl(0, 0, [[g - 0.3, 0.05], [g + 1.95, 0.045]], 7, BROWN, WOOD); K.limb([-0.85, g + 1.42, 0], [0.85, g + 1.42, 0], 0.04, 0.04, 6, BROWN, WOOD);
        if (stage < 0) return;
        K.cyl(0, 0, [[g + 0.42, 0.46], [g + 0.95, 0.31], [g + 1.0, 0.25], [g + 1.45, 0.27], [g + 1.58, 0.12]], 12, robe); K.cyl(0, 0, [[g + 0.92, 0.33], [g + 1.04, 0.29]], 12, sash);
        for (const s of [-1, 1]) {
          K.limb([s * 0.1, g + 1.44, 0], [s * 0.74, g + 1.38, 0], 0.13, 0.19, 9, robe); K.limb([s * 0.72, g + 1.385, 0], [s * 0.78, g + 1.38, 0], 0.2, 0.2, 9, sash);
          for (let i = 0; i < 5; i++) K.limb([s * 0.76, g + 1.38, 0], [s * 1.02, g + 1.28 + i * 0.045, (i - 2) * 0.07], 0.02, 0.008, 4, STRAW);
        }
        K.ball(0, g + 1.80, 0, 0.21, 0.23, STRAW);
        for (const s of [-1, 1]) { K.fan(s * 0.075, g + 1.84, 0.212, 0.026, 0.034, 0, PI * 2, 9, INK); K.fan(s * 0.12, g + 1.755, 0.2, 0.035, 0.024, 0, PI * 2, 9, [0.95, 0.45, 0.32]); }
        K.fan(0, g + 1.77, 0.218, 0.07, 0.045, PI, PI * 2, 8, RED);
        K.cyl(0, 0, [[g + 1.92, 0.50], [g + 2.0, 0.34], [g + 2.18, 0.06]], 14, [0.86, 0.66, 0.30]); K.cyl(0, 0, [[g + 1.99, 0.365], [g + 2.04, 0.30]], 14, sash);
        if (stage > 0) for (const q of [[-0.55, 1.58], [0.48, 1.58], [0.12, 2.2]]) {   // 第二天，麻雀来歇脚
          K.ball(q[0], g + q[1] + 0.07, 0, 0.07, 0.065, [0.58, 0.38, 0.24]); K.ball(q[0] + 0.05, g + q[1] + 0.15, 0.03, 0.045, 0.045, [0.42, 0.26, 0.18]); K.ball(q[0], g + q[1] + 0.05, 0.03, 0.05, 0.05, PAPER); K.limb([q[0] + 0.07, g + q[1] + 0.15, 0.06], [q[0] + 0.11, g + q[1] + 0.145, 0.09], 0.014, 0.003, 4, GOLD); K.limb([q[0] - 0.05, g + q[1] + 0.07, 0], [q[0] - 0.16, g + q[1] + 0.10, -0.02], 0.025, 0.012, 4, [0.42, 0.26, 0.18]);
        }
      }
    }, x, z, f, { w: 0.6, back: 2.6, road: 0.3 });
    if (t) block(t, -0.12, -0.12, 0.12, 0.12, 2);
  }

  // ================= 升帆：岸边的船 =================
  function sail(id, x, z, f, back, who, col) {
    G.addThing({
      id, kind: '升帆', name: '升起船帆', was: '升的帆', gift: '帆', who, grow: 2, T: frame(x, z, f), g: 0, back,
      build(K, g, stage) {
        K.cyl(0, 0, [[0.2, 0.09], [6.3, 0.05]], 8, BROWN, WOOD);
        K.limb([-1.1, 1.72, 0.1], [1.9, 1.72, 0.1], 0.045, 0.045, 6, WOODC, WOOD);
        if (stage < 0) { K.limb([-1.0, 1.9, 0.1], [1.8, 1.9, 0.1], 0.13, 0.13, 9, [0.80, 0.74, 0.60]); for (let i = 0; i < 5; i++) K.limb([-0.75 + i * 0.56, 1.9, 0.1], [-0.70 + i * 0.56, 1.9, 0.1], 0.142, 0.142, 9, BROWN); return; }
        const n = 7, a = i => 1 - 0.055 * i * i / 4, y = i => 1.78 + i * 0.58, v = u => 0.12 + 0.10 * C(u * 0.9);
        for (let i = 0; i < n; i++) {
          for (let j = 0; j < 6; j++) {
            const e = (k, q) => { const u = lerp(-1.1, 1.9, k / 6) * a(q); return [u, y(q) + (u > 0 ? u * 0.09 * q / n : 0), v(u)]; };
            K.quad(e(j, i), e(j + 1, i), e(j + 1, i + 1), e(j, i + 1), col, PLAIN, 0, 0.94 + 0.08 * (i % 2));
          }
          const u1 = -1.1 * a(i), u2 = 1.9 * a(i); K.limb([u1, y(i), v(u1) + 0.02], [u2, y(i) + u2 * 0.09 * i / n, v(u2) + 0.02], 0.03, 0.03, 5, BROWN, WOOD);
        }
        K.leaf(0.45, 3.85, 0.27, 0.62, col[0] > 0.9 && col[2] > 0.6 ? [0.86, 0.36, 0.14] : GOLD);
        if (stage > 0) K.sheet(0.05, 1.25, 6.28, s => 5.95 + 0.16 * s, 0, () => RED, 1, 0.08, 8, 3);
        if (stage > 1) { K.limb([-1.0, 1.55, 0.15], [1.7, 1.55, 0.15], 0.01, 0.01, 4, BROWN); for (let i = 0; i < 6; i++) { K.ball(-0.8 + i * 0.44, 1.32, 0.15, 0.055, 0.17, [0.72, 0.80, 0.84]); K.box(-0.85 + i * 0.44, 1.08, 0.14, -0.75 + i * 0.44, 1.17, 0.16, [0.60, 0.68, 0.74]); } }
      }
    });
  }

  // ================= 河灯：一天比一天多 =================
  function lotus(id, x, north, who) {
    const t = G.addThing({
      id, kind: '河灯', name: '放一把河灯', was: '放的河灯', gift: '河灯', who, grow: 3, T: frame(x, north ? 36 : 44, north ? 2 : 0), g: G.QUAY, back: 1.0,
      build(K, g, stage, rnd) {
        const cols = [[1, 0.52, 0.60], [1, 0.74, 0.42], [1, 0.84, 0.86]];
        // 栏杆上一根小灯架：没放时叠着三盏折好的灯，放完留一盏大的
        K.limb([0.62, g + 0.8, 0.15], [0.62, g + 1.37, 0.15], 0.022, 0.022, 6, BROWN, WOOD); K.cyl(0.62, 0.15, [[g + 1.33, 0.05], [g + 1.38, 0.12]], 9, BROWN, WOOD);
        if (stage < 0) { for (let i = 0; i < 3; i++) K.lotus(0.62, g + 1.38 + i * 0.09, 0.15, 0.16 - i * 0.02, cols[i], i * 0.3); return; }
        K.lotus(0.62, g + 1.38, 0.15, 0.24, cols[0], 0.2);
        const pts = [];
        for (let k = 0; k < 1500 && pts.length < 10 + stage * 3; k++) {
          const u = (rnd() * 2 - 1) * (pts.length < 10 ? 4.4 : 6.2), v = -5.0 - rnd() * 1.35;
          if (pts.some(p => Math.hypot(p[0] - u, p[1] - v) < (k < 900 ? 1.14 : 0.95))) continue;
          pts.push([u, v]);
        }
        pts.forEach((p, i) => { K.cyl(p[0], p[1], [[-0.05, 0.50], [0.05, 0.55]], 11, GREEN); K.lotus(p[0], 0.05, p[1], 0.57, cols[i % 3], i); });
      }
    });
    for (const s of [-1.9, 1.9]) shine(t, s, 0.55, -5.7, 2.2, 8, 0.9);
    shine(t, 0.62, G.QUAY + 1.5, 0.15, 0.8, 4, 0.4);
  }

  // ================= 放在哪 =================
  lotus('lotus-1', -14, true, '小满'); lotus('lotus-2', -42, true, '竹生'); lotus('lotus-3', 13, false, '沈掌柜'); lotus('lotus-4', 65, false, '白先生');
  sail('sail-1', -8.8, 98.4, 1, 5.6, '鱼伯', [0.92, 0.42, 0.16]); sail('sail-2', -72.3, 39.4, 2, 4.4, '田叔', [0.30, 0.52, 0.66]); sail('sail-3', -21.9, 95, 2, 3.9, '大壮', [0.96, 0.88, 0.70]);
  screen('screen-1', 82, -7, 0, 0, '山海'); screen('screen-2', -4.8, 28.4, 2, 1, '大银杏'); screen('screen-3', 64, -69, 0, 2, '双鱼');
  wish('wish-1', -8.8, -77.5, 1, '云师傅'); wish('wish-2', 8.8, -77.5, 3, '小满');
  scare('scare-1', -77.8, 9.4, 2, [0.86, 0.24, 0.18], GOLD); scare('scare-2', -88.5, 2.6, 0, [0.26, 0.42, 0.70], [0.96, 0.92, 0.80]);
  cloth('cloth-1', 32, 90.4, 2, '麦婶', [[0.18, 0.32, 0.62], [0.90, 0.36, 0.14], [0.18, 0.32, 0.62]]); cloth('cloth-2', -44, 24.5, 2, '阿橘', [[0.94, 0.56, 0.14], [0.70, 0.16, 0.16], [0.94, 0.56, 0.14]]);
  cloth('cloth-3', 38, -30, 3, '竹生', [[0.30, 0.52, 0.28], [0.20, 0.36, 0.60], [0.30, 0.52, 0.28]]);
  tree('tree-1', -17, 89, 2, '桂花', '大壮'); tree('tree-2', 11.8, 20.8, 3, '红枫', '阿橘'); tree('tree-3', 63, 11.5, 2, '柿子树', '麦婶'); tree('tree-4', 7.5, -58.5, 3, '梅树', '云师傅'); tree('tree-5', -62.5, 10, 1, '银杏', '田叔');
  lamp('lamp-1', -71, -30, 1, '竹生'); lamp('lamp-2', 60, -58, 1, '云师傅'); lamp('lamp-3', 2.6, -106.5, 3, '云师傅'); lamp('lamp-4', -58.5, 31, 1, '田叔'); lamp('lamp-5', 80, -1, 2, '白先生');

  // 住人的家：门帘。要等大家挑好房子（deeds.js 里调用）
  G.addCurtain = function (p) {
    const h = p.house, T0 = frame(h.cx, h.cz, h.f), V = h.d / 2, pale = Math.min(...p.look.top) > 0.65;
    const c = pale ? p.look.sash : p.look.top, e = pale ? PAPER : p.look.sash;   // 衣服太浅的，用腰带的颜色
    // 门前有坡时换个远近，让门帘尽量在眼前
    let back = 1.8, best = 9;
    for (let v = 1.8; v < 3.7; v += 0.2) {
      const q = T0(h.doorU, V + v);
      if (!room(q[0], q[1], 0.32)) break;
      const up = Math.abs((h.h + 1.85 - ground(q[0], q[1]) - 1.62) / (v - 0.2)) + Math.abs(v - 2.5) * 0.12;
      if (up < best) { best = up; back = v; }
    }
    G.addThing({
      id: 'door-' + p.id, kind: '门帘', name: '给' + p.name + '挂门帘', was: '挂的门帘', gift: '门帘', who: p.name, grow: 1, T: (u, v) => T0(h.doorU + u, V + v), g: h.h, back,
      build(K, g, stage) {
        K.limb([-1.0, g + 2.4, 0.2], [1.0, g + 2.4, 0.2], 0.028, 0.028, 6, [0.76, 0.68, 0.38], WOOD);
        if (stage < 0) { K.limb([-0.8, g + 2.32, 0.2], [0.8, g + 2.32, 0.2], 0.07, 0.07, 8, c); for (const u of [-0.5, 0.5]) K.limb([u - 0.03, g + 2.32, 0.2], [u + 0.03, g + 2.32, 0.2], 0.078, 0.078, 8, e); return; }
        for (const s of [-1, 1]) {                   // 中间短两边长，人从中间过
          const low = q => { const o = s < 0 ? 1 - q : q; return g + 1.80 - 0.75 * smooth(0.45, 1, o); };
          K.sheet(s < 0 ? -0.93 : 0.02, s < 0 ? -0.02 : 0.93, g + 2.42, low, 0.2, (q, d) => d > 0.84 ? e : c, 0.6, 0.035, 12, 12);
          K.leaf(s * 0.42, g + 2.12, 0.27, 0.17, c[0] > 0.85 && c[1] > 0.6 ? e : GOLD, LEAF, 0.2);
        }
        if (stage > 0) for (const s of [-1, 1]) {    // 第二天，主人在门边挂了一串柿子
          K.box(s * 1.2 - 0.012, g + 0.95, 0.19, s * 1.2 + 0.012, g + 2.1, 0.21, BROWN);
          for (let i = 0; i < 6; i++) { const y = g + 1.05 + i * 0.17; K.ball(s * 1.2, y, 0.2, 0.085, 0.07, [1, 0.50, 0.12]); K.box(s * 1.2 - 0.035, y + 0.06, 0.165, s * 1.2 + 0.035, y + 0.078, 0.235, GREEN); }
        }
      }
    });
  };

  G.indexSolids();
})();
