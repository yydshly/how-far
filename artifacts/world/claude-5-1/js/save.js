'use strict';
// 记住：做过的事、第几天几点、地上多湿、人站在哪、听过的话和它们留下的一切。
// 存两份：localStorage 读得快，但浏览器隔几秒才真正写进硬盘；IndexedDB 要求当场写好，浏览器被强行关掉也不丢。
// 主要那份坏了就当第一次来，不去拼凑。
(function () {
  const G = window.G, KEY = 'jinyedao', FIRST = 10;
  let seq = 0, mute = false, db = null, opened = false, started = false;

  const sum = s => { let h = 7; for (let i = 0; i < s.length; i++) h = Math.imul(h, 31) + s.charCodeAt(i) | 0; return (h >>> 0).toString(36); };
  function write() {
    const me = G.me, done = {};
    for (const t of G.things) if (t.at !== null) done[t.id] = t.at;
    seq = Math.max(seq + 1, Date.now());
    // 听过的话、按话添的东西、改过的天气和灯、正听话做事的人（站在哪、去哪）
    const orders = G.folk.filter(p => p.order).map(p => ({ id: p.id, x: p.x, z: p.z, yaw: p.yaw, o: Object.assign({}, p.order, { seg: undefined }) }));
    const s = JSON.stringify({ seq, T: G.day.T, wet: G.day.wet, x: me.x, z: me.z, yaw: me.yaw, done,
      made: G.madeSaved(), heard: G.heard.slice(-300), sky: G.day.sky, rules: G.day.rules, orders, talk: G.talkSaved() });
    return sum(s) + '|' + s;
  }
  const num = (v, a, b) => typeof v === 'number' && v >= a && v <= b;
  function read(text) {                              // 有一点不对就返回 null
    try {
      const i = text.indexOf('|'), body = text.slice(i + 1);
      if (i < 1 || sum(body) !== text.slice(0, i)) return null;
      const s = JSON.parse(body);
      if (!num(s.seq, 0, 1e15) || !num(s.T, FIRST, 1e7) || !num(s.wet, 0, 1) || !s.done || typeof s.done !== 'object') return null;
      for (const k in s.done) if (!num(s.done[k], FIRST, s.T)) return null;
      for (const k of ['made', 'heard', 'rules', 'orders']) if (!Array.isArray(s[k])) s[k] = [];   // 上一级留下的没有这些
      if (!s.made.every(m => m && G.madeKinds[m.kind] && num(m.x, -1e3, 1e3) && num(m.z, -1e3, 1e3) && [0, 1, 2, 3].includes(m.f) && num(m.size, 0.2, 3) && typeof m.id === 'string' && typeof m.name === 'string')) return null;
      if (!s.heard.every(h => h && typeof h.text === 'string' && typeof h.reply === 'string' && typeof h.ok === 'boolean')) return null;
      if (!s.rules.every(r => r && num(r.e, 0, 1e7) && Array.isArray(r.keys))) return null;
      if (!s.orders.every(q => q && G.folk[q.id - 1] && num(q.x, -1e3, 1e3) && num(q.z, -1e3, 1e3) && q.o && num(q.o.x, -1e3, 1e3) && num(q.o.z, -1e3, 1e3) && num(q.o.stay, 0, 100) && (q.o.until === null || num(q.o.until, 0, 1e7)))) return null;
      if (s.sky && !(num(s.sky.s, 0, 1e7) && num(s.sky.e, 0, 1e7) && num(s.sky.r0, 0, 1) && num(s.sky.o0, 0, 1))) return null;
      return s;
    } catch (e) { return null; }
  }
  function apply(s) {
    G.day.sky = s.sky || null; G.day.rules = s.rules || [];
    G.setTime(s.T, s.wet);
    G.remake(s.made || []);
    G.heard = (s.heard || []).map(h => ({ text: h.text, ok: h.ok, reply: h.reply }));
    G.talkBack(s.talk);
    for (const p of G.folk) p.order = null;
    for (const q of s.orders || []) { const p = G.folk[q.id - 1]; p.x = q.x; p.z = q.z; p.yaw = q.yaw || 0; G.order(p, q.o); }
    for (const t of G.things) t.at = Object.prototype.hasOwnProperty.call(s.done, t.id) ? s.done[t.id] : null;
    if (num(s.x, -1e4, 1e4) && num(s.z, -1e4, 1e4) && num(s.yaw, -1e6, 1e6) && G.free(s.x, s.z)) G.put(s.x, s.z, Math.sin(s.yaw), -Math.cos(s.yaw));
    G.tend(true); G.relight(); G.settleFolk();
  }
  const blank = () => apply({ T: FIRST, wet: 0, done: {} });

  // ---- 两个存放的地方 ----
  const local = {
    get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } },
    set(v) { try { if (v === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, v); } catch (e) { /* 存不了也照样能玩 */ } }
  };
  function deep(text) {                              // text 是 null 表示“忘掉了”
    if (!db) return;
    try {
      const t = db.transaction('kv', 'readwrite', { durability: 'strict' });
      t.onerror = t.onabort = e => { if (e.preventDefault) e.preventDefault(); };
      t.objectStore('kv').put({ seq, text }, KEY);
    } catch (e) { db = null; }
  }

  G.remember = function (now) {                      // now：这一刻就要写牢
    if (now === true) mute = false;
    if (mute || !started && now !== true) return;
    const text = write();
    local.set(text);
    if (opened && now) deep(text);
  };
  G.forget = function () {
    mute = true; seq = Math.max(seq + 1, Date.now());
    local.set(null); deep(null);
    G.stopFollow(); G.advance(); blank();
  };

  // ---- 打开时：先看 localStorage，再等另一份 ----
  const raw = local.get(), mine = raw === null ? null : read(raw), broken = raw !== null && !mine;
  G.cameBack = false;
  if (mine) { seq = mine.seq; apply(mine); G.cameBack = true; }
  if (broken) local.set(null);
  let waiting = [];
  const settle = () => { if (opened) return; opened = true; started = true; if (broken) deep(null); for (const f of waiting) f(); waiting = []; };
  G.whenRemembered = f => { if (opened) f(); else waiting.push(f); };
  function compare(rec) {
    if (broken || !rec || !num(rec.seq, 0, 1e15) || rec.seq <= seq) return;
    if (rec.text === null) { if (mine) { local.set(null); blank(); G.cameBack = false; } seq = rec.seq; return; }
    const s = typeof rec.text === 'string' ? read(rec.text) : null;
    if (s) { seq = s.seq; apply(s); G.cameBack = true; }
  }
  try {
    const q = indexedDB.open(KEY, 1);
    q.onupgradeneeded = () => { q.result.createObjectStore('kv'); };
    q.onerror = e => { e.preventDefault(); settle(); };
    q.onblocked = settle;
    q.onsuccess = () => {
      try {
        const d = q.result, g = d.transaction('kv').objectStore('kv').get(KEY);
        d.onversionchange = () => { d.close(); db = null; };
        g.onsuccess = () => { db = d; if (!opened) compare(g.result); settle(); };
        g.onerror = e => { e.preventDefault(); db = d; settle(); };
      } catch (e) { settle(); }
    };
  } catch (e) { settle(); }
  setTimeout(settle, 1500);                          // 实在等不到就不等了

  let n = 0;
  setInterval(() => G.remember(++n % 5 === 0 ? 'both' : false), 1000);
  const leave = () => G.remember('both');
  window.addEventListener('pagehide', leave);
  document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); });
  // 同时开着两个窗口：另一个窗口里做过的事这里也算数，那边忘掉这里也忘掉
  window.addEventListener('storage', e => {
    if (e.key !== KEY) return;
    if (e.newValue === null) { mute = true; blank(); return; }
    const s = read(e.newValue);
    if (!s) return;
    let more = false;
    for (const t of G.things) if (t.at === null && num(s.done[t.id], FIRST, 1e7)) { t.at = Math.min(s.done[t.id], G.day.T); more = true; }
    if (more) { G.tend(true); G.relight(); }
  });
})();
