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

  // 底下的一句话，过一会儿自己淡掉
  let fade = 0;
  function say(text, ms) {
    hint.textContent = text; hint.classList.remove('gone');
    clearTimeout(fade); fade = setTimeout(() => hint.classList.add('gone'), ms);
  }
  function greet() {
    if (!R) return;
    const did = G.things.filter(t => t.at !== null), day = G.dayOf(G.day.T);
    if (G.cameBack) {
      const t = did.length && did.reduce((a, b) => b.at > a.at ? b : a);
      say('第 ' + day + ' 天，欢迎回来' + (t ? ' · 你' + t.was + '还在' : ''), 7000);
      setTimeout(() => title.classList.add('gone'), 5000);
      return;
    }
    fade = setTimeout(() => hint.classList.add('gone'), 25000);
    let first = true;
    G.onFirstInput.push(() => { if (first) { first = false; setTimeout(() => { title.classList.add('gone'); hint.classList.add('gone'); }, 3500); } });
    setTimeout(() => title.classList.add('gone'), 9000);
  }

  let last = performance.now(), start = last, leaf = 1, today = 0;
  // 清早说一声第几天；昨天做的事有了新样子，也说一声。快进过去的不说
  function morning(quiet) {
    const n = Math.floor((G.day.T - 5) / 24);
    if (n === today) return;
    const near = Math.abs(G.day.hour - 5) < 0.3 && n === today + 1;
    today = n;
    if (quiet || !near || !R) return;
    const t = G.things.filter(q => q.at !== null && q.stage > 0 && q.stage === Math.floor((G.day.T - 5) / 24) - Math.floor((q.at - 5) / 24)).sort((a, b) => a.at - b.at).pop();
    say('第 ' + G.dayOf(G.day.T) + ' 天' + (t ? ' · 去看看你' + t.was : ''), 7000);
  }
  function frame() {
    requestAnimationFrame(frame);
    G.advance();
    const now = performance.now(), ms = now - last; last = now;
    const t = (now - start) / 1000, indoor = !!G.houseAt(G.me.x, G.me.z);
    leaf += ((indoor ? 0 : 1) - leaf) * Math.min(1, ms / 250);
    if (R) { R.tune(ms); R.render(G.camera(), t, leaf); G.labels(); G.showPrompt(); }
    morning(false); G.dueWords();
    G.sound(t, indoor);
  }
  G.startClock();                                    // 准备好了才开始走，第一次打开时正好 10 点
  G.whenRemembered(() => {                           // 上次的事都想起来了再开始画
    G.startClock(); start = last = performance.now();
    morning(true); greet();
    requestAnimationFrame(frame);
    // 页面被挡住时画面会停，但世界继续走
    setInterval(() => { if (performance.now() - last > 200) G.advance(); }, 100);
  });
})();
