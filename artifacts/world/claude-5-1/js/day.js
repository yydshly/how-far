'use strict';
// 时间、天气、灯：世界自己的规则。画面、声音和检查接口都读这里的同一份数据。
// 时间只有一个入口 G.passTime(小时)：自己走和 world.skip 都从这里过。
(function () {
  const { clamp, lerp, smooth, hash, norm, vnoise } = MX;
  const G = window.G;
  G.SPEED = 24 / 240;                 // 现实 1 秒 = 世界里 0.1 小时
  const STEP = 1 / 120;               // 地面干湿按固定的小步算，快进和等待的结果才一样

  // T 从第 0 天零点数起的小时
  // sky 和 rules 是听了话以后改的天气和灯（say.js）；lampSet 是灯多了或少了的次数
  const day = G.day = { T: 10, n: Math.round(10 / STEP), hour: 10, rain: 0, over: 0, wet: 0, anyLamp: false, lampV: 0, lampSet: 0, sky: null, rules: [] };

  // ================= 太阳：6 点从东边升起，正午偏南，18 点落到西边 =================
  const sunDir = G.sunDir = function (T) {
    const a = (T % 24 - 6) / 12 * Math.PI, s = Math.sin(a);
    return [Math.cos(a), s * 0.85, s * 0.527];
  };

  // ================= 雨：每天的时间表由日子推出来 =================
  const table = new Map();
  function rainsOf(d) {
    let l = table.get(d);
    if (l) return l;
    l = [];
    if (d >= 0) {
      const r = k => hash(d, k, 977);
      const add = (from, to, len) => {             // 在 from 到 to 点之间挑一段，下 len 小时
        const s = d * 24 + from + r(l.length * 3 + 1) * (to - from - len);
        l.push({ s, e: s + len, p: 0.82 + 0.18 * r(l.length * 3 + 2) });
      };
      if (d % 3 === 0) add(11.2, 15.8, 2.5 + 1.3 * r(0));        // 白天的雨
      else if (d % 3 === 1) {
        add(18.3, 23.4, 2.5 + 1.8 * r(0));                       // 夜雨
        if (r(9) < 0.6) add(3, 8, 2.5 + r(8));                   // 有时清早还有一场
      } else add(16.6, 22.6, 2.6 + 1.8 * r(0));                  // 傍晚的雨
    }
    table.set(d, l);
    return l;
  }
  function ownRain(T) {
    for (const q of rainsOf(Math.floor(T / 24))) {
      if (T > q.s && T < q.e) return q.p * smooth(q.s, q.s + 0.35, T) * smooth(q.e, q.e - 0.45, T) * (0.86 + 0.14 * Math.sin((T - q.s) * 5.1));
    }
    return 0;
  }
  // 乌云：雨前约一小时聚起来，雨后约一小时散掉
  function ownOver(T) {
    const d = Math.floor(T / 24);
    let o = 0;
    for (let i = d - 1; i <= d + 1; i++) for (const q of rainsOf(i)) o = Math.max(o, smooth(q.s - 1.1, q.s + 0.15, T) * smooth(q.e + 1.3, q.e - 0.1, T));
    return o;
  }
  // 有人叫下雨或停雨：从 s 到 e 听他的，过了 e 慢慢回到自己的天气。p 是雨多大、c 是云多厚（null 就是照旧），r0、o0 是说话那一刻的雨和云
  function told(T, own, want, was, back) {
    const w = day.sky;
    if (!w || T < w.s) return own;
    return lerp(was, want === null ? own : lerp(want, own, smooth(w.e, w.e + back, T)), smooth(w.s, w.s + 0.07, T));
  }
  const rainAt = T => day.sky ? told(T, ownRain(T), day.sky.p, day.sky.r0, 0.25) : ownRain(T);
  const overAt = T => day.sky ? told(T, ownOver(T), day.sky.c, day.sky.o0, 0.9) : ownOver(T);
  // hours 小时里雨是 p、云是 c；返回改之前的，好退回去
  G.setSky = function (p, c, hours) {
    const T = day.T, was = day.sky;
    let e = T + hours;
    if (p === 0) for (const q of rainsOf(Math.floor(T / 24))) if (q.s < e && q.e > T) e = Math.max(e, q.e + 0.1);   // 停雨要停到这一场过去
    day.sky = { s: T, e, p, c, r0: day.rain, o0: day.over };
    settle();
    return was;
  };
  G.backSky = function (was) {
    const T = day.T, on = was && was.e > T;
    day.sky = { s: T, e: on ? was.e : T, p: on ? was.p : null, c: on ? was.c : null, r0: day.rain, o0: day.over };
    settle();
  };
  // 往后最近的一场雨 { s, e }（不算叫来的）
  G.nextRain = function () {
    const T = day.T, d = Math.floor(T / 24);
    for (let i = d; i < d + 4; i++) for (const q of rainsOf(i).slice().sort((a, b) => a.s - b.s)) if (q.e > T) return q;
    return null;
  };

  // ================= 灯：太阳低到一定程度就亮，各家早晚差一点 =================
  const lamps = G.lamps = G.glows.map((g, i) => ({
    x: g[0], y: g[1], z: g[2], size: g[3], reach: g[4], power: g[5],
    turn: lerp(-0.07, 0.05, hash(g[6] === undefined ? i : 5000 + g[6], 3, 51)), level: 0, on: false,
    of: g[7] || null,                 // 要人去挂、去放的灯：没做那件事就没有这盏灯
    home: g[6], key: i, told: 0       // 哪户人家的；key 是它的名号；told：1 叫它亮，-1 叫它灭，0 照旧
  }));
  // 按话新添的灯（made.js）
  G.addLamp = function (l) { lamps.push(Object.assign({ turn: 0, level: 0, on: false, of: null, home: undefined, told: 0 }, l)); day.lampSet++; ruleT = -1; settle(); };
  G.dropLamp = function (key) { const i = lamps.findIndex(l => l.key === key); if (i >= 0) { lamps.splice(i, 1); day.lampSet++; settle(); } };

  // 叫灯亮、叫灯灭：每说一次是一条 { id, on, e, all, keys }。all 是除了 keys 都算，否则只有 keys 算；后说的管用，过了 e 就不算了
  let ruleT = -1;                     // 下一次有哪条到期；-1 是要重算
  function obey() {
    const T = day.T;
    day.rules = day.rules.filter(r => r.e > T);
    for (const l of lamps) l.told = 0;
    ruleT = Infinity;
    for (const r of day.rules) {
      const set = new Set(r.keys);
      ruleT = Math.min(ruleT, r.e);
      for (const l of lamps) if (set.has(l.key) !== r.all) l.told = r.on ? 1 : -1;
    }
  }
  G.setRules = function (l) { day.rules = l; ruleT = -1; settle(); };

  function step(t) {
    const r = rainAt(t);
    const dry = (0.15 + 0.04 * smooth(0, 0.5, sunDir(t)[1]) * (1 - overAt(t))) * (1 - Math.min(1, r * 4));
    day.wet = clamp(day.wet + (r * 2.2 * (1 - day.wet) - dry) * STEP, 0, 1);
  }
  function settle() {
    day.hour = day.T % 24; day.rain = rainAt(day.T); day.over = overAt(day.T);
    const y = sunDir(day.T)[1];
    let any = false, changed = false;
    if (day.T >= ruleT) obey();
    for (const l of lamps) {
      const v = l.of && l.of.at === null ? 0 : l.told ? (l.told > 0 ? 1 : 0) : smooth(l.turn, l.turn - 0.012, y);
      if (v !== l.level) { l.level = v; changed = true; }
      l.on = v > 0.5;
      if (v > 0) any = true;
    }
    day.anyLamp = any;
    if (changed) day.lampV++;
  }
  G.passTime = function (h) {
    if (!(h > 0) || !isFinite(h)) return;
    day.T += h;
    while ((day.n + 1) * STEP <= day.T) { day.n++; step(day.n * STEP); }
    settle();
    if (G.tend) G.tend(false);
  };
  // 接着上次的时间（save.js），和一直没关、走到这一刻完全一样
  G.setTime = function (T, wet) {
    day.T = T; day.wet = wet;
    day.n = Math.floor(T / STEP);
    while (day.n * STEP > T) day.n--;
    while ((day.n + 1) * STEP <= T) day.n++;
    ruleT = -1;
    settle();
  };
  G.relight = settle;                 // 刚多了一盏灯
  settle();

  // ================= 天色：按太阳高低在几组颜色之间过渡 =================
  const K = [
    { el: -0.32, sun: [0, 0, 0], hor: [0.030, 0.045, 0.085], zen: [0.008, 0.014, 0.040], amb: [0.095, 0.120, 0.200], gnd: [0.050, 0.056, 0.075],
      dusk: [0, 0, 0], lit: [0.050, 0.060, 0.090], dim: [0.020, 0.026, 0.045] },
    { el: -0.16, sun: [0, 0, 0], hor: [0.085, 0.085, 0.150], zen: [0.020, 0.034, 0.095], amb: [0.13, 0.15, 0.24], gnd: [0.065, 0.065, 0.082],
      dusk: [0.22, 0.07, 0.04], lit: [0.22, 0.12, 0.14], dim: [0.06, 0.06, 0.10] },
    { el: -0.04, sun: [1.0, 0.30, 0.08], hor: [0.42, 0.26, 0.26], zen: [0.07, 0.11, 0.25], amb: [0.22, 0.22, 0.33], gnd: [0.12, 0.10, 0.10],
      dusk: [0.85, 0.32, 0.10], lit: [0.95, 0.42, 0.26], dim: [0.24, 0.17, 0.22] },
    { el: 0.05, sun: [1.7, 0.70, 0.24], hor: [0.80, 0.50, 0.36], zen: [0.13, 0.22, 0.42], amb: [0.33, 0.33, 0.42], gnd: [0.22, 0.17, 0.14],
      dusk: [0.90, 0.42, 0.14], lit: [1.4, 0.72, 0.40], dim: [0.46, 0.33, 0.34] },
    { el: 0.18, sun: [2.7, 1.65, 0.80], hor: [0.92, 0.68, 0.50], zen: [0.17, 0.32, 0.58], amb: [0.42, 0.46, 0.58], gnd: [0.31, 0.25, 0.18],
      dusk: [0.35, 0.17, 0.05], lit: [1.35, 1.0, 0.74], dim: [0.80, 0.64, 0.58] },
    { el: 0.42, sun: [2.9, 2.25, 1.5], hor: [0.84, 0.80, 0.74], zen: [0.16, 0.35, 0.66], amb: [0.46, 0.53, 0.68], gnd: [0.33, 0.28, 0.20],
      dusk: [0, 0, 0], lit: [1.3, 1.22, 1.1], dim: [0.82, 0.82, 0.85] },
    { el: 0.85, sun: [3.0, 2.6, 2.05], hor: [0.74, 0.83, 0.90], zen: [0.12, 0.32, 0.68], amb: [0.50, 0.58, 0.72], gnd: [0.34, 0.30, 0.22],
      dusk: [0, 0, 0], lit: [1.3, 1.3, 1.28], dim: [0.80, 0.85, 0.92] }
  ];
  const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const times = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const lum = a => a[0] * 0.3 + a[1] * 0.59 + a[2] * 0.11;
  const S = G.sky = {};

  // 每次画之前调用一次，把此刻的时间和天气换成颜色
  G.compose = function () {
    const sun = sunDir(day.T), el = sun[1], over = day.over, clear = 1 - over, h = day.hour;
    let i = 0;
    while (i < K.length - 2 && el > K[i + 1].el) i++;
    const a = K[i], b = K[i + 1], t = clamp((el - a.el) / (b.el - a.el), 0, 1), c = n => mix(a[n], b[n], t);
    const hor = c('hor'), amb = c('amb'), col = c('sun'), g = lum(hor), m = lum(amb), dark = smooth(0, -0.3, el);

    S.sol = sun; S.moon = times(sun, -1);
    S.hor = mix(hor, [g * 0.62 + 0.006, g * 0.66 + 0.008, g * 0.71 + 0.012], over);
    S.zen = mix(c('zen'), [g * 0.40 + 0.004, g * 0.44 + 0.005, g * 0.50 + 0.008], over);
    S.amb = mix(amb, [m * 0.92 + 0.03 * dark, m * 0.98 + 0.034 * dark, m * 1.08 + 0.045 * dark], over);
    S.gnd = c('gnd');
    S.dusk = times(c('dusk'), 1 - 0.85 * over);
    if (h < 12) S.dusk = [S.dusk[0] * 0.92, S.dusk[1] * 0.95, S.dusk[2] * 1.5];   // 早霞比晚霞清一点
    S.solCol = times(col, smooth(-0.05, 0.01, el) * clear * clear);
    S.lit = mix(c('lit'), [g * 0.80 + 0.01, g * 0.84 + 0.012, g * 0.90 + 0.016], over);
    S.dim = mix(c('dim'), [g * 0.42 + 0.004, g * 0.46 + 0.005, g * 0.52 + 0.008], over);

    // 照出影子的光：白天是太阳，夜里是月亮，交接时两边都是 0
    const dir = el > 0 ? sun : S.moon;
    S.sunCol = el > 0 ? times(col, smooth(0, 0.07, el) * (1 - 0.96 * over)) : times([0.11, 0.15, 0.24], smooth(0.04, 0.3, -el) * (1 - 0.92 * over));
    S.power = Math.max(S.sunCol[0], S.sunCol[1], S.sunCol[2]);
    S.sun = dir[1] < 0.04 ? norm([dir[0], 0.04, dir[2]]) : dir;

    S.moonCol = times([0.95, 0.97, 0.90], smooth(0.10, -0.10, el) * clear);
    S.star = smooth(-0.05, -0.24, el) * clear;
    const lo = lerp(lerp(0.60, 0.46, vnoise(day.T * 0.35, 3.7, 71)), 0.05, over);
    S.cl = [lo, lo + lerp(0.28, 0.35, over), lerp(0.75, 0.93, over)];
    S.skyT = day.T * 10;

    const now = lum(S.amb);
    S.inn = [now * 1.14, now * 0.83, now * 0.53];                       // 屋里没点灯时的亮度
    S.deep = clamp(now / 0.55, 0, 1.1);
    S.shine = [0, 1, 2].map(j => Math.pow(clamp((S.amb[j] + S.sunCol[j] * 0.3) / 1.25, 0, 1), 0.6));
    S.fog = 0.0014 + 0.0012 * smooth(4.5, 6, h) * smooth(9, 7, h) + 0.0012 * over + 0.0026 * day.rain;
    S.wet = day.wet; S.rain = day.rain; S.any = day.anyLamp ? 1 : 0;
    return S;
  };
  G.compose();
})();
