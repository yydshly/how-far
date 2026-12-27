'use strict';
// 基础数学：插值、随机、噪声、矩阵（列优先）
(function () {
  const MX = window.MX = {};
  MX.clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  MX.lerp = (a, b, t) => a + (b - a) * t;
  // a 可以大于 b：表示反向过渡
  MX.smooth = (a, b, x) => { const t = MX.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  MX.rng = function (seed) {
    let a = seed | 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  const hash = MX.hash = function (i, j, s) {
    let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1274126177)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };

  MX.vnoise = function (x, z, s) {
    const xi = Math.floor(x), zi = Math.floor(z);
    let u = x - xi, v = z - zi;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const a = hash(xi, zi, s), b = hash(xi + 1, zi, s), c = hash(xi, zi + 1, s), d = hash(xi + 1, zi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  MX.fbm = function (x, z, s) {
    return MX.vnoise(x, z, s) * 0.55 + MX.vnoise(x * 2.1, z * 2.1, s + 1) * 0.29 + MX.vnoise(x * 4.3, z * 4.3, s + 2) * 0.16;
  };

  MX.norm = function (v) {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  MX.cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  MX.dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  MX.mul = function (a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
    return o;
  };
  MX.perspective = function (fovy, asp, n, f) {
    const q = 1 / Math.tan(fovy / 2);
    return new Float32Array([q / asp, 0, 0, 0, 0, q, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
  };
  MX.ortho = function (l, r, b, t, n, f) {
    return new Float32Array([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0,
      -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]);
  };
  // 视图矩阵：右、上、前 三个方向加眼睛位置
  MX.view = function (R, U, F, e) {
    return new Float32Array([R[0], U[0], -F[0], 0, R[1], U[1], -F[1], 0, R[2], U[2], -F[2], 0,
      -MX.dot(R, e), -MX.dot(U, e), MX.dot(F, e), 1]);
  };
})();
