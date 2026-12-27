'use strict';
// 岛上的 10 个人：住哪、一天的安排、怎么过日子。
// 画面、名字和检查接口都读 G.folk 这一份数据；时间只看 G.day（day.js）。
(function () {
  const { clamp } = MX;
  const G = window.G, R = G.route, { spot } = R;
  const face = (dx, dz) => Math.atan2(dx, -dz);      // 和玩家一样：正前方是 (sin, -cos)
  const NORTH = 0, EAST = Math.PI / 2, SOUTH = Math.PI, WEST = -Math.PI / 2;
  const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

  // ================= 屋外做事的地方：都贴着岛上真有的东西 =================
  const OUT = {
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
  const out = {};
  for (const k in OUT) out[k] = spot(OUT[k][0], OUT[k][1], OUT[k][2]);

  // 自己家里的地方，和 town.js 里摆的床、凳、灶对得上
  function rooms(h) {
    const T = G.frame(h.cx, h.cz, h.f), W = h.w / 2, V = h.d / 2, u0 = h.doorU, side = u0 > 0 ? -1 : 1;
    const o = T(0, 0), q = T(0, 1), yaw = face(q[0] - o[0], q[1] - o[1]);
    const at = (u, v) => { const p = T(u, v); return spot(p[0], p[1], yaw); };
    return { bed: at(-W + 1.3, -V + 2.07), stool: at(side * 2.95, 0.88), stove: at(-side * (W - 0.95), V - 1.47), yard: at(u0 + side * 1.75, V + 1.75) };
  }
  // 铺子柜台后面
  function counter(h) {
    const T = G.frame(h.cx, h.cz, h.f), p = T(-0.85, h.d / 2 - 1.53), o = T(0, 0), q = T(0, 1);
    return spot(p[0], p[1], face(q[0] - o[0], q[1] - o[1]));
  }

  // ================= 人和一天的安排 =================
  // 每段：几点到几点、做什么、在哪、什么姿势（figure.js）。turn 是挑房子的先后，near 是想住在哪附近
  const WHO = [
    { name: '阿橘', near: [-12, 9], turn: 6, tall: 0.97, carry: 'backbasket',
      look: { top: [0.95, 0.52, 0.18], low: [0.52, 0.30, 0.22], trim: [1, 0.88, 0.55], sash: [0.62, 0.20, 0.14], hair: 'bun', scarf: [0.98, 0.72, 0.25], skirt: true },
      day: [[0, 5.5, '睡觉', 'bed', 'sleep'], [5.5, 7, '做饭', 'stove', 'cook'], [7, 8, '吃饭', 'stool', 'eat'], [8, 12, '摆摊', 'stallW', 'sell'],
        [12, 13.25, '打水', 'wellS', 'well'], [13.25, 17.5, '摆摊', 'stallW', 'sell'], [17.5, 19, '做饭', 'stove', 'cook'], [19, 20.25, '吃饭', 'stool', 'eat'],
        [20.25, 22, '缝衣', 'stool', 'sew'], [22, 24, '睡觉', 'bed', 'sleep']] },
    { name: '麦婶', near: [15, 22], turn: 7, tall: 0.95,
      look: { top: [0.93, 0.80, 0.70], low: [0.45, 0.42, 0.50], trim: [0.80, 0.45, 0.45], sash: [0.75, 0.40, 0.40], hair: 'cloth', scarf: [0.97, 0.96, 0.92], apron: [0.98, 0.97, 0.93], fat: 1.24, skirt: true, bare: true },
      day: [[0, 4, '睡觉', 'bed', 'sleep'], [4, 6, '揉面', 'stove', 'knead'], [6, 7, '吃饭', 'stool', 'eat'], [7, 11.5, '卖饼', 'stallE', 'buns'],
        [11.5, 12.75, '打水', 'wellN', 'well'], [12.75, 16, '卖饼', 'stallE', 'buns'], [16, 17.5, '喂鸡', 'yard', 'feed'], [17.5, 19, '吃饭', 'stool', 'eat'],
        [19, 20.5, '记账', 'stool', 'ledger'], [20.5, 24, '睡觉', 'bed', 'sleep']] },
    { name: '沈掌柜', near: [0, 62], turn: 3, tall: 1.0, shop: true,
      look: { top: [0.24, 0.31, 0.50], low: [0.24, 0.31, 0.50], trim: [0.85, 0.76, 0.50], sash: [0.72, 0.60, 0.30], hair: 'cap', beard: [0.16, 0.14, 0.14], fat: 1.08, skirt: true },
      day: [[0, 6, '睡觉', 'bed', 'sleep'], [6, 7.25, '打拳', 'yard', 'taichi'], [7.25, 8.5, '吃饭', 'stool', 'eat'], [8.5, 12, '看店', 'counter', 'shop'],
        [12, 13.5, '进货', 'gate', 'lift'], [13.5, 18, '看店', 'counter', 'shop'], [18, 19.5, '吃饭', 'stool', 'eat'], [19.5, 21.5, '看书', 'stool', 'read'],
        [21.5, 24, '睡觉', 'bed', 'sleep']] },
    { name: '鱼伯', near: [-9, 73], turn: 1, tall: 0.96, carry: 'rod', armed: true,
      look: { top: [0.30, 0.56, 0.60], low: [0.44, 0.42, 0.38], trim: [0.80, 0.86, 0.82], sash: [0.35, 0.28, 0.22], hair: 'grey', beard: [0.94, 0.94, 0.92], hat: true, bare: true, skin: [0.80, 0.60, 0.46] },
      day: [[0, 4.5, '睡觉', 'bed', 'sleep'], [4.5, 5.75, '吃饭', 'stool', 'eat'], [5.75, 7.5, '补网', 'net', 'net'], [7.5, 12, '钓鱼', 'fish', 'fish'],
        [12, 13.5, '卖鱼', 'market', 'fishsell'], [13.5, 16.5, '钓鱼', 'fish', 'fish'], [16.5, 18, '补网', 'net', 'net'], [18, 19.5, '吃饭', 'stool', 'eat'],
        [19.5, 24, '睡觉', 'bed', 'sleep']] },
    { name: '大壮', near: [10, 73], turn: 2, tall: 1.1,
      look: { top: [0.60, 0.26, 0.20], low: [0.32, 0.32, 0.38], trim: [0.85, 0.70, 0.50], sash: [0.95, 0.88, 0.70], hair: 'band', scarf: [0.92, 0.30, 0.20], fat: 1.2, bare: true, vest: true, skin: [0.74, 0.53, 0.38] },
      day: [[0, 5.5, '睡觉', 'bed', 'sleep'], [5.5, 6.75, '吃饭', 'stool', 'eat'], [6.75, 10, '搬货', 'crates', 'lift'], [10, 13, '装船', 'load', 'haul'],
        [13, 14.25, '歇脚', 'rest', 'rest'], [14.25, 17.5, '搬货', 'crates', 'lift'], [17.5, 19, '吃饭', 'stool', 'eat'], [19, 20.5, '劈柴', 'yard', 'split'],
        [20.5, 24, '睡觉', 'bed', 'sleep']] },
    { name: '田叔', near: [-57, 3], turn: 8, tall: 1.0, carry: 'backbasket',
      look: { top: [0.74, 0.68, 0.36], low: [0.40, 0.44, 0.34], trim: [0.92, 0.88, 0.66], sash: [0.42, 0.30, 0.20], hair: 'short', hat: true, bare: true, skin: [0.72, 0.52, 0.37] },
      day: [[0, 5, '睡觉', 'bed', 'sleep'], [5, 6.25, '吃饭', 'stool', 'eat'], [6.25, 10, '割稻', 'field1', 'reap'], [10, 11.25, '歇脚', 'field2', 'rest'],
        [11.25, 14.5, '浇菜', 'field3', 'water'], [14.5, 17, '割稻', 'field1', 'reap'], [17, 18, '喂鸡', 'yard', 'feed'], [18, 19.5, '吃饭', 'stool', 'eat'],
        [19.5, 21, '编草鞋', 'stool', 'sew'], [21, 24, '睡觉', 'bed', 'sleep']] },
    { name: '云师傅', near: [0, -42], turn: 4, tall: 1.02, carry: 'broom', armed: true,
      look: { top: [0.90, 0.66, 0.24], low: [0.90, 0.66, 0.24], trim: [0.60, 0.30, 0.16], sash: [0.60, 0.26, 0.14], hair: 'none', skirt: true },
      day: [[0, 4, '睡觉', 'bed', 'sleep'], [4, 5, '吃饭', 'stool', 'eat'], [5, 6.25, '扫阶', 'steps', 'sweep'], [6.25, 7.5, '拜树', 'tree', 'pray'],
        [7.5, 8.75, '添灯', 'lamp', 'lamp'], [8.75, 10.5, '敲钟', 'bell', 'bell'], [10.5, 12, '扫叶', 'path', 'sweep'], [12, 14, '打坐', 'bench', 'sit'],
        [14, 15.25, '挂牌', 'tree', 'hang'], [15.25, 16.5, '添灯', 'lamp', 'lamp'], [16.5, 18, '敲钟', 'bell', 'bell'], [18, 19.25, '扫叶', 'path', 'sweep'],
        [19.25, 20.25, '拜树', 'tree', 'pray'], [20.25, 21.25, '扫阶', 'steps', 'sweep'], [21.25, 22.25, '吃饭', 'stool', 'eat'], [22.25, 24, '睡觉', 'bed', 'sleep']] },
    { name: '白先生', near: [73, -6], turn: 5, tall: 1.07,
      look: { top: [0.96, 0.96, 0.98], low: [0.92, 0.93, 0.96], trim: [0.45, 0.62, 0.78], sash: [0.40, 0.58, 0.74], hair: 'long', fat: 0.92, skirt: true },
      day: [[0, 6.5, '睡觉', 'bed', 'sleep'], [6.5, 7.75, '吃饭', 'stool', 'eat'], [7.75, 9.25, '打拳', 'sword', 'taichi'], [9.25, 12.5, '画画', 'table', 'paint'],
        [12.5, 14, '看海', 'sea', 'gaze'], [14, 16.5, '写字', 'table', 'write'], [16.5, 18, '采花', 'bloom', 'pick'], [18, 19.5, '吃饭', 'stool', 'eat'],
        [19.5, 22.5, '看书', 'stool', 'read'], [22.5, 24, '睡觉', 'bed', 'sleep']] },
    { name: '竹生', near: [-65, -28], turn: 9, tall: 1.03, carry: 'backbasket',
      look: { top: [0.42, 0.62, 0.32], low: [0.36, 0.34, 0.28], trim: [0.82, 0.88, 0.62], sash: [0.78, 0.68, 0.34], hair: 'knot', bare: true },
      day: [[0, 5.5, '睡觉', 'bed', 'sleep'], [5.5, 6.75, '吃饭', 'stool', 'eat'], [6.75, 10, '砍竹', 'grove', 'chop'], [10, 11.5, '挖笋', 'shoots', 'dig'],
        [11.5, 13, '砍竹', 'grove', 'chop'], [13, 17, '编筐', 'yard', 'weave'], [17, 18, '做饭', 'stove', 'cook'], [18, 19.5, '吃饭', 'stool', 'eat'],
        [19.5, 21, '吹笛', 'yard', 'flute'], [21, 24, '睡觉', 'bed', 'sleep']] },
    { name: '小满', near: [2, 4], turn: 10, tall: 0.7,
      look: { top: [0.92, 0.24, 0.24], low: [0.30, 0.52, 0.42], trim: [1, 0.86, 0.45], sash: [0.98, 0.80, 0.30], hair: 'twin', head: 1.28 },
      day: [[0, 7, '睡觉', 'bed', 'sleep'], [7, 8.25, '吃饭', 'stool', 'eat'], [8.25, 10.5, '念书', 'stool', 'read'], [10.5, 13, '放风筝', 'lawn', 'kite'],
        [13, 14.5, '看鱼', 'canal', 'lookdown'], [14.5, 16.25, '踢毽', 'play', 'shuttle'], [16.25, 17.5, '吃果', 'buy', 'suck'], [17.5, 18.75, '吃饭', 'stool', 'eat'],
        [18.75, 20, '看星', 'yard', 'stars'], [20, 24, '睡觉', 'bed', 'sleep']] }
  ];

  // ================= 挑房子：每一段路都真的找过、走得到，才住下 =================
  const taken = [];
  const HOME = new Set(['bed', 'stool', 'stove', 'yard']);
  function fits(day, place) {
    const l = day.map(d => place[d[3]]);
    for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length]; if (a !== b && !R.route(a, b)) return false; }
    for (const a of l) for (const b of l) for (const c of l) if (far(a, b) > 5.5 && far(b, c) > 5.5 && far(a, c) > 5.5) return true;
    return false;
  }
  const homes = (x, z) => G.houses.filter(h => h.kind !== 1 && !taken.some(o => o === h || Math.hypot(o.door[0] - h.door[0], o.door[1] - h.door[1]) < 4))
    .sort((a, b) => Math.hypot(a.front[0] - x, a.front[1] - z) - Math.hypot(b.front[0] - x, b.front[1] - z));

  function settleDown(w) {
    const sets = [];                                 // [屋外的地方, 想住在哪附近]
    if (w.shop) {
      const shops = G.houses.filter(h => h.kind === 1).sort((a, b) => Math.hypot(a.cx - w.near[0], a.cz - w.near[1]) - Math.hypot(b.cx - w.near[0], b.cz - w.near[1]));
      for (const h of shops.slice(0, 8)) sets.push([Object.assign({}, out, { counter: counter(h), gate: h.cz > 47 ? out.gate : out.corner }), h.front]);
    } else sets.push([out, w.near]);
    for (const [place, near] of sets) {
      // 屋外两处之间就走不到的话，换房子也没用
      const l = w.day.map(d => HOME.has(d[3]) ? null : place[d[3]]);
      if (l.some((a, i) => a && l[i + 1] && a !== l[i + 1] && !R.route(a, l[i + 1]))) continue;
      for (const h of homes(near[0], near[1]).slice(0, 16)) {
        const p = Object.assign({}, place, rooms(h));
        if (fits(w.day, p)) return { h, place: p, day: w.day };
      }
    }
    // 实在凑不上：就在自家附近的路上过日子
    for (const h of homes(w.near[0], w.near[1])) {
      const r = rooms(h), pts = [];
      for (const road of G.roads) for (let i = 0; i < road.line.length && pts.length < 2; i += 6) {
        const q = road.line[i], d = Math.hypot(q.x - h.front[0], q.z - h.front[1]);
        if (d < 8 || d > 20) continue;
        const s = spot(q.x + q.nx * road.half * 0.6, q.z + q.nz * road.half * 0.6, face(-q.nx, -q.nz));
        if (far(s, r.bed) < 6 || pts.some(o => far(o, s) < 6 || !R.route(o, s))) continue;
        if (R.route(r.stool, s) && R.route(s, r.stove) && R.route(s, r.yard)) pts.push(s);
      }
      if (pts.length < 2) continue;
      const p = Object.assign({}, r), plain = [['扫街', 'sweep'], ['看景', 'gaze']], seen = [];
      const day = w.day.map(d => {
        if (HOME.has(d[3])) return d;
        if (!seen.includes(d[3])) seen.push(d[3]);
        const k = seen.indexOf(d[3]) % 2;
        p['road' + k] = pts[k];
        return [d[0], d[1], plain[k][0], 'road' + k, plain[k][1]];
      });
      if (fits(day, p)) return { h, place: p, day };
    }
    const h = homes(w.near[0], w.near[1])[0];
    return { h, place: Object.assign({}, out, { counter: out.gate }, rooms(h)), day: w.day };
  }

  const lives = new Map();
  for (const w of WHO.slice().sort((a, b) => a.turn - b.turn)) { const l = settleDown(w); taken.push(l.h); lives.set(w, l); }

  const folk = G.folk = WHO.map((w, i) => {
    const { h, place, day } = lives.get(w);
    return {
      id: i + 1, name: w.name, tall: w.tall, look: w.look, carry: w.carry || null, armed: !!w.armed, house: h,
      home: { x: place.bed.x, z: place.bed.z },
      plan: day.map(d => ({ from: d[0], to: d[1], doing: d[2], act: d[4], spot: place[d[3]], x: place[d[3]].x, z: place[d[3]].z })),
      x: 0, y: 0, z: 0, yaw: 0, doing: '', act: '', walking: false, now: null,
      path: null, along: 0, v: 0, pace: 0, last: null, aside: false, retry: 0, miss: 0, indoor: false, fresh: true
    };
  });
  G.folkShown = true;

  // ================= 过日子 =================
  const wrap = a => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
  const turn = (p, yaw, k) => { p.yaw = wrap(p.yaw + wrap(yaw - p.yaw) * Math.min(1, k)); };
  const planAt = (p, hour) => { for (const s of p.plan) if (hour >= s.from && hour < s.to) return s; return p.plan[p.plan.length - 1]; };

  // 该去的地方正被玩家站着：在 2 米以内另找个空处，离 (x, z) 近的先挑
  function beside(s, x, z) {
    const me = G.me, l = [];
    for (let r = 0.7; r <= 1.71; r += 0.25) for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2, px = s.x + Math.cos(a) * r, pz = s.z + Math.sin(a) * r;
      if (Math.hypot(px - me.x, pz - me.z) < 0.85 || !R.roomy(px, pz, 0.33) || !R.line(s.x, s.z, px, pz, 0.12)) continue;
      l.push({ x: px, z: pz, d: Math.hypot(px - x, pz - z) });
    }
    return l.sort((a, b) => a.d - b.d);
  }

  function begin(p) {                                // 动身
    const s = p.now.spot;
    p.aside = false; p.retry = 0; p.miss = 0;
    if (Math.hypot(s.x - p.x, s.z - p.z) < 0.03) { p.x = s.x; p.z = s.z; p.walking = false; p.path = null; p.last = s; return; }
    const r = p.last && R.route(p.last, s);
    p.path = r && Math.hypot(r.pts[0][0] - p.x, r.pts[0][1] - p.z) < 0.02 ? r : R.find(p.x, p.z, s.x, s.z, 90);
    p.last = null; p.along = 0;
    if (!p.walking) p.v = 0;
    p.walking = true;
  }
  // 前面两米多的路是不是被玩家挡着
  function inWay(p) {
    const me = G.me;
    for (let s = 0; s <= 2.4; s += 0.2) { const q = R.at(p.path, p.along + s); if (Math.hypot(q.x - me.x, q.z - me.z) < 0.76) return true; }
    return false;
  }
  function around(p, d) {
    const me = G.me, s = p.now.spot, avoid = { x: me.x, z: me.z, r: Math.max(0.02, Math.min(0.78, d - 0.02)) };
    const limit = p.path.len - p.along + 16;
    if (far(s, me) >= 0.8) return R.find(p.x, p.z, s.x, s.z, limit, avoid);
    if (far(p, s) <= 1.7 && d >= 0.68) return { pts: [[p.x, p.z], [p.x, p.z]], cum: [0, 0], len: 0, alt: true };
    for (const q of beside(s, p.x, p.z).slice(0, 5)) {
      const r = R.find(p.x, p.z, q.x, q.z, limit, avoid);
      if (r) { r.alt = true; return r; }
    }
    return null;
  }

  function move(p, dt, hour) {
    const me = G.me, s = p.now.spot, d = far(p, me);
    p.retry -= dt;
    if (!p.path) {
      p.v = 0;
      if (p.retry > 0) return;
      p.retry = 1; p.along = 0;
      p.path = R.find(p.x, p.z, s.x, s.z, 90, null, ++p.miss > 2 ? 0.2 : undefined);
      if (!p.path) return;
    }
    if (d < 4 && p.retry <= 0 && inWay(p)) {         // 绕开玩家；绕不过去就走到跟前停下等
      const r = around(p, d);
      p.retry = r ? 0.35 : 0.8;
      if (r) { p.path = r; p.along = 0; }
    }
    // 远的走快些，近的慢慢走，总在一小时里到
    const left = p.path.len - p.along, late = hour > p.now.from + 1 || hour < p.now.from;
    const want = late ? clamp(left * 0.8, 1.7, 4.6) : clamp(left / Math.max(0.5, (p.now.from + 0.8 - hour) / G.SPEED), 1.7, 4.6);
    p.v += (want - p.v) * Math.min(1, dt * 7);
    const go = Math.min(left, p.v * dt), q = R.at(p.path, p.along + go), nd = Math.hypot(q.x - me.x, q.z - me.z);
    if (go > 0 && nd < 0.68 && nd < d - 1e-7) { p.v = 0; turn(p, face(me.x - p.x, me.z - p.z), dt * 5); return; }
    const a = R.at(p.path, p.along + go + 0.25), dx = a.x - p.x, dz = a.z - p.z;
    if (Math.hypot(dx, dz) > 0.02) turn(p, face(dx, dz), dt * 9);
    p.along += go; p.x = q.x; p.z = q.z;
    p.pace += go * Math.PI / ((0.52 + 0.13 * p.v) * p.tall);
    if (p.path.len - p.along < 1e-4) {
      p.aside = !!p.path.alt; p.walking = false; p.path = null; p.v = 0;
      if (!p.aside) { p.x = s.x; p.z = s.z; p.last = s; }
    }
  }

  function live(p, dt, hour) {
    const s = planAt(p, hour);
    if (s !== p.now) { p.now = s; p.doing = s.doing; p.act = s.act; begin(p); }
    else if (!p.walking && p.aside && far(G.me, s.spot) > 1.3) begin(p);   // 位子让出来了，走回去
    if (p.walking) move(p, dt, hour); else turn(p, s.spot.yaw, dt * 6);
    p.y = G.ground(p.x, p.z);
    p.indoor = !!G.houseAt(p.x, p.z);
  }

  // 快进以后：每个人直接在这个时间该在的地方
  G.settleFolk = function () {
    for (const p of folk) {
      const s = p.now = planAt(p, G.day.hour), me = G.me;
      p.doing = s.doing; p.act = s.act; p.walking = false; p.path = null; p.v = 0;
      p.x = s.x; p.z = s.z; p.last = s.spot; p.aside = false; p.yaw = s.spot.yaw;
      if (far(p, me) < 0.7) {
        const q = beside(s.spot, s.x, s.z)[0];
        if (q) { p.x = q.x; p.z = q.z; p.last = null; p.aside = true; }
      }
      p.y = G.ground(p.x, p.z); p.indoor = !!G.houseAt(p.x, p.z); p.fresh = true;
    }
  };
  // 世界刚走过 real 秒，时间已经加到 G.day 上；大家分小步跟上
  G.liveOn = function (real) {
    if (!(real > 0)) return;
    if (real > 300) { G.settleFolk(); return; }
    const n = Math.ceil(real / 0.05), dt = real / n, T0 = G.day.T - real * G.SPEED;
    for (let i = 1; i <= n; i++) {
      const hour = i === n ? G.day.hour : (T0 + i * dt * G.SPEED + 24) % 24;
      for (const p of folk) live(p, dt, hour);
    }
  };
  G.settleFolk();

  // ================= 跟着一个人走（F 键） =================
  const F = G.follow = { who: null, path: null, along: 0, t: 0, miss: 0, looked: -1e9 };
  G.stopFollow = function () { F.who = null; F.path = null; };
  G.startFollow = function (p) { F.who = p; F.path = null; F.t = 0; F.miss = 0; };
  // 返回玩家这一刻该往哪走多快；镜头慢慢转向那个人
  G.lead = function (dt) {
    const me = G.me, p = F.who, d = far(p, me);
    if (performance.now() - F.looked > 1800 && d > 0.3) {
      me.yaw += wrap(face(p.x - me.x, p.z - me.z) - me.yaw) * Math.min(1, dt * 3);
      me.pitch += (-0.1 - me.pitch) * Math.min(1, dt * 2);
    }
    F.t -= dt;
    if (d < 1.7 || d < 2.8 && R.line(me.x, me.z, p.x, p.z, 0.05)) { F.path = null; F.t = 0; return { x: 0, z: 0 }; }
    if (F.t <= 0) {
      F.t = 0.7; F.along = 0;
      F.path = R.find(me.x, me.z, p.x, p.z, 90, null, 0.29);
      F.miss = F.path ? 0 : F.miss + 1;
      if (F.miss > 6) G.stopFollow();
    }
    if (!F.path) return { x: 0, z: 0 };
    let q = R.at(F.path, F.along);
    while (F.along < F.path.len && Math.hypot(q.x - me.x, q.z - me.z) < 0.5) { F.along += 0.1; q = R.at(F.path, F.along); }
    const dx = q.x - me.x, dz = q.z - me.z, l = Math.hypot(dx, dz) || 1, v = clamp((d - 1.5) * 1.8, 1, 6.2);
    return { x: dx / l * v, z: dz / l * v };
  };
})();
