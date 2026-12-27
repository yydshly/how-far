'use strict';
// 走近了才看得见的名字牌，和跟着谁时底下的一行字。字都直接取自 G.folk。
(function () {
  const G = window.G, who = document.getElementById('who');
  const tags = G.folk.map(p => {
    const el = document.createElement('div'), name = document.createElement('b'), doing = document.createElement('span'), says = document.createElement('i');
    el.className = 'tag'; name.textContent = p.name; el.append(says, name, doing);
    document.body.appendChild(el);
    return { p, el, doing, says, seen: false, on: false, text: '', said: '' };
  });
  G.focus = null;                                    // 正看着的人，按 F 就跟着这一个
  let turn = 0, line = '', used = false;

  // 从眼睛到这个人之间有没有墙
  function sight(e, p) {
    const x = p.x, y = p.y + 1.3 * p.tall, z = p.z, d = Math.hypot(x - e[0], y - e[1], z - e[2]);
    for (let s = 0.3; s < d - 0.6; s += 0.25) {
      const t = s / d, a = e[0] + (x - e[0]) * t, b = e[1] + (y - e[1]) * t, c = e[2] + (z - e[2]) * t;
      for (const q of G.near(a, c)) if (a > q.x1 && a < q.x2 && b > q.y1 && b < q.y2 && c > q.z1 && c < q.z2) return false;
    }
    return true;
  }
  const clock = h => Math.floor(h) + ':' + String(Math.round(h % 1 * 60)).padStart(2, '0');

  G.labels = function () {
    const v = G.view, F = G.follow;
    turn++;
    let best = null, score = 0.72;
    tags.forEach((t, i) => {
      const p = t.p;
      let on = false;
      if (v && G.folkShown) {
        const d = Math.hypot(p.x - v.eye[0], p.z - v.eye[2]);
        if (d < 17) {
          const lying = p.act === 'sleep' && !p.walking && !p.aside, m = v.vp, X = p.x, Z = p.z, Y = p.y + (lying ? 1.2 : 1.66 * p.tall + 0.24);
          const w = m[3] * X + m[7] * Y + m[11] * Z + m[15];
          if (w > 0.3) {
            const sx = (m[0] * X + m[4] * Y + m[8] * Z + m[12]) / w, sy = (m[1] * X + m[5] * Y + m[9] * Z + m[13]) / w;
            if (Math.abs(sx) < 1 && Math.abs(sy) < 1.1) {
              if ((turn + i) % 6 === 0 || !t.on) t.seen = sight(v.eye, p);
              on = t.seen;
              if (on) {
                t.el.style.transform = 'translate(' + ((sx * 0.5 + 0.5) * v.w).toFixed(1) + 'px,' + Math.max(48, (0.5 - sy * 0.5) * v.h).toFixed(1) + 'px) translate(-50%,-100%)';
                const c = Math.abs(sx) + d * 0.012;
                if (c < score) { score = c; best = p; }
                // 你帮过他，走到跟前他会说一句；睡着了不说
                const say = d < 7 && !lying && p.thanks || '';
                if (say !== t.said) t.says.textContent = t.said = say;
              }
            }
          }
        }
      }
      if (on !== t.on) { t.on = on; t.el.style.opacity = on ? 1 : 0; }
      if (on && t.text !== p.doing) t.doing.textContent = t.text = p.doing;
    });
    G.focus = best;

    let s = '';
    if (F.who) used = true;
    if (G.folkShown && F.who && F.who.now) {
      const p = F.who, i = p.plan.indexOf(p.now);
      let n = p.plan[(i + 1) % p.plan.length];
      if (n.doing === p.doing) n = p.plan[(i + 2) % p.plan.length];
      s = i < 0 ? p.name + '　' + p.doing : p.name + '　' + (p.walking ? '去' : '') + p.doing + '　·　' + clock(n.from) + ' ' + n.doing;
    } else if (best && !used) s = '按 F 跟着' + best.name;
    if (s !== line) { line = s; if (s) who.textContent = s; who.style.opacity = s ? 1 : 0; }
  };
})();
