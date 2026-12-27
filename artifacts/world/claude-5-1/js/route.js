'use strict';
// 认路：在真正挡人的方块之间找一条走得通的路。小人和“跟着走”都用这里。
(function () {
  const { clamp } = MX;
  const G = window.G, { X0, Z0, NX, NZ } = G.grid;
  const TALL = 1.7, CELL = 0.4, W = Math.floor(NX / CELL) + 1, H = Math.floor(NZ / CELL) + 1;
  // 格子留 0.37 米的余地，相邻两格之间走直线时离墙就不会少于 0.3 米
  const ROOM = 0.37, EDGE = 0.33, TIGHT = 0.302;
  const LIMIT = 33;                                  // 换一次地方最多走这么远，1 小时之内走得到

  // 这里站得下一个人吗（离所有挡人的东西至少 r）
  function roomy(x, z, r) {
    if (!G.inside(x, z)) return false;
    const y = G.ground(x, z);
    if (y < 0.5) return false;                       // 水巷里
    for (const s of G.near(x, z)) {
      if (s.y2 <= y + 0.02 || s.y1 >= y + TALL) continue;
      const dx = x - clamp(x, s.x1, s.x2), dz = z - clamp(z, s.z1, s.z2);
      if (dx * dx + dz * dz < r * r) return false;
    }
    return true;
  }
  // 从 a 直走到 b 通不通；a 是已经站着的地方，不再查
  function line(ax, az, bx, bz, r, avoid) {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.1));
    for (let i = 1; i <= n; i++) {
      const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n;
      if (avoid && Math.hypot(x - avoid.x, z - avoid.z) < avoid.r - 0.001) return false;
      if (!roomy(x, z, r)) return false;
    }
    return true;
  }

  const known = new Uint8Array(W * H);               // 0 没查过 1 能站 2 不能站
  function open(q) {
    if (!known[q]) known[q] = roomy(X0 + (q % W) * CELL, Z0 + Math.floor(q / W) * CELL, ROOM) ? 1 : 2;
    return known[q] === 1;
  }

  // ---- 从小到大取数的堆 ----
  const hk = [], hv = [];
  function push(k, v) {
    let i = hk.length;
    hk.push(k); hv.push(v);
    while (i > 0) {
      const q = (i - 1) >> 1;
      if (hk[q] <= k) break;
      hk[i] = hk[q]; hv[i] = hv[q]; i = q;
    }
    hk[i] = k; hv[i] = v;
  }
  function pop() {
    const v = hv[0], k = hk.pop(), u = hv.pop(), n = hk.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && hk[c + 1] < hk[c]) c++;
        if (hk[c] >= k) break;
        hk[i] = hk[c]; hv[i] = hv[c]; i = c;
      }
      hk[i] = k; hv[i] = u;
    }
    return v;
  }

  function pack(pts) {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { pts, cum, len: cum[cum.length - 1] };
  }

  const gs = new Float64Array(W * H), from = new Int32Array(W * H), mark = new Int32Array(W * H), done = new Int32Array(W * H);
  let run = 0;
  // 找路。limit：再远就不找了；avoid：{ x, z, r } 要绕开的一个圆；找不到返回 null
  function find(ax, az, bx, bz, limit, avoid, tight = TIGHT) {
    if (Math.hypot(bx - ax, bz - az) > limit) return null;
    if (line(ax, az, bx, bz, tight, avoid)) return pack([[ax, az], [bx, bz]]);
    run++; hk.length = 0; hv.length = 0;
    const cx = q => X0 + (q % W) * CELL, cz = q => Z0 + Math.floor(q / W) * CELL;
    const ok = q => open(q) && !(avoid && Math.hypot(cx(q) - avoid.x, cz(q) - avoid.z) < avoid.r);
    const eager = Math.hypot(bx - ax, bz - az) > 36 ? 1.35 : 1;   // 远路不求最短，只求很快找到
    const guess = q => {
      const dx = Math.abs(cx(q) - bx), dz = Math.abs(cz(q) - bz);
      return (Math.max(dx, dz) + 0.41421 * Math.min(dx, dz)) * eager;
    };
    const around = (x, z, each) => {                 // 两头各接到旁边能站的格子上
      const i0 = Math.floor((x - X0) / CELL) - 1, j0 = Math.floor((z - Z0) / CELL) - 1;
      for (let j = Math.max(0, j0); j <= Math.min(H - 1, j0 + 3); j++) for (let i = Math.max(0, i0); i <= Math.min(W - 1, i0 + 3); i++) {
        const q = j * W + i;
        if (ok(q) && line(x, z, cx(q), cz(q), tight, avoid)) each(q, Math.hypot(cx(q) - x, cz(q) - z));
      }
    };
    const goal = new Map();
    around(bx, bz, (q, d) => goal.set(q, d));
    if (!goal.size) return null;
    around(ax, az, (q, d) => { gs[q] = d; from[q] = -1; mark[q] = run; push(d + guess(q), q); });

    let best = Infinity, last = -1;
    while (hk.length && hk[0] < best) {
      const q = pop();
      if (done[q] === run) continue;
      done[q] = run;
      const g = gs[q], e = goal.get(q);
      if (e !== undefined && g + e < best) { best = g + e; last = q; }
      const i = q % W, j = Math.floor(q / W);
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        if (!a && !b) continue;
        const u = i + a, v = j + b;
        if (u < 0 || v < 0 || u >= W || v >= H) continue;
        const r = v * W + u, ng = g + (a && b ? 1.41421 : 1) * CELL;
        if (done[r] === run || mark[r] === run && gs[r] <= ng) continue;
        if (!ok(r) || a && b && !(ok(j * W + u) && ok(v * W + i))) continue;   // 斜着走时两边都要空
        const f = ng + guess(r);
        if (f > limit) continue;
        gs[r] = ng; from[r] = q; mark[r] = run; push(f, r);
      }
    }
    if (last < 0) return null;
    const raw = [[bx, bz]];
    for (let q = last; q >= 0; q = from[q]) raw.push([cx(q), cz(q)]);
    raw.push([ax, az]); raw.reverse();
    // 拉直：能直走就不走格子
    const pts = [raw[0]];
    for (let i = 0; i < raw.length - 1;) {
      let j = i + 1;
      while (j + 1 < raw.length && j - i < 45 && line(raw[i][0], raw[i][1], raw[j + 1][0], raw[j + 1][1], EDGE, avoid)) j++;
      pts.push(raw[j]); i = j;
    }
    return pack(pts);
  }

  // 路上走了 s 米的地方
  function at(path, s) {
    const { pts, cum } = path, n = pts.length;
    if (s <= 0) return { x: pts[0][0], z: pts[0][1] };
    for (let i = 1; i < n; i++) if (s < cum[i]) {
      const t = (s - cum[i - 1]) / (cum[i] - cum[i - 1]);
      return { x: pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, z: pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t };
    }
    return { x: pts[n - 1][0], z: pts[n - 1][1] };
  }

  // 一个做事的地方。正好有东西挡着时挪到旁边最近的空处
  let count = 0;
  function spot(x, z, yaw) {
    if (!roomy(x, z, TIGHT)) {
      search: for (let r = 0.1; r < 4; r += 0.1) for (let i = 0; i < 20; i++) {
        const a = i / 20 * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        if (roomy(px, pz, ROOM)) { x = px; z = pz; break search; }
      }
    }
    return { id: count++, x, z, yaw };
  }

  // 两个地方之间固定走的路，太远就是 null；算过的记住
  const memo = new Map();
  function route(a, b) {
    const k = a.id * 10000 + b.id;
    let r = memo.get(k);
    if (r === undefined) {
      r = find(a.x, a.z, b.x, b.z, LIMIT + 3);
      if (r && r.len > LIMIT) r = null;
      memo.set(k, r);
      memo.set(b.id * 10000 + a.id, r && pack(r.pts.slice().reverse()));
    }
    return r;
  }
  // 这里多了或少了挡路的东西：重新看这一片，走熟的路也重新找
  function changed(x, z, r) {
    const m = r + 1, i0 = Math.max(0, Math.floor((x - m - X0) / CELL)), i1 = Math.min(W - 1, Math.ceil((x + m - X0) / CELL));
    const j0 = Math.max(0, Math.floor((z - m - Z0) / CELL)), j1 = Math.min(H - 1, Math.ceil((z + m - Z0) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) known[j * W + i] = 0;
    for (const [k, w] of memo) {                     // 离得远的老路不受影响，留着
      let hit = !w;
      if (w) for (let q = 0; q <= w.len && !hit; q += 1) { const a = at(w, q); hit = Math.hypot(a.x - x, a.z - z) < m + 1.5; }
      if (hit) memo.delete(k);
    }
  }
  G.route = { roomy, line, find, at, spot, route, pack, changed };
})();
