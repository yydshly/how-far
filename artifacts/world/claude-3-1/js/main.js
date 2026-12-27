'use strict';
// 把地图、画面、走路和声音接起来
(function () {
  const G = window.G;
  const canvas = document.getElementById('view'), title = document.getElementById('title'), hint = document.getElementById('hint');
  let R = null;
  try {
    R = G.createRenderer(canvas);
    if (!R) hint.textContent = '这个浏览器画不了立体画面';
  } catch (e) {
    R = null; hint.textContent = '画面没能打开'; console.error(e);
  }
  // 显卡重置后重新准备画面；如果刚准备好不到一分钟就断，说明这块显卡吃不消，换少画一点的办法
  let born = performance.now(), plain = false;
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault(); R = null;
    if (performance.now() - born < 60000) plain = true;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    try { R = G.createRenderer(canvas, plain); born = performance.now(); } catch (e) { R = null; console.error(e); }
  });

  if (R) {
    G.onFirstInput.push(() => setTimeout(() => { title.classList.add('gone'); hint.classList.add('gone'); }, 3500));
    setTimeout(() => title.classList.add('gone'), 9000);
  }

  const start = performance.now();
  let last = start, leaf = 1;
  G.startClock();                                    // 准备好了才开始走，打开时正好 10 点
  function frame() {
    requestAnimationFrame(frame);
    G.advance();
    const now = performance.now(), ms = now - last; last = now;
    const t = (now - start) / 1000, indoor = !!G.houseAt(G.me.x, G.me.z);
    leaf += ((indoor ? 0 : 1) - leaf) * Math.min(1, ms / 250);
    if (R) { R.tune(ms); R.render(G.camera(), t, leaf); G.labels(); }
    G.sound(t, indoor);
  }
  requestAnimationFrame(frame);
  // 页面被挡住时画面会停，但世界继续走
  setInterval(() => { if (performance.now() - last > 200) G.advance(); }, 100);
})();
