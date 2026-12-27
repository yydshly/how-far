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
  // 显卡重置后重新准备画面
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); R = null; });
  canvas.addEventListener('webglcontextrestored', () => { try { R = G.createRenderer(canvas); } catch (e) { console.error(e); } });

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
    if (R) { R.tune(ms); R.render(G.camera(), t, leaf); }
    G.sound(t, indoor);
  }
  requestAnimationFrame(frame);
  // 页面被挡住时画面会停，但世界继续走
  setInterval(() => { if (performance.now() - last > 200) G.advance(); }, 100);
})();
