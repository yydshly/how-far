'use strict';
// 声音：海浪、风和脚步，全部现场合成。第一次按键或点击后才响。
(function () {
  const G = window.G;
  let ctx = null, sea, wind, rain, drum, bug, master, buf, steps = 0, chirp = 0;
  G.onFirstInput.push(function () {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      const n = ctx.sampleRate * 4; buf = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = buf.getChannelData(0), r = MX.rng(3);
      for (let i = 0; i < n; i++) d[i] = r() * 2 - 1;
      master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
      const layer = (type, freq, q) => {
        const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        s.buffer = buf; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0;
        s.connect(f); f.connect(g); g.connect(master); s.start();
        return g;
      };
      sea = layer('lowpass', 420, 0.3); wind = layer('bandpass', 900, 0.6);
      rain = layer('highpass', 2400, 0.4); drum = layer('bandpass', 520, 0.5);   // 雨丝声，和雨打瓦的闷声
      const o = ctx.createOscillator();                                          // 夜里的虫
      bug = ctx.createGain(); bug.gain.value = 0; o.frequency.value = 4300; o.connect(bug); bug.connect(master); o.start();
    } catch (e) { ctx = null; }
  });
  function step(indoor) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
    s.buffer = buf; f.type = 'bandpass'; f.frequency.value = (indoor ? 260 : 520) + (steps % 2) * 60; f.Q.value = 0.9;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.22, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.13);
    s.connect(f); f.connect(g); g.connect(master); s.start(t, (steps * 0.37) % 3, 0.16);
  }
  // 山顶的钟：几个频率叠在一起，慢慢散掉；离得越远越轻
  function strike(far, k) {
    const t = ctx.currentTime, v = 0.30 / (1 + far / 22) * k;
    for (const q of [[98, 1, 5], [196, 0.6, 4], [235, 0.35, 3], [294, 0.25, 2.2], [466, 0.12, 1.2]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = q[0]; o.connect(g); g.connect(master);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * q[1], t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + q[2]);
      o.start(t); o.stop(t + q[2] + 0.05);
    }
  }
  // 做完一件事：三个往上走的清音
  G.chime = function () {
    if (!ctx || ctx.state !== 'running') return;
    [523, 659, 880].forEach((q, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * 0.11;
      o.type = 'triangle'; o.frequency.value = q; o.connect(g); g.connect(master);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      o.start(t); o.stop(t + 0.95);
    });
  };
  let beat = 0;
  G.sound = function (t, indoor) {
    if (!ctx || ctx.state !== 'running') return;
    const me = G.me, up = MX.clamp((me.y - 2) / 16, 0, 1), k = indoor ? 0.35 : 1;
    const b = Math.floor(t / 5);                     // 和敲钟的动作同一个拍子（figure.js）
    if (b !== beat) {
      beat = b;
      const p = G.folk.find(q => q.act === 'bell' && !q.walking && !q.aside);
      if (p) strike(Math.hypot(p.x - me.x, p.z - me.z), k);
    }
    sea.gain.setTargetAtTime((0.30 - 0.2 * up) * (0.65 + 0.35 * Math.sin(t * 0.55)) * k, ctx.currentTime, 0.3);
    wind.gain.setTargetAtTime((0.02 + 0.07 * up) * (0.7 + 0.3 * Math.sin(t * 0.31 + 1)) * k, ctx.currentTime, 0.4);
    const wetness = G.day.rain;
    rain.gain.setTargetAtTime(wetness * (indoor ? 0.03 : 0.13), ctx.currentTime, 0.4);
    drum.gain.setTargetAtTime(wetness * (indoor ? 0.20 : 0.09), ctx.currentTime, 0.4);
    if (t > chirp) {
      chirp = t + 1.1 + Math.random() * 1.6;
      if (G.day.anyLamp && wetness === 0) for (let i = 0; i < 4; i++) {
        const a = ctx.currentTime + 0.05 + i * 0.07, v = indoor ? 0.003 : 0.008;
        bug.gain.setValueAtTime(0, a); bug.gain.linearRampToValueAtTime(v, a + 0.015); bug.gain.linearRampToValueAtTime(0, a + 0.05);
      }
    }
    const n = Math.floor(me.walked / 0.78);
    if (n > steps) { steps = n; step(indoor); }
  };
})();
