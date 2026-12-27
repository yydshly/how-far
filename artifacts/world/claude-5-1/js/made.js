'use strict';
// 按话添的东西：有哪些、长什么样、挑哪块空地、怎么拿走。
// G.made 是唯一的一份：画面、挡路、灯、接口和存档都读它。
(function () {
  const { clamp } = MX;
  const G = window.G, R = G.route, { PLAIN, STONE, WOOD, GLOW, BARK, GROUND, LEAF } = G.MAT, PI = Math.PI, S = Math.sin, C = Math.cos;
  const WOODC = [0.50, 0.33, 0.21], BROWN = [0.36, 0.24, 0.16], STONEC = [0.70, 0.68, 0.63], PALE = [0.80, 0.78, 0.72], RED = [0.84, 0.17, 0.12], GOLD = [0.98, 0.76, 0.26],
    STRAW = [0.90, 0.76, 0.42], INK = [0.14, 0.12, 0.13], SOIL = [0.36, 0.26, 0.18], GREEN = [0.40, 0.60, 0.25], SNOW = [0.97, 0.97, 1.0], CLAY = [0.62, 0.36, 0.22];

  // ================= 树：叶子两种颜色、点缀（花或果）颜色和大小 =================
  const LEAFY = [[0.30, 0.46, 0.17], [0.58, 0.70, 0.28]];
  const SORTS = {
    '树': [...LEAFY], '桃树': [[0.90, 0.48, 0.58], [1, 0.78, 0.84], [0.95, 0.30, 0.45], 0.05], '樱花树': [[0.96, 0.70, 0.78], [1, 0.90, 0.94]], '梅树': [[0.80, 0.24, 0.36], [1, 0.58, 0.68], [1, 0.90, 0.92], 0.045],
    '桂花树': [[0.20, 0.38, 0.16], [0.40, 0.58, 0.24], GOLD, 0.05], '红枫': [[0.66, 0.16, 0.08], [0.98, 0.42, 0.15]], '柿子树': [[0.44, 0.44, 0.14], [0.80, 0.62, 0.20], [1, 0.46, 0.10], 0.09],
    '银杏': [[0.90, 0.60, 0.11], [1, 0.84, 0.28]], '松树': [[0.14, 0.30, 0.19], [0.32, 0.47, 0.25]], '柳树': [[0.46, 0.62, 0.22], [0.76, 0.84, 0.40]], '竹子': [[0.34, 0.50, 0.17], [0.64, 0.76, 0.32]],
    '苹果树': [...LEAFY, [0.90, 0.16, 0.12], 0.08], '橘子树': [...LEAFY, [1, 0.55, 0.10], 0.08], '梨树': [[0.62, 0.74, 0.50], [0.97, 0.98, 0.92], [0.92, 0.88, 0.40], 0.07], '石榴树': [...LEAFY, [0.88, 0.20, 0.20], 0.08]
  };
  function tree(K, g, rnd, m) {
    const c = SORTS[m.sort] || SORTS['树'], s = m.size, bark = [0.42, 0.34, 0.27];
    K.cyl(0, 0, [[g - 0.4, 0.44 * s], [g + 0.04, 0.38 * s]], 11, SOIL, GROUND);
    if (m.sort === '竹子') {
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * PI * 2 + rnd() * 0.5, r = i ? 0.2 * s : 0, u = C(a) * r, v = S(a) * r, h = (3.4 + rnd() * 1.4) * s, lu = u + C(a) * 0.35, lv = v + S(a) * 0.35;
        K.limb([u, g - 0.2, v], [lu, g + h, lv], 0.045, 0.02, 6, [0.50, 0.62, 0.28], PLAIN);
        for (let k = 0; k < 3; k++) { const t = 0.5 + k * 0.22; K.leaves(u + (lu - u) * t + (rnd() - 0.5) * 0.4, g + h * t, v + (lv - v) * t + (rnd() - 0.5) * 0.4, 0.5, 0.36, 22, 0.2, c[0], c[1], rnd, 1); }
      }
      return;
    }
    const h = (m.sort === '松树' ? 1.7 : 1.95) * s, pads = [];
    K.limb([0, g - 0.3, 0], [0.07 * s, g + h + 0.4 * s, 0.03], 0.16 * s, 0.09 * s, 9, bark, BARK);
    if (m.sort === '松树') for (let i = 0; i < 4; i++) pads.push([0, g + h - 0.2 * s + i * 0.62 * s, 0, (1.15 - i * 0.24) * s, 0.36 * s]);
    else if (m.sort === '柳树') for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2; pads.push([C(a) * 0.72 * s, g + h + (i % 2 ? 0.1 : 0.3) * s, S(a) * 0.72 * s, 0.42 * s, 0.95 * s]); }
    else for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2 + 0.4; pads.push([C(a) * 0.55 * s, g + h + (0.35 + rnd() * 0.3) * s, S(a) * 0.55 * s, 0.74 * s, 0.64 * s]); }
    if (m.sort !== '松树') pads.push([0, g + h + 1.1 * s, 0, 0.8 * s, 0.68 * s]);
    for (const q of pads) {
      if (m.sort !== '松树') K.limb([0.04, g + h - 0.2 * s, 0.02], [q[0], q[1], q[2]], 0.06 * s, 0.03 * s, 6, bark, BARK);
      K.leaves(q[0], q[1], q[2], q[3], q[4], 84, 0.21 * Math.sqrt(s), c[0], c[1], rnd, 0.7);
      if (c[2]) for (let i = 0; i < 9; i++) { const a = rnd() * PI * 2, e = rnd() * 1.7 - 0.9, l = Math.sqrt(1 - e * e); K.ball(q[0] + C(a) * l * q[3] * 1.02, q[1] + e * q[4] * 1.02, q[2] + S(a) * l * q[3] * 1.02, c[3], c[3], c[2]); }
    }
  }

  // ================= 别的东西 =================
  // u 往旁边，v 朝着说话的人。r 占多大一圈；block 挡人的方块 [u1, v1, u2, v2, 高]，不写就不挡人；mw 量词；pic 怎么造
  const legs = (K, g, u, v, h, w, c) => { for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * u - w, g - 0.2, b * v - w, a * u + w, g + h, b * v + w, c, WOOD); };
  const eyes = (K, u, y, v, d, r) => { for (const s of [-1, 1]) K.ball(u + s * d, y, v, r, r, INK); };
  const FLOWERS = { 红: [0.92, 0.16, 0.18], 黄: [1, 0.80, 0.16], 白: [1, 1, 0.96], 紫: [0.62, 0.36, 0.86], 粉: [1, 0.60, 0.74], 蓝: [0.30, 0.48, 0.95], 橙: [1, 0.52, 0.12] };
  const KINDS = G.madeKinds = {
    tree: { r: 0.45, gap: 1.75, mw: '棵', far: 4.4, head: 1.05, pic: tree },
    flower: { r: 0.55, gap: 0.15, mw: '丛', far: 3, pic(K, g, rnd, m) {
      const own = FLOWERS[m.color], all = Object.values(FLOWERS);
      K.cyl(0, 0, [[g - 0.3, 0.56], [g + 0.05, 0.50]], 12, SOIL, GROUND);
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4, r = 0.46 * Math.sqrt((i + 0.5) / 26), u = C(a) * r, v = S(a) * r, y = g + 0.30 + rnd() * 0.28, c = own || all[Math.floor(rnd() * all.length)];
        K.limb([u * 0.8, g, v * 0.8], [u, y, v], 0.012, 0.008, 4, GREEN);
        for (let k = 0; k < 5; k++) { const b = k / 5 * PI * 2 + i; K.ball(u + C(b) * 0.05, y, v + S(b) * 0.05, 0.042, 0.026, c); }
        K.ball(u, y + 0.015, v, 0.028, 0.028, own === FLOWERS.黄 ? CLAY : GOLD);
        if (i % 2) K.leaves(u * 0.9, g + 0.14, v * 0.9, 0.12, 0.1, 5, 0.09, [0.26, 0.44, 0.16], [0.48, 0.66, 0.28], rnd, 0.4);
      }
    } },
    bench: { r: 0.85, gap: 0.5, mw: '条', far: 3.4, block: [[-0.8, -0.24, 0.8, 0.24, 0.48]], pic(K, g) {
      for (const s of [-1, 1]) K.box(s * 0.6 - 0.09, g - 0.3, -0.2, s * 0.6 + 0.09, g + 0.40, 0.2, STONEC, STONE);
      K.box(-0.8, g + 0.40, -0.24, 0.8, g + 0.49, 0.24, PALE, STONE);
    } },
    stool: { r: 0.3, gap: 0.45, mw: '个', far: 2.9, block: [[-0.21, -0.21, 0.21, 0.21, 0.46]], pic(K, g) {
      legs(K, g, 0.14, 0.14, 0.4, 0.025, BROWN); K.cyl(0, 0, [[g + 0.39, 0.21], [g + 0.46, 0.23]], 14, WOODC, WOOD); K.cyl(0, 0, [[g + 0.18, 0.17], [g + 0.21, 0.17]], 10, BROWN, WOOD);
    } },
    chair: { r: 0.38, gap: 0.45, mw: '把', far: 2.9, block: [[-0.25, -0.25, 0.25, 0.25, 0.95]], pic(K, g) {
      legs(K, g, 0.2, 0.2, 0.44, 0.028, BROWN); K.box(-0.25, g + 0.42, -0.25, 0.25, g + 0.48, 0.25, WOODC, WOOD);
      for (const s of [-1, 1]) K.box(s * 0.21 - 0.028, g + 0.48, -0.25, s * 0.21 + 0.028, g + 1.02, -0.19, BROWN, WOOD);
      K.box(-0.25, g + 0.86, -0.25, 0.25, g + 0.98, -0.2, WOODC, WOOD); K.box(-0.07, g + 0.48, -0.24, 0.07, g + 0.86, -0.21, WOODC, WOOD);
    } },
    table: { r: 0.75, gap: 0.5, mw: '张', far: 3.4, block: [[-0.62, -0.45, 0.62, 0.45, 0.8]], pic(K, g) {
      legs(K, g, 0.52, 0.35, 0.74, 0.04, BROWN); K.box(-0.62, g + 0.73, -0.45, 0.62, g + 0.80, 0.45, WOODC, WOOD); K.box(-0.54, g + 0.62, -0.37, 0.54, g + 0.72, 0.37, BROWN, WOOD);
      K.cyl(0.1, 0, [[g + 0.8, 0.07], [g + 0.9, 0.11], [g + 0.98, 0.06]], 10, [0.45, 0.62, 0.70]); for (const p of [[-0.2, 0.15], [-0.25, -0.12]]) K.cyl(p[0], p[1], [[g + 0.8, 0.03], [g + 0.86, 0.045]], 9, SNOW);
    } },
    lamp: { r: 0.3, gap: 0.8, mw: '盏', far: 3.6, block: [[-0.1, -0.1, 0.1, 0.1, 3]], pic(K, g) {
      K.cyl(0, 0, [[g - 0.4, 0.14], [g + 0.1, 0.12], [g + 0.14, 0.065], [g + 2.95, 0.055]], 9, BROWN, WOOD);
      K.box(-0.03, g + 2.74, 0, 0.03, g + 2.82, 0.5, BROWN, WOOD); K.limb([0, g + 2.45, 0.02], [0, g + 2.76, 0.32], 0.02, 0.02, 5, BROWN, WOOD);
      K.lantern(0, g + 2.2, 0.42, 1.25, 0.56);
    } },
    rock: { r: 0.62, gap: 0.3, mw: '块', far: 3.4, block: [[-0.5, -0.42, 0.5, 0.42, 0.62]], pic(K, g, rnd) {
      K.ball(0, g + 0.22, 0, 0.6, 0.5, STONEC, STONE); K.ball(-0.28, g + 0.12, 0.2, 0.36, 0.34, [0.62, 0.60, 0.56], STONE); K.ball(0.3, g + 0.1, -0.12, 0.34, 0.42, [0.66, 0.64, 0.58], STONE);
    } },
    jar: { r: 0.45, gap: 0.3, mw: '口', far: 3.1, block: [[-0.36, -0.36, 0.36, 0.36, 0.8]], pic(K, g) {
      K.cyl(0, 0, [[g - 0.2, 0.26], [g + 0.35, 0.40], [g + 0.72, 0.34], [g + 0.80, 0.38]], 16, CLAY); K.cyl(0, 0, [[g + 0.8, 0.33], [g + 0.805, 0.33]], 14, [0.20, 0.40, 0.44]);
      K.leaves(0.1, g + 0.84, 0.05, 0.16, 0.05, 8, 0.1, [0.24, 0.46, 0.2], [0.5, 0.7, 0.3], () => 0.4, 0.2);
    } },
    crate: { r: 0.5, gap: 0.3, mw: '个', far: 3.1, block: [[-0.4, -0.4, 0.4, 0.4, 0.8]], pic(K, g) {
      K.box(-0.4, g - 0.2, -0.4, 0.4, g + 0.8, 0.4, WOODC, WOOD); for (const y of [0.06, 0.7]) K.box(-0.43, g + y, -0.43, 0.43, g + y + 0.08, 0.43, BROWN, WOOD);
    } },
    hay: { r: 0.85, gap: 0.4, mw: '堆', far: 3.8, block: [[-0.7, -0.6, 0.7, 0.6, 1.4], [-0.6, -0.7, 0.6, 0.7, 1.4]], pic(K, g) { K.cyl(0, 0, [[g - 0.2, 0.75], [g + 0.55, 0.80], [g + 1.3, 0.36], [g + 1.65, 0.04]], 12, STRAW, G.MAT.PLASTER); K.cyl(0, 0, [[g + 0.5, 0.82], [g + 0.58, 0.82]], 12, WOODC); } },
    scare: { r: 0.5, gap: 0.6, mw: '个', far: 3.6, block: [[-0.14, -0.14, 0.14, 0.14, 1.9]], pic(K, g) {
      K.cyl(0, 0, [[g - 0.3, 0.05], [g + 1.9, 0.045]], 7, BROWN, WOOD); K.limb([-0.75, g + 1.38, 0], [0.75, g + 1.38, 0], 0.035, 0.035, 6, BROWN, WOOD);
      K.cyl(0, 0, [[g + 0.45, 0.40], [g + 0.95, 0.28], [g + 1.4, 0.25], [g + 1.52, 0.11]], 12, [0.26, 0.42, 0.70]); for (const s of [-1, 1]) K.limb([s * 0.1, g + 1.4, 0], [s * 0.62, g + 1.36, 0], 0.11, 0.16, 9, [0.26, 0.42, 0.70]);
      K.ball(0, g + 1.72, 0, 0.19, 0.21, STRAW); eyes(K, 0, g + 1.75, 0.18, 0.07, 0.024); K.fan(0, g + 1.69, 0.2, 0.06, 0.04, PI, PI * 2, 8, RED);
      K.cyl(0, 0, [[g + 1.84, 0.44], [g + 1.92, 0.30], [g + 2.1, 0.05]], 13, [0.86, 0.66, 0.30]);
    } },
    snowman: { r: 0.6, gap: 0.5, mw: '个', far: 3.6, block: [[-0.42, -0.42, 0.42, 0.42, 1.5]], pic(K, g) {
      K.ball(0, g + 0.42, 0, 0.52, 0.48, SNOW); K.ball(0, g + 1.12, 0, 0.36, 0.34, SNOW); eyes(K, 0, g + 1.2, 0.33, 0.11, 0.035); K.limb([0, g + 1.1, 0.33], [0, g + 1.08, 0.58], 0.045, 0.01, 7, [1, 0.5, 0.1]);
      K.cyl(0, 0, [[g + 0.80, 0.34], [g + 0.90, 0.34]], 14, RED); K.box(0.12, g + 0.5, 0.3, 0.22, g + 0.86, 0.5, RED); K.cyl(0, 0, [[g + 1.40, 0.30], [g + 1.44, 0.30], [g + 1.45, 0.20], [g + 1.72, 0.19]], 14, INK);
      for (const s of [-1, 1]) K.limb([s * 0.4, g + 0.62, 0], [s * 0.85, g + 0.98, 0.05], 0.022, 0.014, 5, BROWN, WOOD);
    } },
    fence: { r: 1.0, gap: 0.1, mw: '段', far: 3.8, block: [[-0.95, -0.07, 0.95, 0.07, 0.95]], pic(K, g) {
      for (let i = 0; i < 8; i++) { const u = -0.88 + i * 0.251; K.box(u - 0.04, g - 0.3, -0.03, u + 0.04, g + 0.88 + 0.07 * (i % 2), 0.03, [0.78, 0.68, 0.42], WOOD); } for (const y of [0.3, 0.68]) K.box(-0.95, g + y, 0.03, 0.95, g + y + 0.06, 0.06, WOODC, WOOD);
    } },
    umbrella: { r: 0.45, gap: 1.3, mw: '把', far: 3.8, head: 1.0, block: [[-0.12, -0.12, 0.12, 0.12, 2.3]], pic(K, g, rnd, m) {
      const c = FLOWERS[m.color] || RED;
      K.cyl(0, 0, [[g - 0.2, 0.24], [g + 0.1, 0.22]], 12, STONEC, STONE); K.cyl(0, 0, [[g, 0.035], [g + 2.4, 0.03]], 8, WOODC, WOOD);
      K.cyl(0, 0, [[g + 2.0, 1.3], [g + 2.2, 0.95], [g + 2.42, 0.4], [g + 2.5, 0.04]], 16, c); K.cyl(0, 0, [[g + 1.985, 1.31], [g + 2.03, 1.28]], 16, GOLD);
    } },
    // 小动物：蹲在那里，朝着你
    cat: { r: 0.3, gap: 0.35, mw: '只', far: 2.7, block: [[-0.13, -0.2, 0.13, 0.2, 0.5]], pic(K, g, rnd) { beast(K, g, [[0.92, 0.56, 0.22], [0.30, 0.29, 0.31], [0.96, 0.94, 0.90]][Math.floor(rnd() * 3)], 1, 'cat'); } },
    dog: { r: 0.35, gap: 0.4, mw: '只', far: 2.9, block: [[-0.16, -0.26, 0.16, 0.26, 0.62]], pic(K, g, rnd) { beast(K, g, [[0.86, 0.64, 0.36], [0.52, 0.34, 0.20], [0.95, 0.93, 0.88]][Math.floor(rnd() * 3)], 1.35, 'dog'); } },
    rabbit: { r: 0.28, gap: 0.35, mw: '只', far: 2.6, block: [[-0.12, -0.17, 0.12, 0.17, 0.42]], pic(K, g) { beast(K, g, [0.97, 0.96, 0.95], 0.82, 'rabbit'); } },
    hen: { r: 0.28, gap: 0.35, mw: '只', far: 2.6, block: [[-0.12, -0.18, 0.12, 0.18, 0.4]], pic(K, g, rnd) {
      const c = [[0.97, 0.96, 0.93], [0.78, 0.42, 0.20], [0.90, 0.66, 0.34]][Math.floor(rnd() * 3)];
      K.ball(0, g + 0.21, -0.02, 0.14, 0.13, c); K.ball(0, g + 0.36, 0.1, 0.065, 0.075, c); K.ball(0, g + 0.45, 0.1, 0.022, 0.035, RED); K.limb([0, g + 0.36, 0.15], [0, g + 0.35, 0.22], 0.02, 0.004, 5, GOLD); eyes(K, 0, g + 0.38, 0.14, 0.045, 0.012);
      K.ball(0, g + 0.31, -0.16, 0.06, 0.11, c); for (const s of [-0.05, 0.05]) K.box(s - 0.01, g, -0.01, s + 0.01, g + 0.12, 0.01, GOLD);
    } }
  };
  function beast(K, g, c, s, sort) {
    const pale = c.map(v => Math.min(1, v * 0.4 + 0.6)), B = (u, y, v, r, ry, col) => K.ball(u * s, g + y * s, v * s, r * s, ry * s, col);
    B(0, 0.16, -0.06, 0.15, 0.16, c); B(0, 0.26, 0.02, 0.11, 0.15, c); B(0, 0.24, 0.09, 0.07, 0.11, pale);
    B(0, 0.44, 0.06, 0.115, 0.10, c); B(0, 0.41, 0.15, 0.055, 0.04, pale); B(0, 0.43, 0.20, 0.016, 0.013, sort === 'rabbit' ? RED : INK); eyes(K, 0, g + 0.47 * s, 0.155 * s, 0.05 * s, 0.016 * s);
    for (const a of [-1, 1]) {
      B(a * 0.07, 0.04, 0.13, 0.042, 0.04, pale); B(a * 0.12, 0.07, -0.02, 0.06, 0.07, c);
      if (sort === 'cat') K.limb([a * 0.065 * s, g + 0.51 * s, 0.05 * s], [a * 0.085 * s, g + 0.60 * s, 0.05 * s], 0.036 * s, 0.004, 6, c);
      else if (sort === 'dog') B(a * 0.115, 0.44, 0.05, 0.03, 0.075, c.map(v => v * 0.7));
      else { B(a * 0.045, 0.62, 0.02, 0.026, 0.12, c); B(a * 0.045, 0.62, 0.04, 0.014, 0.09, [1, 0.72, 0.76]); }
    }
    if (sort === 'rabbit') B(0, 0.15, -0.21, 0.05, 0.05, SNOW); else K.limb([0, g + 0.08 * s, -0.18 * s], [0.12 * s, g + (sort === 'dog' ? 0.34 : 0.2) * s, -0.26 * s], 0.032 * s, 0.018 * s, 6, c);
  }

  // ================= 添和拿走 =================
  G.made = []; G.madeV = 0;
  let count = 0;
  function put(o) {                                  // o: { id, kind, sort, name, x, z, f, size, color }
    const k = KINDS[o.kind], T = G.frame(o.x, o.z, o.f), g = G.ground(o.x, o.z);
    const m = Object.assign({ T, g, v: 1, stage: 0, r: k.r * (o.kind === 'tree' ? 1 : 1) }, o);
    m.build = (K, y, st, rnd) => k.pic(K, y, rnd, m);
    const n = G.solidList.length;
    if (o.kind === 'tree') { const r = (o.sort === '竹子' ? 0.26 : 0.17) * o.size; G.solid(o.x - r, g - 0.4, o.z - r, o.x + r, g + 2 * o.size, o.z + r); }
    for (const b of k.block || []) { const p = T(b[0], b[1]), q = T(b[2], b[3]); G.solid(p[0], g - 0.4, p[1], q[0], g + b[4], q[1]); }
    m.solids = G.solidList.slice(n);
    count = Math.max(count, Number(o.id.slice(1)) || 0);
    G.made.push(m); G.madeV++;
    if (m.solids.length) { G.indexSolids(); R.changed(m.x, m.z, m.r); }
    if (o.kind === 'lamp') { const p = T(0, 0.42); G.addLamp({ x: p[0], y: g + 2.2, z: p[1], size: 2.1, reach: 9, power: 1.2, key: m.id }); }
    return m;
  }
  function drop(m) {
    const i = G.made.indexOf(m);
    if (i < 0) return;
    G.made.splice(i, 1); G.madeV++;
    if (m.solids.length) { for (const s of m.solids) G.solidList.splice(G.solidList.indexOf(s), 1); G.indexSolids(); R.changed(m.x, m.z, m.r); }
    if (m.kind === 'lamp') G.dropLamp(m.id);
  }
  G.unmake = drop;
  const bare = m => ({ id: m.id, kind: m.kind, sort: m.sort, name: m.name, x: m.x, z: m.z, f: m.f, size: m.size, color: m.color });
  G.madeSaved = () => G.made.map(bare);
  G.remake = function (l) { for (const m of G.made.slice()) drop(m); count = 0; for (const o of l) put(o); };
  G.bare = bare; G.putBack = put;

  // ================= 挑空地 =================
  const work = Object.values(G.work);
  const gapTo = (x, z, y, tall) => {                 // 离最近的挡路东西多远
    let d = 9;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const s of G.near(x + a * 1.6, z + b * 1.6)) {
      if (s.y2 <= y + 0.05 || s.y1 >= y + tall) continue;
      d = Math.min(d, Math.hypot(x - clamp(x, s.x1, s.x2), z - clamp(z, s.z1, s.z2)));
    }
    return d;
  };
  // 这里放得下吗。tight：实在没地方时挤一点
  function fits(k, size, x, z, tight) {
    const me = G.me, r = k.r, out = r + 0.3, d = Math.hypot(x - me.x, z - me.z);
    if (d < Math.max(2.15, r + 1.2) || d > 7.8 || z > 32.6 - r && z < 47.4 + r) return false;
    const y = G.ground(x, z), h = G.houseAt(x, z);
    if (y < 0.5 || h && (k === KINDS.tree || h !== G.houseAt(me.x, me.z))) return false;
    for (const a of [-1, 1]) for (const b of [-1, 1]) if (!G.inside(x + a * out, z + b * out) || Math.abs(G.ground(x + a * r * 0.7, z + b * r * 0.7) - y) > 0.45) return false;
    if (gapTo(x, z, y, 2) < r + (tight ? 0.12 : h ? 0.3 : 0.75)) return false;
    if (k.head && gapTo(x, z, y + 1.7, 3) < k.head * size * [1.1, 0.7, 0.45][tight]) return false;   // 树冠不碰墙
    for (const p of G.folk) {
      if (Math.hypot(p.x - x, p.z - z) < r + 0.85 || Math.hypot(p.home.x - x, p.home.z - z) < r + 0.7) return false;
      for (const s of p.plan) if (Math.hypot(s.x - x, s.z - z) < r + 0.55) return false;
      if (p.order && Math.hypot(p.order.x - x, p.order.z - z) < r + 0.55) return false;
    }
    for (const p of work) if (Math.hypot(p[0] - x, p[1] - z) < r + 0.55) return false;
    for (const q of G.houses) if (Math.hypot(q.front[0] - x, q.front[1] - z) < r + 1 || Math.hypot(q.door[0] - x, q.door[1] - z) < r + 1 || Math.hypot(q.room[0] - x, q.room[1] - z) < r + 0.7) return false;
    for (const t of G.things) if (Math.hypot(t.x - x, t.z - z) < r + 0.6 || Math.hypot(t.tx - x, t.tz - z) < r + 0.7) return false;
    for (const m of G.made) if (Math.hypot(m.x - x, m.z - z) < r + m.r + Math.max(k.gap, KINDS[m.kind].gap) * [1, 0.6, 0.3][tight]) return false;
    return true;
  }
  // 放下以后，有没有谁平常要走的路断了
  function cuts(o) {
    const k = KINDS[o.kind], r = k.r + 0.4, ask = [];
    if (o.kind === 'flower') return false;
    for (const p of G.folk) p.plan.forEach((s, i) => {
      const n = p.plan[(i + 1) % p.plan.length];
      if (s.spot === n.spot) return;
      const w = R.route(s.spot, n.spot);
      if (!w) return;
      for (let q = 0; q < w.len; q += 0.4) { const a = R.at(w, q); if (Math.hypot(a.x - o.x, a.z - o.z) < r) { ask.push([s.spot, n.spot]); return; } }
    });
    if (!ask.length) return false;
    const m = put(Object.assign({}, o, { kind: o.kind === 'lamp' ? 'crate' : o.kind })), bad = ask.some(a => !R.route(a[0], a[1]));
    drop(m);
    return bad;
  }
  const wrap = a => a - PI * 2 * Math.round(a / (PI * 2));
  // want: { kind, sort, name, size, color, n, dirs: [朝哪（弧度，相对脸朝的方向）…], ring, dist, at: { x, z } 想挨着哪 }，返回放好的那些
  G.make = function (want) {
    const me = G.me, k = KINDS[want.kind], done = [], step = 0.3, t0 = performance.now();
    let from = 0;                                    // 宽松的摆法已经放不下了，后面几个就直接挤着放
    for (let i = 0; i < want.n; i++) {
      const dir = want.ring ? i / want.n * PI * 2 : want.dirs.length ? want.dirs[i % want.dirs.length] : null;
      const pref = clamp(want.dist || k.far, Math.max(2.4, k.r + 1.4), 7.4), l = [];
      const spread = want.ring ? [0.5] : dir === null ? [0.55, 1.1, PI] : [0.6, 0.95];
      let best = null;
      if (i > 5 && performance.now() - t0 > 500) break;   // 一口气要太多，别把画面卡住
      search: for (let tight = want.dirs.length > 1 ? 0 : from; tight < 3; tight++) for (const wide of tight === 2 && dir !== null ? [1.2] : spread) {
        l.length = 0;
        for (let r = 2.2; r <= 7.7; r += step) for (let a = 0; a <= wide; a += step / r) for (const s of a ? [1, -1] : [1]) {
          const t = me.yaw + (dir || 0) + a * s, x = me.x + S(t) * r, z = me.z - C(t) * r;
          let v = a * (dir === null ? 1.6 : 2.4) + Math.abs(r - pref) * 0.7;
          if (!dir && !want.ring && (k.block || want.kind === 'tree')) v += Math.max(0, 0.3 - a) * 3;   // 别正正挡在眼前
          for (const m of done) v += Math.max(0, 0.4 - Math.abs(wrap(Math.atan2(m.x - me.x, me.z - m.z) - t))) * 2.5;   // 也别一个躲在另一个后面
          if (want.at) v =Math.hypot(want.at.x - x, want.at.z - z) * 2;
          if (want.at && v > 9) continue;
          l.push([v, x, z]);
        }
        l.sort((a, b) => a[0] - b[0]);
        const free = l.filter(q => fits(k, want.size, q[1], q[2], tight));
        for (const near of [true, false]) for (const q of free) {   // 先挑眼睛看得见的，不隔着墙
          if (near && !R.line(me.x, me.z, q[1], q[2], 0.02)) continue;
          const dx = me.x - q[1], dz = me.z - q[2], f = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : (dz > 0 ? 0 : 2);
          const o = { id: 'm' + (count + 1), kind: want.kind, sort: want.sort || '', name: want.name, x: Math.round(q[1] * 100) / 100, z: Math.round(q[2] * 100) / 100, f, size: want.size, color: want.color || '' };
          if (cuts(o)) continue;
          best = o; from = tight; break search;
        }
      }
      if (!best) { if (want.dirs.length > 1 || want.ring) continue; break; }
      const m = put(best); done.push(m);
      if (m.solids.length) G.rethink(m.x, m.z, m.r);
    }
    return done;
  };
  // 名字里有哪种树
  G.treeSort = s => SORTS[s] ? s : '树';
})();
