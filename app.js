// 所有页面共用。没有它，文字内容照样能读；有了它，针墙才会动。
import { Wall } from './wall.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)'), narrow = matchMedia('(max-width:820px)');
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), dark = () => root.dataset.theme === 'dark', ground = () => rgb(getComputedStyle(root).getPropertyValue('--bg').trim());
let night = dark() ? 1 : 0, dirty = true;

/* 首屏针墙 */
const cv = $('#wall'), stage = $('.hero'), home = !stage.classList.contains('sub'), posts = $$('.post', stage);
let hero, shape = cv.dataset.shape, marks = cv.dataset.marks;
const giveUp = why => { console.warn('针墙没能启动：' + why); hero = null; root.classList.add('flat'); };
try { hero = new Wall(cv, 144, 104, 54); } catch (e) { giveUp(e.message); }
cv.addEventListener('webglcontextlost', () => giveUp('显卡中断'));

let ptr = null, lean = [0, 0], aim = [0, 0], seen = true, last = 0, sharp = 1.6, slow = 0;
const view = () => {
  const asp = cv.width / cv.height, tall = narrow.matches || asp < 1.05;
  // 台阶要压低视角，才看得出一级比一级高
  if (shape === 'climb') return { fov: .52, asp, eye: [9 + lean[0] * 8, (tall ? -98 : -92) + lean[1] * 6, tall ? 88 : 84], at: [0, tall ? -2 : -3, 2], off: tall ? [0, 0] : [.36, home ? -.02 : -.04], fade: tall ? [-9, -9, 0, .14] : [.36, .5, .02, .16] };
  return { fov: .52, asp, eye: [12 + lean[0] * 8, -66 + lean[1] * 6, tall ? 116 - Math.max(0, asp - 1.1) * 10 : 106], at: [0, tall ? 0 : -1, 0], off: tall ? [0, 0] : [.4, home ? .04 : 0], fade: tall ? [-9, -9, 0, .16] : [.4, .58, .02, home ? .24 : .16] };
};
function size() { const r = cv.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, sharp); cv.width = Math.max(1, Math.round(r.width * k)); cv.height = Math.max(1, Math.round(r.height * k)); dirty = true; }
function frame(t) {
  if (!hero) return;
  requestAnimationFrame(frame); if (!seen || document.hidden) { last = t; return; }
  const gap = t - last, still = calm.matches; last = t;
  if (gap < 120) { slow = Math.max(0, slow + (gap > 26 ? 1 : -1)); if (slow > 45 && sharp > .75) { sharp *= .75; slow = 0; size(); } } // 画得慢就自动降低清晰度
  const dt = Math.min(.6, Math.max(.001, gap / 1000 || .016));
  night += ((dark() ? 1 : 0) - night) * (still ? 1 : Math.min(1, dt * 5));
  if (still) { if (!dirty) return; hero.show(shape, marks, { instant: true }); dirty = false; }
  else {
    for (const k of [0, 1]) lean[k] += (aim[k] - lean[k]) * Math.min(1, dt * 3);
    const v = view(), p = ptr && hero.M ? hero.pick(ptr[0], ptr[1], v.eye, v.at, v.fov, v.asp) : null, n = Math.ceil(dt / .02);
    for (let i = 0; i < n; i++) hero.step(dt / n, t / 1000, p, false);
  }
  hero.draw({ ...view(), night, bg: ground() });
  for (const p of posts) { const [x, y] = hero.spot(...p.dataset.at.split(',').map(Number)); p.style.transform = `translate(${cv.offsetLeft + x * cv.clientWidth}px,${cv.offsetTop + y * cv.clientHeight}px) translate(-50%,0)`; p.classList.add('ready'); }
}
function raise(id, m, from) { shape = id; marks = m; hero?.show(id, m, { from }); dirty = true; }
stage.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); aim = ptr = [(e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2]; });
stage.addEventListener('pointerleave', () => { ptr = null; aim = [0, 0]; });
new IntersectionObserver(([e]) => seen = e.isIntersecting).observe(cv);
new ResizeObserver(size).observe(cv);

/* 其余画面由同一套针墙拍成静态照片 */
const KINDS = { tiny: { grid: [50, 55, 23], px: [400, 400], near: .435, y: 0 }, small: { grid: [84, 92, 38], px: [560, 560], near: .72, y: 0 }, big: { grid: [176, 128, 54], px: [840, 840], near: 1, y: 0 }, wide: { grid: [176, 128, 54], px: [1680, 900], near: .86, y: -3.5 }, slice: { grid: [176, 128, 54], px: [1200, 1040], near: .9, y: -1.5 } };
const cams = {};
function shoot() {
  if (!hero) return;
  const todo = $$('canvas[data-shot]'), bg = ground(), run = shoot.run = (shoot.run || 0) + 1;
  (function next() {
    const c = todo.shift(); if (!c || run !== shoot.run) return;
    const { grid, px: [w, h], near, y } = KINDS[c.dataset.kind], part = c.dataset.part, m = c.dataset.marks, cam = cams[grid] ??= new Wall(document.createElement('canvas'), ...grid);
    if (cam.canvas.width !== w || cam.canvas.height !== h) { cam.canvas.width = w; cam.canvas.height = h; }
    cam.show(c.dataset.shot, part ? m[part].repeat(3) : m, { instant: true });
    cam.draw({ eye: [11 * near, -62 * near, 108 * near], at: [0, y, 2], fov: .5, night: dark() ? 1 : 0, bg });
    const cut = part ? w / 3 : w; c.width = cut; c.height = h; c.getContext('2d').drawImage(cam.canvas, part ? part * cut : 0, 0, cut, h, 0, 0, cut, h);
    c.classList.add('ready'); setTimeout(next, 0);
  })();
}

/* 效果页：按方面筛选 */
$$('#filter button').forEach(b => b.onclick = () => { $$('#filter button').forEach(x => x.setAttribute('aria-pressed', x === b)); $$('.piece').forEach(p => p.classList.toggle('dim', b.value !== 'all' && p.dataset.aspect !== b.value)); $('#ask').textContent = b.dataset.ask; });

/* 从别处点到某个想法，直接替他打开 */
const reveal = () => { const e = document.getElementById(location.hash.slice(1)); if (e?.tagName === 'DETAILS') { e.open = true; e.scrollIntoView({ block: 'center' }); } };
reveal(); addEventListener('hashchange', reveal);

/* 拖动对比：起点由页面给出，停在第一处有变化的地方 */
$$('.compare input').forEach(i => { i.oninput = () => i.parentElement.style.setProperty('--cut', i.value + '%'); i.oninput(); });

/* 白天与关灯 */
const lamp = $('#light'); lamp.setAttribute('aria-pressed', dark());
lamp.onclick = () => { root.dataset.theme = dark() ? 'light' : 'dark'; try { localStorage.setItem('light', root.dataset.theme); } catch {} lamp.setAttribute('aria-pressed', dark()); dirty = true; shoot(); };

if (hero) { hero.show(shape, marks, { from: [-20, 20] }); size(); requestAnimationFrame(frame); setTimeout(shoot, 300); }
