'use strict';
// 走路的人：按键、鼠标、碰撞。脚永远踩在 G.ground 上，身体永远不进 G.solidList 里的方块。
(function () {
  const { clamp } = MX;
  const G = window.G;
  const RADIUS = 0.3, TALL = 1.7, EYE = 1.62, WALK = 3.8, RUN = 6.8, TURN = 1.9, STEP = 0.08;

  const me = G.me = { x: 0, y: 0, z: 107, yaw: 0, pitch: 0.06, vx: 0, vz: 0, eyeY: 0, walked: 0, bob: 0, moving: false,
    nudge: false, stuck: 0, pass: 0 };               // 碰到了人、被人挡了多久、还能侧身挤过去多久
  me.y = G.ground(me.x, me.z); me.eyeY = me.y + EYE;
  // people.js 准备好之前先空着，这时按键也不会出错
  G.folk = []; G.follow = { who: null, looked: 0 }; G.liveOn = G.settleFolk = G.stopFollow = () => {};

  function touches(s, x, y, z) {
    if (s.y2 <= y + 0.02 || s.y1 >= y + TALL) return false;
    const dx = x - clamp(x, s.x1, s.x2), dz = z - clamp(z, s.z1, s.z2);
    return dx * dx + dz * dz < (RADIUS - 1e-5) * (RADIUS - 1e-5);
  }
  const free = G.free = function (x, z) {
    if (!G.inside(x, z)) return false;
    const y = G.ground(x, z);
    for (const s of G.near(x, z)) if (touches(s, x, y, z)) return false;
    return true;
  };

  // 要去的地方站着谁。只挡“越走越近”，所以永远走得开；人自己从不推玩家
  const GAP = 0.52;
  function person(x, z) {
    if (me.pass > 0 || !G.folk) return null;
    for (const p of G.folk) {
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < GAP && d < Math.hypot(me.x - p.x, me.z - p.z) - 1e-6) return p;
    }
    return null;
  }

  // 走一小步：碰到东西先顺着它滑开，滑不开就只走一个方向，再不行就停住
  function tryStep(dx, dz) {
    let nx = me.x + dx, nz = me.z + dz;
    const who = person(nx, nz);
    if (who) {
      me.nudge = true;
      const ex = nx - who.x, ez = nz - who.z, d = Math.hypot(ex, ez) || 1, r = Math.min(GAP, Math.hypot(me.x - who.x, me.z - who.z)) + 1e-4;
      nx = who.x + ex / d * r; nz = who.z + ez / d * r;
    }
    for (let i = 0; i < 5; i++) {
      const y = G.ground(nx, nz);
      let hit = false;
      for (const s of G.near(nx, nz)) {
        if (!touches(s, nx, y, nz)) continue;
        const cx = clamp(nx, s.x1, s.x2), cz = clamp(nz, s.z1, s.z2), ex = nx - cx, ez = nz - cz, d = Math.hypot(ex, ez);
        if (d < 1e-6) { i = 9; break; }
        nx = cx + ex / d * RADIUS; nz = cz + ez / d * RADIUS; hit = true;
      }
      if (!hit) break;
    }
    if (Math.hypot(nx - me.x, nz - me.z) < STEP * 2.5 && free(nx, nz) && !person(nx, nz)) { me.x = nx; me.z = nz; return; }
    if (dx && free(me.x + dx, me.z) && !person(me.x + dx, me.z)) { me.x += dx; return; }
    if (dz && free(me.x, me.z + dz) && !person(me.x, me.z + dz)) me.z += dz;
  }

  // ---- 按键和鼠标 ----
  const keys = new Set();
  const USED = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'ShiftLeft', 'ShiftRight']);
  G.onFirstInput = [];
  let first = true;
  const begin = () => { if (first) { first = false; for (const f of G.onFirstInput) f(); } };
  G.begin = begin;
  window.addEventListener('keydown', e => {
    if (G.talking || e.ctrlKey || e.metaKey || e.altKey) return;   // 正在打字，不走路
    if (e.code === 'KeyE') {                         // 做眼前的这件事
      e.preventDefault();
      if (!e.repeat) { begin(); G.advance(); G.act(); }
      return;
    }
    if (e.code === 'KeyF' && !e.repeat) {            // 跟着最近看着的那个人，再按一次就不跟了
      begin();
      if (G.follow.who) G.stopFollow(); else if (G.focus) G.startFollow(G.focus);
      return;
    }
    if (!USED.has(e.code)) return;
    e.preventDefault(); G.advance(); keys.add(e.code); begin();
  });
  window.addEventListener('keyup', e => { if (USED.has(e.code)) { G.advance(); keys.delete(e.code); } });
  window.addEventListener('blur', () => { keys.clear(); drag = null; });
  G.letGo = () => { G.advance(); keys.clear(); };     // 打开输入框时，按着的键都松开

  const canvas = document.getElementById('view');
  let drag = null;
  const look = (x, y) => {
    if (!drag) return;
    const k = 2.6 / Math.max(500, window.innerWidth);
    me.yaw += (x - drag.x) * k * 1.3; me.pitch = clamp(me.pitch - (y - drag.y) * k, -1.25, 1.25);
    drag.x = x; drag.y = y;
    G.follow.looked = performance.now();             // 自己转了头，先不替他转
  };
  window.addEventListener('mousedown', e => { if (e.button === 0) { drag = { x: e.clientX, y: e.clientY }; canvas.classList.add('drag'); begin(); } });
  window.addEventListener('mousemove', e => look(e.clientX, e.clientY));
  const endDrag = () => { drag = null; canvas.classList.remove('drag'); };
  window.addEventListener('mouseup', endDrag);
  // 触屏：左半边拖动走路，右半边拖动转身
  const touch = { id: null, x: 0, y: 0, fx: 0, fz: 0, lookId: null };
  canvas.addEventListener('touchstart', e => {
    e.preventDefault(); begin();
    for (const t of e.changedTouches) {
      if (t.clientX < window.innerWidth / 2 && touch.id === null) { touch.id = t.identifier; touch.x = t.clientX; touch.y = t.clientY; }
      else { touch.lookId = t.identifier; drag = { x: t.clientX, y: t.clientY }; }
    }
  }, { passive: false });
  canvas.addEventListener('touchmove', e => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === touch.id) { touch.fx = clamp((t.clientX - touch.x) / 60, -1, 1); touch.fz = clamp((touch.y - t.clientY) / 60, -1, 1); }
      else if (t.identifier === touch.lookId) look(t.clientX, t.clientY);
    }
  }, { passive: false });
  const touchEnd = e => {
    for (const t of e.changedTouches) {
      if (t.identifier === touch.id) { touch.id = null; touch.fx = touch.fz = 0; }
      if (t.identifier === touch.lookId) { touch.lookId = null; drag = null; }
    }
  };
  canvas.addEventListener('touchend', touchEnd); canvas.addEventListener('touchcancel', touchEnd);
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  // ---- 每一小段时间推进一次 ----
  function tick(dt) {
    const on = k => keys.has(k) ? 1 : 0;
    me.yaw += (on('ArrowRight') - on('ArrowLeft')) * TURN * dt;
    me.pitch = clamp(me.pitch + (on('ArrowUp') - on('ArrowDown')) * 1.1 * dt, -1.25, 1.25);
    let f = on('KeyW') - on('KeyS') + touch.fz, r = on('KeyD') - on('KeyA') + touch.fx;
    const l = Math.hypot(f, r);
    if (l > 1) { f /= l; r /= l; }
    const sp = on('ShiftLeft') || on('ShiftRight') ? RUN : WALK, s = Math.sin(me.yaw), c = Math.cos(me.yaw);
    // 正前方是 (s, -c)，右手边是 (c, s)
    let wx = (s * f + c * r) * sp, wz = (-c * f + s * r) * sp;
    if (on('ArrowLeft') || on('ArrowRight') || on('ArrowUp') || on('ArrowDown')) G.follow.looked = performance.now();
    if (G.follow.who) {
      if (l > 0) G.stopFollow();                     // 自己一走就不跟了
      else { const g = G.lead(dt); wx = g.x; wz = g.z; }
    }
    const k = 1 - Math.exp(-dt * 14);
    me.vx += (wx - me.vx) * k; me.vz += (wz - me.vz) * k;
    if (l === 0 && Math.hypot(me.vx, me.vz) < 0.05) me.vx = me.vz = 0;

    const ox = me.x, oz = me.z, dx = me.vx * dt, dz = me.vz * dt, len = Math.hypot(dx, dz);
    if (len > 0) {
      const n = Math.ceil(len / STEP);
      for (let i = 0; i < n; i++) tryStep(dx / n, dz / n);
    }
    me.y = G.ground(me.x, me.z);
    const went = Math.hypot(me.x - ox, me.z - oz);
    // 被人堵住半秒（比如门口对面碰上），就侧身过去，不会卡死
    me.pass = Math.max(0, me.pass - dt);
    me.stuck = me.nudge && went < len * 0.35 ? me.stuck + dt : Math.max(0, me.stuck - dt);
    me.nudge = false;
    if (me.stuck > 0.45) { me.stuck = 0; me.pass = 1.4; }
    me.moving = went > dt * 0.5;
    me.walked += went;
    me.bob += ((me.moving ? 1 : 0) - me.bob) * (1 - Math.exp(-dt * 8));
    const want = me.y + EYE;
    me.eyeY += (want - me.eyeY) * (1 - Math.exp(-dt * 16));
    me.eyeY = clamp(me.eyeY, want - 0.35, want + 0.35);
  }

  // 按真实时间推进；画面慢的时候也走同样远
  let last = performance.now();
  G.startClock = function () { last = performance.now(); };
  G.advance = function () {
    const now = performance.now(), real = (now - last) / 1000;
    let dt = Math.min(0.5, real);
    last = now;
    G.passTime(real * G.SPEED);                      // 世界的时间照实际过去的时间走，不打折
    G.liveOn(real);                                  // 岛上的人跟着过这一小段日子
    while (dt > 1e-6) { const h = Math.min(dt, 1 / 60); tick(h); dt -= h; }
  };
  G.camera = function () {
    const p = me.walked * Math.PI / 0.78;
    const s = Math.sin(p) * 0.012 * me.bob;
    return { eye: [me.x + Math.cos(me.yaw) * s, me.eyeY + Math.abs(Math.cos(p)) * 0.035 * me.bob, me.z + Math.sin(me.yaw) * s], yaw: me.yaw, pitch: me.pitch };
  };

  // ---- 给检查用的接口：都是上面真正在用的数据 ----
  // 把人放过去；那里正好有东西挡着时，放到旁边最近的空处
  function place(x, z, dx, dz) {
    if (!isFinite(x) || !isFinite(z)) return;
    let ok = free(x, z);
    for (let r = 0.1; !ok && r < 8; r += 0.1) for (let i = 0; i < 24; i++) {
      const a = i / 24 * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (free(px, pz)) { x = px; z = pz; ok = true; break; }
    }
    if (!ok) return;
    me.x = x; me.z = z; me.y = G.ground(x, z); me.eyeY = me.y + EYE;
    me.vx = me.vz = 0; me.bob = 0; me.moving = false; me.pitch = 0;
    if (Math.hypot(dx, dz) > 1e-9) me.yaw = Math.atan2(dx, -dz);
  }
  G.put = place;
  window.world = {
    state() {
      return { x: me.x, y: me.y, z: me.z, dir: { x: Math.sin(me.yaw), z: -Math.cos(me.yaw) }, hour: G.day.hour, rain: G.day.rain, wet: G.day.wet, day: G.dayOf(G.day.T) };
    },
    solids() { return G.solidList.map(s => ({ x1: s.x1, y1: s.y1, z1: s.z1, x2: s.x2, y2: s.y2, z2: s.z2 })); },
    ground(x, z) { return G.ground(x, z); },
    things() { return G.things.map(t => ({ id: t.id, kind: t.kind, name: t.name, x: t.x, z: t.z, dx: t.dx, dz: t.dz, done: t.at !== null })); },
    forget() { G.forget(); },
    lamps() { return G.lamps.filter(l => !l.of || l.of.at !== null).map(l => ({ x: l.x, y: l.y, z: l.z, on: l.on })); },
    skip(hours) {
      G.advance();
      const T = G.day.T;
      G.passTime(Number(hours));
      if (G.day.T !== T) { G.settleFolk(G.day.T - T); G.remember('both'); }   // 快进完，每个人都在这个时间该在的地方
    },
    place(x, z, dx, dz) { G.advance(); G.stopFollow(); place(x, z, dx, dz); },
    people() {
      return G.folk.map(p => ({
        id: p.id, name: p.name, x: p.x, y: p.y, z: p.z, doing: p.doing, walking: p.walking, home: { x: p.home.x, z: p.home.z },
        plan: p.plan.map(s => ({ from: s.from, to: s.to, doing: s.doing, x: s.x, z: s.z }))
      }));
    },
    showPeople(on) { G.folkShown = on !== false; },
    heard() { return G.heard.map(h => ({ text: h.text, ok: h.ok, reply: h.reply })); },
    made() { return G.made.map(m => ({ id: m.id, kind: m.kind, name: m.name, x: m.x, z: m.z })); }
  };
})();
