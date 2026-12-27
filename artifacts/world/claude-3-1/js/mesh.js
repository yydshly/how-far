'use strict';
// 造形状的工具：所有看得见的东西都由这里的方块、圆柱、叶团拼成。
// 每个顶点 20 字节：位置(3 浮点) 法线+参数(4 字节) 颜色+材质(4 字节)
(function () {
  const { norm, cross, clamp } = MX;
  const G = window.G = window.G || {};
  G.MAT = { PLAIN: 0, PLASTER: 1, TILE: 2, STONE: 3, WOOD: 4, LEAF: 5, GLOW: 6, INNER: 7, GROUND: 8, BARK: 9 };

  class Chunk {
    constructor() {
      this.n = 0; this.ni = 0; this.buf = null;
      this.idx = new Uint32Array(1536);
      this.lo = [1e9, 1e9, 1e9]; this.hi = [-1e9, -1e9, -1e9];
      this.alloc(512);
    }
    alloc(cap) {
      const b = new ArrayBuffer(cap * 20);
      if (this.buf) new Uint8Array(b).set(new Uint8Array(this.buf));
      this.buf = b; this.cap = cap;
      this.f = new Float32Array(b); this.i8 = new Int8Array(b); this.u8 = new Uint8Array(b);
    }
    vert(x, y, z, nx, ny, nz, p, c, k, m) {
      if (this.n === this.cap) this.alloc(this.cap * 2);
      const n = this.n++, f = n * 5, b = n * 20;
      this.f[f] = x; this.f[f + 1] = y; this.f[f + 2] = z;
      this.i8[b + 12] = Math.round(nx * 127); this.i8[b + 13] = Math.round(ny * 127);
      this.i8[b + 14] = Math.round(nz * 127); this.i8[b + 15] = Math.round(clamp(p, 0, 1) * 127);
      this.u8[b + 16] = clamp(c[0] * k, 0, 1) * 255; this.u8[b + 17] = clamp(c[1] * k, 0, 1) * 255;
      this.u8[b + 18] = clamp(c[2] * k, 0, 1) * 255; this.u8[b + 19] = m * 20;
      const lo = this.lo, hi = this.hi;
      if (x < lo[0]) lo[0] = x; if (y < lo[1]) lo[1] = y; if (z < lo[2]) lo[2] = z;
      if (x > hi[0]) hi[0] = x; if (y > hi[1]) hi[1] = y; if (z > hi[2]) hi[2] = z;
      return n;
    }
    tri(a, b, c) {
      if (this.ni + 3 > this.idx.length) {
        const t = new Uint32Array(this.idx.length * 2); t.set(this.idx); this.idx = t;
      }
      this.idx[this.ni++] = a; this.idx[this.ni++] = b; this.idx[this.ni++] = c;
    }
  }

  class Builder {
    constructor(size) { this.size = size; this.map = new Map(); this.fixed = null; }
    list() { return this.fixed ? [this.fixed] : Array.from(this.map.values()); }
    at(x, z) {
      if (this.fixed) return this.fixed;
      const key = Math.floor(x / this.size) * 4096 + Math.floor(z / this.size);
      let c = this.map.get(key);
      if (!c) { c = new Chunk(); this.map.set(key, c); }
      return c;
    }
    quad(a, b, c, d, col, mat, p = 0, k = 1) {
      const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
        ad = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
      let n = cross(ab, ac);
      if (Math.hypot(n[0], n[1], n[2]) < 1e-9) n = cross(ac, ad);
      n = norm(n);
      const h = this.at((a[0] + c[0]) / 2, (a[2] + c[2]) / 2);
      const i = h.vert(a[0], a[1], a[2], n[0], n[1], n[2], p, col, k, mat);
      h.vert(b[0], b[1], b[2], n[0], n[1], n[2], p, col, k, mat);
      h.vert(c[0], c[1], c[2], n[0], n[1], n[2], p, col, k, mat);
      h.vert(d[0], d[1], d[2], n[0], n[1], n[2], p, col, k, mat);
      h.tri(i, i + 1, i + 2); h.tri(i, i + 2, i + 3);
    }
    box(x1, y1, z1, x2, y2, z2, col, mat, p = 0, k = 1) {
      const h = this.at((x1 + x2) / 2, (z1 + z2) / 2);
      const face = (A, B, C, D, nx, ny, nz) => {
        const i = h.vert(A[0], A[1], A[2], nx, ny, nz, p, col, k, mat);
        h.vert(B[0], B[1], B[2], nx, ny, nz, p, col, k, mat);
        h.vert(C[0], C[1], C[2], nx, ny, nz, p, col, k, mat);
        h.vert(D[0], D[1], D[2], nx, ny, nz, p, col, k, mat);
        h.tri(i, i + 1, i + 2); h.tri(i, i + 2, i + 3);
      };
      const a = [x1, y1, z1], b = [x2, y1, z1], c = [x2, y1, z2], d = [x1, y1, z2],
        e = [x1, y2, z1], f = [x2, y2, z1], g = [x2, y2, z2], j = [x1, y2, z2];
      face(e, j, g, f, 0, 1, 0); face(a, b, c, d, 0, -1, 0);
      face(d, c, g, j, 0, 0, 1); face(b, a, e, f, 0, 0, -1);
      face(c, b, f, g, 1, 0, 0); face(a, d, j, e, -1, 0, 0);
    }
    // 竖直的圆柱或圆台：levels = [[高度, 半径], ...]
    cyl(x, z, levels, sides, col, mat, p = 0, k = 1, wob = 0) {
      const h = this.at(x, z), L = levels.length, base = h.n;
      for (let i = 0; i < L; i++) {
        const lo = levels[Math.max(0, i - 1)], hi = levels[Math.min(L - 1, i + 1)];
        const dy = hi[0] - lo[0], dr = hi[1] - lo[1];
        const l = Math.hypot(dy, dr) || 1, nr = dy / l, ny = -dr / l;
        for (let j = 0; j <= sides; j++) {
          const a = j / sides * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
          const r = levels[i][1] * (1 + wob * Math.sin((j % sides) * 2.4 + 1.3));
          h.vert(x + c * r, levels[i][0], z + s * r, c * nr, ny, s * nr, p, col, k, mat);
        }
      }
      const w = sides + 1;
      for (let i = 0; i < L - 1; i++) for (let j = 0; j < sides; j++) {
        const q = base + i * w + j;
        h.tri(q, q + w, q + 1); h.tri(q + 1, q + w, q + w + 1);
      }
      // 上盖
      const t = levels[L - 1];
      if (t[1] > 0.02) {
        const m = h.vert(x, t[0], z, 0, 1, 0, p, col, k, mat), s0 = h.n;
        for (let j = 0; j <= sides; j++) {
          const a = j / sides * Math.PI * 2;
          h.vert(x + Math.cos(a) * t[1], t[0], z + Math.sin(a) * t[1], 0, 1, 0, p, col, k, mat);
        }
        for (let j = 0; j < sides; j++) h.tri(m, s0 + j + 1, s0 + j);
      }
    }
    // 任意方向的枝条
    limb(a, b, r0, r1, sides, col, mat, k = 1) {
      const d = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      const u = norm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(d, u);
      const h = this.at((a[0] + b[0]) / 2, (a[2] + b[2]) / 2), base = h.n;
      for (let e = 0; e < 2; e++) {
        const o = e ? b : a, r = e ? r1 : r0;
        for (let j = 0; j <= sides; j++) {
          const t = j / sides * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
          const n = [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s];
          h.vert(o[0] + n[0] * r, o[1] + n[1] * r, o[2] + n[2] * r, n[0], n[1], n[2], 0, col, k, mat);
        }
      }
      const w = sides + 1;
      for (let j = 0; j < sides; j++) {
        h.tri(base + j, base + w + j, base + j + 1); h.tri(base + j + 1, base + w + j, base + w + j + 1);
      }
    }
    // 椭球；rough 让表面凹凸（石头用）
    ball(cx, cy, cz, rx, ry, rz, nu, nv, col, mat, p = 0, k = 1, rough = 0, seed = 0) {
      const h = this.at(cx, cz), base = h.n;
      for (let i = 0; i <= nv; i++) {
        const t = i / nv * Math.PI, y = Math.cos(t), s = Math.sin(t);
        for (let j = 0; j <= nu; j++) {
          const a = j / nu * Math.PI * 2, x = Math.cos(a) * s, z = Math.sin(a) * s;
          const w = 1 - rough * MX.hash(i, i === 0 || i === nv ? 0 : j % nu, seed);
          const n = norm([x / rx, y / ry, z / rz]);
          h.vert(cx + x * rx * w, cy + y * ry * w, cz + z * rz * w, n[0], n[1], n[2], p, col, k, mat);
        }
      }
      const w = nu + 1;
      for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) {
        const q = base + i * w + j;
        h.tri(q, q + 1, q + w); h.tri(q + 1, q + w + 1, q + w);
      }
    }
    // 一团叶子：里面一个暗的芯，外面一层小叶片
    leaves(cx, cy, cz, rx, ry, rz, count, size, c1, c2, rnd, sway, core = true) {
      const LEAF = G.MAT.LEAF;
      if (core) this.ball(cx, cy, cz, rx * 0.84, ry * 0.84, rz * 0.84, 8, 5, c1, LEAF, sway * 0.6, 0.62);
      const h = this.at(cx, cz);
      for (let i = 0; i < count; i++) {
        const y = 1 - 2 * (i + 0.5) / count, r = Math.sqrt(1 - y * y), a = i * 2.39996 + rnd() * 0.5;
        const d = [Math.cos(a) * r, y, Math.sin(a) * r], f = 0.82 + rnd() * 0.3;
        const x0 = cx + d[0] * rx * f, y0 = cy + d[1] * ry * f, z0 = cz + d[2] * rz * f;
        const t1 = norm(cross(d, [rnd() - 0.5, rnd() - 0.5, rnd() - 0.499]));
        const t2 = cross(d, t1), tl = (rnd() - 0.5) * 1.5;
        t2[0] += d[0] * tl; t2[1] += d[1] * tl; t2[2] += d[2] * tl;
        const s = size * (0.65 + rnd() * 0.7), m = rnd();
        const col = [c1[0] + (c2[0] - c1[0]) * m, c1[1] + (c2[1] - c1[1]) * m, c1[2] + (c2[2] - c1[2]) * m];
        const k = 0.8 + 0.24 * d[1] + 0.12 * rnd();
        const n = norm([d[0], d[1] + 0.25, d[2]]);
        const q = h.vert(x0 + t1[0] * s, y0 + t1[1] * s, z0 + t1[2] * s, n[0], n[1], n[2], sway, col, k, LEAF);
        h.vert(x0 + t2[0] * s * 0.8, y0 + t2[1] * s * 0.8, z0 + t2[2] * s * 0.8, n[0], n[1], n[2], sway, col, k, LEAF);
        h.vert(x0 - t1[0] * s, y0 - t1[1] * s, z0 - t1[2] * s, n[0], n[1], n[2], sway, col, k, LEAF);
        h.vert(x0 - t2[0] * s * 0.8, y0 - t2[1] * s * 0.8, z0 - t2[2] * s * 0.8, n[0], n[1], n[2], sway, col, k, LEAF);
        h.tri(q, q + 1, q + 2); h.tri(q, q + 2, q + 3);
      }
    }
    // 一丛草：几片尖叶，只有叶尖随风动
    tuft(x, y, z, hgt, spread, blades, c1, c2, rnd) {
      const h = this.at(x, z), LEAF = G.MAT.LEAF;
      for (let i = 0; i < blades; i++) {
        const a = rnd() * 6.283, c = Math.cos(a), s = Math.sin(a), o = rnd() * spread * 0.5;
        const bx = x + c * o, bz = z + s * o, w = 0.022 + rnd() * 0.02, hh = hgt * (0.65 + rnd() * 0.5), l = spread * (0.3 + rnd() * 0.7);
        const q = h.vert(bx - s * w, y - 0.03, bz + c * w, c * 0.3, 0.95, s * 0.3, 0, c1, 0.8, LEAF);
        h.vert(bx + s * w, y - 0.03, bz - c * w, c * 0.3, 0.95, s * 0.3, 0, c1, 0.8, LEAF);
        h.vert(bx + c * l, y + hh, bz + s * l, c * 0.3, 0.95, s * 0.3, 0.8, c2, 1, LEAF);
        h.tri(q, q + 1, q + 2);
      }
    }
  }
  G.Chunk = Chunk; G.Builder = Builder;
})();
