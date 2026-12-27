'use strict';
// 做事：眼前能做哪一件、按 E 真的去做、过了夜东西又添了什么、谁记得你。
(function () {
  const G = window.G, act = document.getElementById('act');
  for (const p of G.folk) G.addCurtain(p);

  const DAWN = 5, dawn = T => Math.floor((T - DAWN) / 24);   // 每天清早 5 点，做过的地方会有新样子
  G.dayOf = T => Math.floor(T / 24) + 1;
  let last = null;
  // 让每件事的样子跟上现在的日子。只往上加，从不变回去。返回有新样子的那些
  G.tend = function (all) {
    const d = dawn(G.day.T), fresh = [];
    if (!all && d === last) return fresh;
    last = d;
    for (const t of G.things) {
      const s = t.at === null ? -1 : Math.max(0, Math.min(t.grow, d - dawn(t.at)));
      if (s !== t.stage) { t.stage = s; t.v++; if (s > 0) fresh.push(t); }
    }
    for (const p of G.folk) {                        // 每个人记得你最近为他做的一件
      let best = null;
      for (const t of G.things) if (t.who === p.name && t.at !== null && (!best || t.at >= best.at)) best = t;
      p.thanks = !best ? '' : best.stage > 0 ? '“你的' + best.gift + '还在呢”' : '“谢谢你的' + best.gift + '”';
    }
    return fresh;
  };
  G.tend(true);

  // 站在哪、朝哪看，决定眼前是哪一件；没做过的优先
  function pick() {
    const me = G.me, fx = Math.sin(me.yaw), fz = -Math.cos(me.yaw);
    let best = null, score = 1e9;
    for (const t of G.things) {
      const d = Math.hypot(me.x - t.x, me.z - t.z);
      if (d > 1.8) continue;
      const ex = t.tx - me.x, ez = t.tz - me.z, c = (ex * fx + ez * fz) / (Math.hypot(ex, ez) || 1);
      if (c < 0.5) continue;
      const s = d + (1 - c) + (t.at === null ? 0 : 5);
      if (s < score) { score = s; best = t; }
    }
    return best;
  }
  G.act = function () {
    const t = pick();
    if (!t || t.at !== null) return;
    t.at = G.day.T;
    G.tend(true); G.relight(); G.remember(true); G.chime();
    G.showPrompt();
  };
  let line = '';
  G.showPrompt = function () {
    const t = pick(), s = !t ? '' : t.at === null ? '按 E ' + t.name : '第 ' + G.dayOf(t.at) + ' 天，你' + t.was;
    if (s === line) return;
    line = s;
    if (s) act.textContent = s;
    act.classList.toggle('can', !!t && t.at === null);
    act.style.opacity = s ? 1 : 0;
  };
  act.addEventListener('click', () => { if (line) G.act(); });   // 触屏上点这句话也行
})();
