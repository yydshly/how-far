'use strict';
// 岛的地图：轮廓、路、水巷、桥、房子的位置、地面高度。
// 这里只有数据，不画东西。坐标：x 向东，z 向南，y 朝上，单位米，海面 y=0。
(function () {
  const { clamp, lerp, smooth, rng, fbm } = MX;
  const G = window.G;
  const QUAY = G.QUAY = 1.9;                       // 码头和平地的高度
  const X0 = -112, Z0 = -132, NX = 224, NZ = 252, VW = NX + 1; // 1 米一格
  G.grid = { X0, Z0, NX, NZ };

  // 岛的轮廓，所有边都横平竖直，沿边是石栏
  const OUT = G.outline = [[-4, 92], [-4, 114], [4, 114], [4, 92], [48, 92], [48, 84], [78, 84], [78, 66], [96, 66], [96, -20],
    [88, -20], [88, -70], [76, -70], [76, -98], [56, -98], [56, -114], [28, -114], [28, -124], [-24, -124], [-24, -114],
    [-54, -114], [-54, -100], [-78, -100], [-78, -74], [-92, -74], [-92, -24], [-102, -24], [-102, 62], [-84, 62],
    [-84, 80], [-52, 80], [-52, 92]];
  G.inside = function (x, z) {
    let c = false;
    for (let i = 0, j = OUT.length - 1; i < OUT.length; j = i++) {
      const a = OUT[i], b = OUT[j];
      if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  };

  // 天然的山形：中间偏北一座缓坡小山，山顶平
  const HILL = G.hill = { x: 0, z: -72, flat: 13 };
  const raw = G.raw = function (x, z) {
    const d = Math.hypot(x - HILL.x, z - HILL.z), u = clamp(1 - (d - HILL.flat) / 90, 0, 1);
    const bump = (fbm(x * 0.035 + 7, z * 0.035 + 3, 11) - 0.4) * 2.2 * smooth(28, 4, z) * smooth(14, 36, d);
    return QUAY + 17 * u * u * (3 - 2 * u) + bump;
  };

  // 水巷横穿全岛，三座桥跨过去
  G.canal = { z1: 36, z2: 44 };
  G.bridges = [{ x: 0, half: 2.5, rise: 1.7 }, { x: -55, half: 1.7, rise: 1.3 }, { x: 55, half: 1.7, rise: 1.3 }];
  for (const b of G.bridges) {
    b.z1 = 33; b.z2 = 47; b.rail = 0.3;
    b.h = [];
    for (let i = 0; i <= 28; i++) b.h.push(QUAY + b.rise * Math.pow(Math.sin(Math.PI * i / 28), 2));
  }
  G.deck = function (b, z) {
    const t = clamp((z - b.z1) * 2, 0, 28), i = Math.min(27, Math.floor(t));
    return lerp(b.h[i], b.h[i + 1], t - i);
  };

  // ---- 路 ----
  const ROADS = [
    { name: '南街', half: 3, kind: 'shop', pts: [[0, 92], [0, 47]] },
    { name: '上山街', half: 3, kind: 'mix', pts: [[0, 33], [0, 18], [0, 6], [-9, -8], [-12, -22], [-5, -36], [0, -47], [0, -60]] },
    { name: '东路', half: 2.1, kind: 'home', pts: [[8, 18], [30, 17], [55, 14], [74, 2], [76, -26], [64, -50], [40, -64], [12, -71]] },
    { name: '西路', half: 2.1, kind: 'home', pts: [[-8, 18], [-32, 20], [-55, 17], [-60, 0], [-66, -26], [-58, -54], [-36, -67], [-12, -71]] },
    { name: '东横巷', half: 1.6, kind: 'home', pts: [[3, 70], [55, 70]] },
    { name: '西横巷', half: 1.6, kind: 'home', pts: [[-3, 70], [-55, 70]] },
    { name: '码头路', half: 2.1, kind: 'home', pts: [[-55, 47], [-55, 70], [-34, 85], [0, 86], [34, 86], [55, 72], [55, 47]] },
    { name: '东桥路', half: 2, kind: 'home', pts: [[55, 33], [55, 14]] },
    { name: '西桥路', half: 2, kind: 'home', pts: [[-55, 33], [-55, 17]] },
    { name: '东坡巷', half: 1.7, kind: 'home', pts: [[30, 17], [34, -2], [32, -22], [46, -40], [66, -46]] },
    { name: '西坡巷', half: 1.7, kind: 'home', pts: [[-32, 20], [-34, 0], [-32, -20], [-44, -40], [-60, -50]] },
    { name: '望北路', half: 1.6, kind: '', pts: [[0, -82], [0, -109]] },
    { name: '竹径', half: 1.1, kind: '', pts: [[-66, -26], [-78, -36], [-84, -50], [-74, -62], [-58, -54]] },
    { name: '田埂', half: 1.1, kind: '', pts: [[-60, 6], [-80, 6], [-98, 6]] },
    { name: '海亭路', half: 1.3, kind: '', pts: [[75, -4], [86, -4]] },
    { name: '塔路', half: 1.4, kind: '', pts: [[62, -52], [60, -64], [58, -72]] }
  ];
  function curve(pts) {
    const out = [], n = pts.length;
    for (let i = 0; i < n - 1; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(n - 1, i + 2)];
      const k = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) * 2));
      for (let j = 0; j < k; j++) {
        const t = j / k, t2 = t * t, t3 = t2 * t;
        const f = q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3);
        out.push({ x: f(0), z: f(1) });
      }
    }
    out.push({ x: pts[n - 1][0], z: pts[n - 1][1] });
    for (let i = 0; i < out.length; i++) {
      const p = out[Math.max(0, i - 1)], q = out[Math.min(out.length - 1, i + 1)];
      const l = Math.hypot(q.x - p.x, q.z - p.z) || 1;
      out[i].nx = -(q.z - p.z) / l; out[i].nz = (q.x - p.x) / l;   // 路的侧向
    }
    return out;
  }
  for (const r of ROADS) r.line = curve(r.pts);
  G.roads = ROADS;

  // 每个格点到最近路面边缘的距离（负数表示在路面上）
  const RD = new Float32Array(VW * (NZ + 1)).fill(9);
  for (const r of ROADS) for (const p of r.line) {
    const i0 = Math.max(0, Math.ceil(p.x - 12 - X0)), i1 = Math.min(NX, Math.floor(p.x + 12 - X0));
    const j0 = Math.max(0, Math.ceil(p.z - 12 - Z0)), j1 = Math.min(NZ, Math.floor(p.z + 12 - Z0));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = Math.hypot(i + X0 - p.x, j + Z0 - p.z) - r.half, q = j * VW + i;
      if (d < RD[q]) RD[q] = d;
    }
  }
  const SQUARE = G.square = { x: 0, z: 18, r: 11 };
  const rectD = (x, z, x1, z1, x2, z2) => {
    const dx = Math.max(x1 - x, x - x2), dz = Math.max(z1 - z, z - z2);
    return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz);
  };
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
    const x = i + X0, z = j + Z0, q = j * VW + i;
    RD[q] = Math.min(RD[q], Math.hypot(x - SQUARE.x, z - SQUARE.z) - SQUARE.r, Math.hypot(x - HILL.x, z - HILL.z) - 10,
      rectD(x, z, -24, 81, 24, 93), rectD(x, z, -5, 90, 5, 116));
  }
  G.roadDist = function (x, z) {
    const u = clamp(x - X0, 0, NX - 0.001), v = clamp(z - Z0, 0, NZ - 0.001);
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = j * VW + i;
    return lerp(lerp(RD[q], RD[q + 1], a), lerp(RD[q + VW], RD[q + VW + 1], a), b);
  };

  // ---- 特别的地方（房子不能占） ----
  G.places = {
    pier: { x: 0, z: 107 }, gate: { x: 0, z: 79 }, square: { x: 0, z: 18 }, moon: { x: 0, z: -53 }, tree: { x: 0, z: -72 },
    pagoda: { x: 58, z: -78 }, seaPavilion: { x: 87, z: -4 }, bell: { x: 0, z: -113 },
    field: { x1: -98, z1: -16, x2: -68, z2: 28 }, bamboo: { x1: -91, z1: -71, x2: -69, z2: -30 }
  };
  const ZONES = [[-8, 74, 8, 83],[-27, -99, 27, -49], [-100, -18, -66, 30], [-92, -72, -69, -29], [48, -88, 68, -66],
    [80, -11, 95, 3], [-9, -123, 9, -103]];

  // ---- 房子：沿路自动排，门对着路 ----
  // f 是门的朝向：0 南 1 东 2 北 3 西
  const rnd = rng(20261);
  const houses = G.houses = [];
  function fits(cx, cz, hx, hz) {
    const slope = cz < 28, gapR = slope ? 2.2 : 0.8, gapH = slope ? 6 : 2.2;
    if (cz + hz > 33 && cz - hz < 47) return false;
    for (const q of ZONES) if (cx + hx > q[0] && cx - hx < q[2] && cz + hz > q[1] && cz - hz < q[3]) return false;
    for (const o of houses) if (Math.abs(cx - o.cx) < hx + o.hx + gapH && Math.abs(cz - o.cz) < hz + o.hz + gapH) return false;
    for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) {
      const a = i / 5 - 1, b = j / 5 - 1;
      if (!G.inside(cx + a * (hx + 2.2), cz + b * (hz + 2.2))) return false;
      if (G.roadDist(cx + a * hx, cz + b * hz) < gapR) return false;
    }
    return true;
  }
  function tryHouse(road, p, side) {
    const nx = p.nx * side, nz = p.nz * side, alongX = Math.abs(nx) > Math.abs(nz);
    const w = road.kind === 'shop' ? 7.7 + rnd() * 1.2 : 8 + rnd() * 2.2, d = 6.8 + rnd() * 1.1;
    const f = alongX ? (nx > 0 ? 3 : 1) : (nz > 0 ? 2 : 0);
    const hx = alongX ? d / 2 : w / 2, hz = alongX ? w / 2 : d / 2;
    const start = road.half + (p.z < 28 ? 2.3 : 0.9) + d / 2;
    for (let o = 0; o <= 4; o += 0.5) {
      const cx = p.x + nx * (start + o), cz = p.z + nz * (start + o);
      if (!fits(cx, cz, hx, hz)) continue;
      const t = rnd();
      let kind = t < 0.72 ? 0 : 2;                 // 0 马头墙民居 1 铺子 2 两层木楼
      if (road.kind === 'shop') kind = t < 0.65 ? 1 : 2;
      else if (road.kind === 'mix') kind = t < 0.4 ? 1 : t < 0.75 ? 0 : 2;
      const doorU = kind === 1 ? 0 : [-1.2, 0, 1.2][Math.floor(rnd() * 3)];
      houses.push({ id: houses.length, cx, cz, w, d, hx, hz, f, kind, doorU, h: raw(p.x, p.z), road: road.name });
      return true;
    }
    return false;
  }
  for (const r of ROADS) {
    if (!r.kind) continue;
    for (let i = 6; i < r.line.length - 4 && houses.length < 70; i += 2) for (const s of [1, -1]) tryHouse(r, r.line[i], s);
  }
  // 局部坐标：u 沿门面，v 朝门外；返回世界里的 [x, z]
  G.frame = function (cx, cz, f) {
    return f === 0 ? (u, v) => [cx + u, cz + v] : f === 1 ? (u, v) => [cx + v, cz - u]
      : f === 2 ? (u, v) => [cx - u, cz - v] : (u, v) => [cx - v, cz + u];
  };
  for (const h of houses) {
    const T = G.frame(h.cx, h.cz, h.f);
    h.door = T(h.doorU, h.d / 2); h.front = T(h.doorU, h.d / 2 + 1.2); h.room = T(h.doorU, h.d / 2 - 1.3);
  }
  G.houseAt = function (x, z) {
    for (const h of houses) if (Math.abs(x - h.cx) < h.hx && Math.abs(z - h.cz) < h.hz) return h;
    return null;
  };

  // ---- 垫平：房子和大建筑脚下 ----
  const pads = [];
  const pad = (x1, z1, x2, z2, h, m, road) => pads.push({ x1, z1, x2, z2, h, m, road });
  pad(-98, -16, -68, 28, QUAY, 6, false);
  pad(-17, -55, 17, -51, raw(0, -53), 3, false);
  pad(52, -84, 64, -72, raw(58, -78), 4, false);
  pad(83, -8, 91, 0, raw(87, -4), 3, false);
  pad(-4.5, -117.5, 4.5, -108.5, raw(0, -113), 4, false);
  for (const h of houses) pad(h.cx - h.hx - 1, h.cz - h.hz - 1, h.cx + h.hx + 1, h.cz + h.hz + 1, h.h, 3, true);

  const H = G.H = new Float32Array(VW * (NZ + 1));
  {
    const sw = new Float64Array(H.length), sh = new Float64Array(H.length), mw = new Float64Array(H.length);
    for (const p of pads) {
      const i0 = Math.max(0, Math.floor(p.x1 - p.m - X0)), i1 = Math.min(NX, Math.ceil(p.x2 + p.m - X0));
      const j0 = Math.max(0, Math.floor(p.z1 - p.m - Z0)), j1 = Math.min(NZ, Math.ceil(p.z2 + p.m - Z0));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const q = j * VW + i;
        let w = 1 - smooth(0, p.m, Math.max(0, rectD(i + X0, j + Z0, p.x1, p.z1, p.x2, p.z2)));
        if (p.road) w *= smooth(0, 1.2, RD[q]);      // 路面保持顺坡，不被房基打断
        if (w <= 0) continue;
        const k = w / (1.0001 - w);
        sw[q] += k; sh[q] += k * p.h; if (w > mw[q]) mw[q] = w;
      }
    }
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const q = j * VW + i, z = j + Z0;
      let h = raw(i + X0, z);
      if (sw[q] > 0) h = lerp(h, sh[q] / sw[q], mw[q]);
      if (z > G.canal.z1 && z < G.canal.z2) h = -2;
      H[q] = h;
    }
  }

  // 地面高度：和画出来的三角形完全一致；桥面单独算
  G.ground = function (x, z) {
    for (const b of G.bridges) if (z >= b.z1 && z <= b.z2 && Math.abs(x - b.x) <= b.half + b.rail) return G.deck(b, z);
    const u = clamp(x - X0, 0, NX - 1e-6), v = clamp(z - Z0, 0, NZ - 1e-6);
    const i = Math.floor(u), j = Math.floor(v), fx = u - i, fz = v - j, q = j * VW + i;
    const a = H[q], b = H[q + 1], c = H[q + VW], d = H[q + VW + 1];
    return fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
  };

  // ---- 大家在屋外做事站的地方 [x, z, 脸朝哪]：人（people.js）来这里，能做的事（things.js）让开这里 ----
  const NORTH = 0, EAST = Math.PI / 2, SOUTH = Math.PI, WEST = -Math.PI / 2;
  G.work = {
    stallW: [-7.95, 11.6, EAST], stallE: [8.15, 26, WEST], wellS: [7.6, 12.85, NORTH], wellN: [7.6, 10.35, SOUTH],
    corner: [2.6, 9.6, WEST], lawn: [3, 20.5, NORTH], play: [-2.5, 14, EAST], canal: [6.5, 35.12, SOUTH], buy: [-6.48, 11.6, WEST],
    net: [-7.5, 88.3, SOUTH], market: [-12.5, 87, NORTH], fish: [-3.3, 108.5, WEST],
    crates: [12.2, 88.9, SOUTH], load: [3.2, 102, EAST], rest: [8.5, 88, SOUTH], gate: [1.7, 75.6, WEST],
    field1: [-73.5, 8.8, SOUTH], field2: [-82, 8.9, NORTH], field3: [-79.5, 1.8, WEST],
    steps: [1.8, -50.2, WEST], tree: [1.2, -68.4, NORTH], bench: [5.2, -67.42, NORTH], lamp: [1.62, -85, EAST], path: [-0.5, -87.5, WEST],
    bell: [0, -111.97, NORTH],
    sword: [78.5, -4.6, SOUTH], table: [86, -4, EAST], sea: [88.48, -4, EAST], bloom: [71.5, 5, SOUTH],
    grove: [-78, -36, WEST], shoots: [-84, -50, WEST]
  };

  // ---- 挡人的方块 ----
  const solids = G.solidList = [];
  G.solid = function (x1, y1, z1, x2, y2, z2) {
    solids.push({ x1: Math.min(x1, x2), y1: Math.min(y1, y2), z1: Math.min(z1, z2), x2: Math.max(x1, x2), y2: Math.max(y1, y2), z2: Math.max(z1, z2) });
  };
  // 圆的东西用三个方块拼
  G.roundSolid = function (x, z, r, y1, y2) {
    if (r < 0.3) { G.solid(x - r, y1, z - r, x + r, y2, z + r); return; }
    const a = r * 0.42, b = r * 0.74;
    G.solid(x - r, y1, z - a, x + r, y2, z + a);
    G.solid(x - a, y1, z - r, x + a, y2, z + r);
    G.solid(x - b, y1, z - b, x + b, y2, z + b);
  };
  // 按 4 米格子分好，走路时只查脚边的
  const CELL = 4, NEAR = 0.6, cells = new Map(), NONE = [];
  G.indexSolids = function () {
    cells.clear();
    for (const s of solids) {
      const a0 = Math.floor((s.x1 - NEAR) / CELL), a1 = Math.floor((s.x2 + NEAR) / CELL);
      const b0 = Math.floor((s.z1 - NEAR) / CELL), b1 = Math.floor((s.z2 + NEAR) / CELL);
      for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) {
        const k = a * 4096 + b; let l = cells.get(k);
        if (!l) cells.set(k, l = []);
        l.push(s);
      }
    }
  };
  G.near = (x, z) => cells.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) || NONE;
})();
