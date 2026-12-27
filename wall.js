// 针墙：一面立体针雕。形状来自任务，颜色只来自测试结果。
// 高度和颜色放进一张小贴图，显卡据此摆放每根针，并计算影子、遮挡和相邻颜色的反光。

export const SHAPES = {
  'one-sentence-app': d => { d.box(8, 16, 84, 54, 13, .62); d.poly([[26, 66], [26, 92], [52, 66]], .62); for (const x of [30, 50, 70]) d.dot(x, 43, 7, 1); },
  'clean-list': d => { d.box(16, 5, 68, 90, 7, .45); for (let i = 0; i < 4; i++) { d.box(25, 15 + i * 19.5, 12, 12, 2, 1); d.box(43, 17 + i * 19.5, i % 2 ? 24 : 33, 8, 2, .85); } },
  'fix-bug': d => { for (const s of [-1, 1]) { d.line([[50, 40], [50 + s * 34, 25], [50 + s * 40, 12]], 6, .5); d.line([[50, 58], [50 + s * 44, 58]], 6, .5); d.line([[50, 74], [50 + s * 34, 82], [50 + s * 40, 95]], 6, .5); } d.oval(50, 61, 25, 33, .82); d.oval(50, 24, 15, 13, 1); d.line([[50, 38], [50, 94]], 4, .4); },
  'write-docs': d => { d.poly([[4, 22], [47, 32], [47, 88], [4, 78]], .62); d.poly([[96, 22], [53, 32], [53, 88], [96, 78]], .62); d.line([[50, 32], [50, 90]], 5, .2); for (let i = 0; i < 2; i++) { d.line([[14, 41 + i * 19], [37, 46 + i * 19]], 8, 1); d.line([[86, 41 + i * 19], [63, 46 + i * 19]], 8, 1); } },
  'mobile-site': d => { d.box(25, 2, 50, 96, 9, .95); d.box(31, 13, 38, 70, 3, .42); d.box(36, 19, 28, 20, 2, .85); d.box(36, 46, 28, 6, 2, .85); d.box(36, 58, 18, 6, 2, .85); d.dot(50, 90.5, 3.6, .4); },
  upgrade: d => { [[4, 70, .35], [27, 50, .56], [50, 29, .78], [73, 7, 1]].forEach(([x, y, h]) => d.box(x, y, 21, 95 - y, 2, h)); },
  'find-holes': d => { d.line([[63, 63], [92, 92]], 15, .8); d.dot(41, 41, 37, 1); d.dot(41, 41, 26, .3); d.dot(41, 41, 9, 1); },
  'do-not-touch': d => { d.arc(50, 41, 23, Math.PI, 2 * Math.PI, 12, .62); d.box(21, 38, 12, 14, 0, .62); d.box(67, 38, 12, 14, 0, .62); d.box(12, 46, 76, 51, 8, .95); d.dot(50, 66, 8.5, .22); d.box(46, 68, 8, 18, 2, .22); },
  'ten-changes': d => { d.poly([[10, 31], [25, 15], [38, 15], [38, 88], [24, 88], [24, 36], [10, 46]], .95); d.oval(68, 51.5, 24, 37, .95); d.oval(68, 51.5, 10, 22, 0); },
  'admit-failure': d => { d.box(26, 44, 48, 52, 14, .8); [[27, 15, .8], [39.5, 5, .9], [52, 7, .9], [64.5, 18, .8]].forEach(([x, y, h]) => d.box(x, y, 9.5, 50, 4.7, h)); d.line([[31, 80], [10, 55]], 10.5, .72); },
  'ai-chatgpt': d => { d.line([[14, 90], [44, 90]], 5, .45); d.poly([[70, 6], [92, 28], [38, 82], [16, 60]], .85); d.poly([[16, 60], [38, 82], [6, 92]], .5); d.line([[62, 16], [82, 36]], 4, .3); },
  'ai-claude': d => { d.box(12, 68, 76, 20, 4, .6); d.box(20, 45, 66, 20, 4, .78); d.box(14, 22, 62, 20, 4, .95); for (const [x, y] of [[22, 75], [30, 52], [24, 29]]) d.box(x, y, 34, 6, 1, .3); },
  'ai-deepseek': d => { d.box(42, 6, 16, 40, 2, .95); d.poly([[22, 40], [78, 40], [50, 70]], .95); d.line([[10, 62], [10, 90], [90, 90], [90, 62]], 11, .6); },
  'ai-gemini': d => { [[6, 34], [22, 66], [38, 92], [54, 52], [70, 76], [86, 28]].forEach(([x, h]) => d.box(x, 50 - h / 2, 10, h, 5, .4 + h / 170)); },
  'ai-grok': d => { d.dot(18, 82, 11, 1); d.arc(18, 82, 34, -.5 * Math.PI, 0, 12, .82); d.arc(18, 82, 60, -.5 * Math.PI, 0, 12, .64); },
  'ai-kimi': d => { d.box(8, 16, 38, 26, 6, .5); d.box(8, 26, 84, 60, 7, .5); d.box(24, 12, 52, 50, 3, .3); d.box(8, 42, 84, 46, 7, .92); d.box(20, 54, 28, 7, 2, .5); },
  'ai-doubao': d => { d.box(6, 18, 88, 64, 14, .6); d.box(14, 26, 72, 48, 8, .3); d.poly([[40, 34], [40, 66], [68, 50]], 1); },
  'ai-qwen': d => { d.box(6, 14, 88, 72, 8, .7); d.box(14, 22, 72, 56, 3, .2); d.dot(68, 38, 8, .9); d.poly([[16, 76], [38, 42], [60, 76]], .85); d.poly([[48, 76], [64, 54], [84, 76]], .6); },
  'ability-see': d => { d.box(30, 14, 40, 22, 6, .6); d.box(6, 26, 88, 58, 11, .72); d.dot(50, 56, 23, .95); d.dot(50, 56, 14, .25); d.dot(50, 56, 6, .7); d.dot(82, 37, 4, 1); },
  'ability-build': d => { d.line([[30, 24], [8, 50], [30, 76]], 11, .9); d.line([[70, 24], [92, 50], [70, 76]], 11, .9); d.line([[58, 14], [42, 86]], 10, .65); },
  'ability-read': d => { d.dot(26, 54, 22, .85); d.dot(74, 54, 22, .85); d.dot(26, 54, 14, .2); d.dot(74, 54, 14, .2); d.arc(50, 54, 8, Math.PI, 2 * Math.PI, 7, .85); d.line([[6, 46], [2, 30]], 7, .6); d.line([[94, 46], [98, 30]], 7, .6); },
  'ability-operate': d => { d.poly([[22, 4], [22, 78], [40, 62], [53, 94], [67, 88], [54, 57], [78, 55]], .92); },
  'ability-search': d => { d.dot(50, 50, 44, .85); d.dot(50, 50, 36, .4); d.oval(50, 50, 21, 40, .85); d.oval(50, 50, 13, 36, .4); d.line([[50, 10], [50, 90]], 7, .85); d.line([[10, 50], [90, 50]], 7, .85); },
  'ability-long': d => { d.box(16, 4, 68, 11, 4, .95); d.box(16, 85, 68, 11, 4, .95); d.poly([[24, 15], [76, 15], [54, 50], [76, 85], [24, 85], [46, 50]], .6); d.poly([[34, 28], [66, 28], [50, 48]], .25); d.poly([[50, 62], [70, 85], [30, 85]], 1); },
  'ability-team': d => { for (const x of [13, 87]) { d.dot(x, 38, 10, .62); d.box(x - 13, 53, 26, 38, 11, .62); } d.dot(50, 21, 14, 1); d.box(31, 41, 38, 52, 16, 1); },
  'ability-office': d => { d.box(34, 10, 32, 24, 7, .6); d.box(42, 18, 16, 14, 2, .05); d.box(6, 27, 88, 60, 9, .85); d.box(6, 54, 88, 5, 0, .4); d.box(42, 49, 16, 16, 3, 1); },
  'ability-media': d => { d.oval(50, 50, 46, 39, .8); d.dot(66, 70, 10, 0); [[26, 44], [44, 27], [66, 30], [30, 66]].forEach(([x, y], i) => d.dot(x, y, 8, i % 2 ? 1 : .3)); },
  'page-updates': d => { d.box(8, 16, 84, 76, 9, .6); d.box(16, 38, 68, 46, 3, .2); for (const x of [28, 64]) d.box(x, 6, 8, 20, 4, 1); [[22, 44], [43, 44], [64, 44], [22, 64], [43, 64]].forEach(([x, y], i) => d.box(x, y, 14, 14, 2, i === 4 ? 1 : .55)); },
  'sketch-to-page': d => { d.box(6, 18, 88, 70, 7, .6); d.box(12, 34, 76, 48, 2, .25); for (const x of [15, 24, 33]) d.dot(x, 26, 2.6, 1); d.box(19, 42, 26, 32, 2, .55); d.line([[52, 70], [82, 12]], 11, 1); d.poly([[47, 66], [57, 71], [46, 82]], .8); },
  'messy-sketch': d => { d.poly([[8, 10], [70, 4], [78, 84], [16, 94]], .45); d.line([[20, 24], [58, 18], [23, 34], [60, 28], [28, 43]], 6, 1); d.line([[25, 60], [44, 58]], 6, .85); d.line([[27, 74], [44, 72]], 6, .85); d.poly([[52, 46], [94, 42], [97, 82], [55, 86]], .8); d.line([[74, 52], [75, 66]], 7.5, .15); d.dot(76, 76.5, 4, .15); },
  climb: d => { for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const y = 92 - i * 10.4, a = 50 + s * 7, b = 50 + s * (49 - i * 2.6); d.poly([[a, y - 10.4], [b, y - 10.4], [b, y], [a, y]], .2 + i * .114); } },
  'world-1': d => { d.box(20, 8, 60, 84, 30, 1); d.box(36, 32, 28, 60, 14, 0); d.poly([[40, 62], [60, 62], [66, 92], [34, 92]], .3); },
  'world-2': d => { d.dot(30, 30, 20, 1); d.dot(64, 64, 27, .85); d.dot(77, 53, 23, 0); d.dot(76, 22, 6, .6); d.dot(22, 74, 6, .6); },
  'world-3': d => { for (const [x, h] of [[27, 1], [73, .75]]) { d.dot(x, 28, 15, h); d.box(x - 18, 49, 36, 43, 17, h * .85); } },
  'world-4': d => { d.dot(50, 50, 42, .55); d.dot(50, 50, 33, .18); d.line([[50, 27], [50, 51], [67, 61]], 8, 1); for (const [x, y] of [[50, 13], [87, 50], [50, 87], [13, 50]]) d.dot(x, y, 4, 1); },
  'world-5': d => { d.box(6, 10, 88, 60, 14, .55); d.poly([[24, 66], [24, 94], [50, 66]], .55); d.poly([[30, 42], [50, 24], [70, 42]], 1); d.box(35, 42, 30, 20, 1, .85); },
  'world-6': d => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) d.dot(14 + x * 24, 14 + y * 24, 8.5, [1, .6, .8, .5][(x + y * 3) % 4]); },
  'world-7': d => { d.poly([[22, 40], [50, 12], [78, 40]], 1); d.box(30, 40, 40, 24, 1, .7); for (let i = 0; i < 2; i++) d.line([[4, 70 + i * 18], [20, 60 + i * 18], [36, 70 + i * 18], [52, 60 + i * 18], [68, 70 + i * 18], [84, 60 + i * 18], [97, 68 + i * 18]], 9, .9 - i * .3); },
  'world-8': d => { [[6, 34, .5], [25, 54, .65], [44, 72, .8], [63, 88, 1]].forEach(([x, h, z]) => d.box(x, 94 - h, 15, h, 1, z)); d.dot(88, 88, 6, .5); },
  'page-empty': () => {},
  'page-ais': d => { d.line([[50, 22], [50, 10]], 6, .6); d.dot(50, 8, 7, .9); d.box(4, 44, 12, 24, 5, .55); d.box(84, 44, 12, 24, 5, .55); d.box(14, 22, 72, 70, 16, .82); d.dot(35, 50, 10, .15); d.dot(65, 50, 10, .15); d.box(33, 72, 34, 7, 3, .2); },
  'page-abilities': d => { d.poly([[60, 2], [16, 56], [46, 56], [36, 98], [84, 38], [53, 38]], .92); },
  'page-ideas': d => { d.dot(50, 38, 35, .85); d.poly([[30, 62], [70, 62], [65, 78], [35, 78]], .85); d.box(34, 77, 32, 8, 3, .5); d.box(38, 88, 24, 7, 3, .5); d.line([[38, 44], [45, 52], [50, 40], [55, 52], [62, 44]], 5, .3); },
  'page-results': d => { d.poly([[2, 50], [18, 32], [36, 22], [50, 20], [64, 22], [82, 32], [98, 50], [82, 68], [64, 78], [50, 80], [36, 78], [18, 68]], .7); d.dot(50, 50, 23, .2); d.dot(50, 50, 14, 1); },
  'page-changes': d => { d.arc(50, 52, 33, -.12 * Math.PI, 1.46 * Math.PI, 15, .8); d.poly([[46, -2], [46, 40], [75, 19]], .8); },
  'page-method': d => { d.box(9, 9, 82, 82, 12, .55); d.box(20, 20, 60, 60, 5, .12); d.line([[32, 50], [47, 66], [82, 22]], 14, 1); }
};

// 有些形状不按三次尝试上色，而是按级：给出这个位置对应 marks 里的第几个
const BANDS = { climb: (x, y) => (x > 50 ? 8 : 0) + Math.max(0, Math.min(7, Math.floor((92 - y) / 10.4))) };

function pen(g, x0, y0, s) {
  const X = x => x0 + x * s, Y = y => y0 + y * s, ink = h => { const v = Math.round(h * 255); g.fillStyle = g.strokeStyle = `rgb(${v},${v},${v})`; };
  return {
    box(x, y, w, h, r, z) { ink(z); g.beginPath(); g.roundRect(X(x), Y(y), w * s, h * s, r * s); g.fill(); },
    oval(x, y, a, b, z) { ink(z); g.beginPath(); g.ellipse(X(x), Y(y), a * s, b * s, 0, 0, 7); g.fill(); },
    dot(x, y, r, z) { this.oval(x, y, r, r, z); },
    poly(p, z) { ink(z); g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); g.fill(); },
    line(p, w, z) { ink(z); g.lineWidth = w * s; g.lineCap = g.lineJoin = 'round'; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); g.stroke(); },
    arc(x, y, r, a, b, w, z) { ink(z); g.lineWidth = w * s; g.lineCap = 'butt'; g.beginPath(); g.arc(X(x), Y(y), r * s, a, b); g.stroke(); }
  };
}

const VS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
layout(location=0) in vec4 a; layout(location=1) in vec3 n;
uniform sampler2D T; uniform ivec2 G; uniform mat4 M; uniform vec2 off; uniform float H;
out vec3 P, N; out vec3 C; out float top;
void main(){
  ivec2 c = ivec2(gl_InstanceID % G.x, gl_InstanceID / G.x);
  vec4 t = texelFetch(T, c, 0);
  float h = t.a * H;
  vec2 q = vec2(float(c.x) + .5*float(c.y&1) - float(G.x)*.5, (float(c.y) - float(G.y)*.5)*.866);
  P = vec3(q + a.xy, a.z < .5 ? min(h - 3.2, -.6) : h + a.w);
  N = n; C = t.rgb; top = h;
  gl_Position = M * vec4(P, 1.);
  gl_Position.xy += off * gl_Position.w;
}`;

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D T; uniform ivec2 G; uniform float H;
vec2 uvOf(vec2 p){ return vec2((p.x + float(G.x)*.5 + .25)/float(G.x), (p.y/.866 + float(G.y)*.5 + .5)/float(G.y)); }
vec4 at(vec2 p){ return texture(T, uvOf(p)); }
const vec3 L = vec3(-.6058,.5374,.5862);`;

// 先为每根针算一次：影子、近处和远处的平均高度、相邻颜色的反光
const PRE = HEAD + `
layout(location=0) out vec4 a; layout(location=1) out vec4 b;
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy); float h = texelFetch(T, c, 0).a*H;
  vec2 q = vec2(float(c.x) + .5*float(c.y&1) - float(G.x)*.5, (float(c.y) - float(G.y)*.5)*.866);
  float sh = 0.; for(int i=1;i<=22;i++){ float t = .5 + float(i)*.52; sh = max(sh, smoothstep(0., .35 + t*.16, at(q + L.xy*t).a*H - h - .2 - L.z*t)); }
  float n = 0., w = 0.; vec3 s = vec3(0.); float m = 0.;
  for(int i=0;i<8;i++){ float k = float(i)*.7854 + .3; vec2 d = vec2(cos(k), sin(k)); vec4 x = at(q + d*1.1), y = at(q + d*3.2); n += x.a; w += y.a; float g = clamp((x.a*H - h)*.35 + .15, 0., 1.); s += x.rgb*g; m += g; }
  a = vec4(sh, n/8., w/8., 1.); b = vec4(s/max(m,.001), 1.);
}`;

const FS = HEAD + `
in vec3 P, N; in vec3 C; in float top; out vec4 o;
uniform sampler2D A, B; uniform float night; uniform vec3 eye, bg; uniform vec4 fade; uniform vec2 res;
vec3 roll(vec3 c){ float m = max(c.r, max(c.g, c.b)), k = m < .72 ? m : .72 + .28*(1. - exp(-(m - .72)/.42)); return c*(k/max(m, .0001)); }
void main(){
  vec3 V = normalize(eye - P), Nn = normalize(N); vec2 uv = uvOf(P.xy); vec4 s = texture(A, uv); vec3 spill = texture(B, uv).rgb;
  float sh = s.r;
  if(P.z < top - .02) for(int i=1;i<=5;i++){ float t = .5 + float(i)*float(i)*.42; vec3 q = P + L*t; sh = max(sh, smoothstep(0., .4 + t*.16, at(q.xy).a*H - q.z)); }
  float near = clamp((s.g*H - P.z)*.55, 0., 1.), wide = clamp((s.b*H - P.z)*.24, 0., 1.);
  float ao = (1. - near*.74)*(1. - wide*.5);
  float dif = max(dot(Nn, L), 0.)*(1. - sh), sky = .5 + .175*Nn.y + .32*Nn.z;
  vec3 R = reflect(-V, Nn);
  float box = smoothstep(.55, .92, R.z)*smoothstep(-.25, .35, R.y)*smoothstep(.55, -.1, R.x);
  float spec = pow(max(dot(R, L), 0.), 42.)*(1. - sh);
  vec3 alb = C*C, day = alb*(dif*vec3(1.16,1.11,1.03) + sky*ao*vec3(.46,.49,.54)) + alb*spill*spill*(1.-ao)*.34;
  float lit = smoothstep(.12, .5, C.r - C.b);
  day *= mix(1., 1.42, lit);
  vec3 dark = alb*(dif*vec3(.26,.30,.40) + sky*ao*vec3(.045,.052,.075));
  dark += alb*lit*(.52 + .4*dif)*mix(.35, 1., ao) + spill*spill*smoothstep(.12,.5,spill.r-spill.b)*.45*(1.-lit)*(1.-ao*.75);
  vec3 c = roll(mix(day, dark, night)) + mix(vec3(spec*.30 + box*.05*ao), spec*vec3(.18,.22,.30) + box*.015, night);
  c = pow(clamp(c, 0., 1.), vec3(1./2.2));
  vec2 u = gl_FragCoord.xy/res;
  float f = (fade.x < -8. ? 1. : smoothstep(fade.x, fade.y, u.x))*smoothstep(fade.z, fade.w, u.y);
  o = vec4(mix(bg, c, f), 1.);
}`;

const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const INK = { white: hex('#f1f0ee'), pass: hex('#ffb000'), fail: hex('#2a2b2e') };

function camera(eye, at, fov, asp) {
  const sub = (a, b) => a.map((v, i) => v - b[i]), nrm = a => { const l = Math.hypot(...a); return a.map(v => v / l); }, crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const z = nrm(sub(eye, at)), x = nrm(crs([0, 1, 0], z)), y = crs(z, x), f = 1 / Math.tan(fov / 2), n = 10, r = 400;
  const p = [f / asp, f, (r + n) / (n - r), 2 * r * n / (n - r)], t = [-dot(x, eye), -dot(y, eye), -dot(z, eye)], m = [];
  for (let i = 0; i < 3; i++) m.push(p[0] * x[i], p[1] * y[i], p[2] * z[i], -z[i]);
  m.push(p[0] * t[0], p[1] * t[1], p[2] * t[2] + p[3], -t[2]);
  return new Float32Array(m);
}

export class Wall {
  constructor(canvas, cols, rows, size) {
    this.canvas = canvas; this.W = cols; this.Hn = rows; this.size = size; this.H = 10;
    const gl = this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const make = (vs, fs, names) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (const k of names) u[k] = gl.getUniformLocation(p, k); return [p, u]; };
    [this.pre, this.pu] = make('#version 300 es\nvoid main(){ vec2 p = vec2(float((gl_VertexID<<1)&2), float(gl_VertexID&2)); gl_Position = vec4(p*2.-1., 0., 1.); }', PRE, ['T', 'G', 'H']);
    [this.p, this.u] = make(VS, FS, ['T', 'A', 'B', 'G', 'M', 'off', 'H', 'night', 'eye', 'bg', 'fade', 'res']);
    // 一根针：圆柱加圆润的头
    const S = 12, r = .49, v = [], ix = [];
    const ring = (rad, z, dome, nr, nz) => { const b = v.length / 7; for (let i = 0; i < S; i++) { const k = i / S * Math.PI * 2, c = Math.cos(k), s = Math.sin(k); v.push(c * rad, s * rad, z, dome, c * nr, s * nr, nz); } return b; };
    const join = (a, b) => { for (let i = 0; i < S; i++) { const j = (i + 1) % S; ix.push(a + i, a + j, b + i, b + i, a + j, b + j); } };
    join(ring(r, 0, 0, 1, 0), ring(r, 1, 0, 1, 0));
    const r1 = ring(r, 1, 0, .92, .4), r2 = ring(r * .86, 1, .14, .62, .78), r3 = ring(r * .5, 1, .25, .26, .97); join(r1, r2); join(r2, r3);
    const c = v.length / 7; v.push(0, 0, 1, .28, 0, 0, 1); for (let i = 0; i < S; i++) ix.push(r3 + i, r3 + (i + 1) % S, c);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); this.count = ix.length;
    const texture = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x); return t; };
    this.tex = texture(); this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    this.out = [0, 1].map(i => { const t = texture(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); return t; });
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
    const N = cols * rows; this.data = new Uint8Array(N * 4); this.h = new Float32Array(N); this.vel = new Float32Array(N); this.goal = new Float32Array(N); this.wait = new Float32Array(N); this.push = new Float32Array(N);
    this.col = new Float32Array(N * 3); this.hue = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) this.col[i] = this.hue[i] = INK.white[i % 3];
    this.cache = {};
  }
  relief(id) {
    if (this.cache[id]) return this.cache[id];
    const { W, Hn, size } = this, k = 5, c = document.createElement('canvas'); c.width = W * k; c.height = Hn * k; const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.scale(k, k * 1); const sq = 1 / .866;
    g.translate(W / 2, Hn / 2); g.scale(1, sq); SHAPES[id](pen(g, -size / 2, -size / 2, size / 100));
    const px = g.getImageData(0, 0, c.width, c.height).data, out = new Float32Array(W * Hn);
    for (let y = 0; y < Hn; y++) for (let x = 0; x < W; x++) { let s = 0; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const X = Math.min(c.width - 1, x * k + i + ((y & 1) ? k >> 1 : 0)); s += px[((Hn - 1 - y) * k + j) * c.width * 4 + X * 4]; } out[y * W + x] = s / (k * k * 255); }
    return this.cache[id] = out;
  }
  // marks：例如 "yyn"。三次尝试各占形状的三分之一；没测过就保持白色。
  show(id, marks, { instant = false, from = [0, 0] } = {}) {
    const { W, Hn, size } = this, r = this.relief(id), band = BANDS[id];
    for (let y = 0; y < Hn; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, v = r[i]; this.goal[i] = v * .86;
      const b = band ? band((x + (y & 1) * .5 - W / 2) / size * 100 + 50, 50 - (y - Hn / 2) * .866 / size * 100) : Math.max(0, Math.min(2, Math.floor((x + (y & 1) * .5 - W / 2 + size / 2) / size * 3))), m = v > .08 ? marks[b] : 'o', ink = m === 'y' ? INK.pass : m === 'n' ? INK.fail : INK.white;
      for (let k = 0; k < 3; k++) this.hue[i * 3 + k] = ink[k];
      this.wait[i] = instant ? 0 : Math.hypot(x - W / 2 - from[0], y - Hn / 2 - from[1]) * .011;
      if (instant) { this.h[i] = this.goal[i]; this.vel[i] = 0; for (let k = 0; k < 3; k++) this.col[i * 3 + k] = ink[k]; }
    }
  }
  step(dt, time, ptr, calm) {
    const { W, Hn, h, vel, goal, wait, col, hue, push } = this;
    for (let y = 0; y < Hn; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      let p = 0; if (ptr) { const dx = x + (y & 1) * .5 - W / 2 - ptr[0], dy = (y - Hn / 2) * .866 - ptr[1], q = dx * dx + dy * dy; if (q < 120) p = Math.exp(-q / 22) * .36; }
      push[i] += (p - push[i]) * Math.min(1, dt * (p > push[i] ? 14 : 2.6));
      if (wait[i] > 0) { wait[i] -= dt; if (!calm) continue; }
      const idle = calm || goal[i] > .05 ? 0 : .022 * (1 + Math.sin(x * .16 + time * .9) * Math.sin(y * .19 - time * .7));
      const a = (Math.min(1, goal[i] + idle + push[i] * (1 - goal[i] * .6)) - h[i]) * 92 - vel[i] * 13.5;
      vel[i] += a * dt; h[i] += vel[i] * dt; if (h[i] < 0) h[i] = 0; else if (h[i] > 1) h[i] = 1;
      const e = Math.min(1, dt * 7); for (let k = i * 3; k < i * 3 + 3; k++) col[k] += (hue[k] - col[k]) * e;
    }
  }
  draw({ eye, at = [0, 0, 1], fov = .5, off = [0, 0], fade = [-9, -9, -2, -1], night = 0, bg }) {
    const { gl, u, W, Hn, data, h, col } = this, w = this.canvas.width, H = this.canvas.height;
    for (let i = 0; i < W * Hn; i++) { data[i * 4] = col[i * 3] * 255; data[i * 4 + 1] = col[i * 3 + 1] * 255; data[i * 4 + 2] = col[i * 3 + 2] * 255; data[i * 4 + 3] = h[i] * 255; }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, Hn, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    this.out.forEach((_, i) => { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, null); });
    gl.useProgram(this.pre); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, W, Hn); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.uniform1i(this.pu.T, 0); gl.uniform2i(this.pu.G, W, Hn); gl.uniform1f(this.pu.H, this.H); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.useProgram(this.p); gl.uniform1i(u.T, 0);
    this.out.forEach((t, i) => { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(i ? u.B : u.A, 1 + i); });
    this.M = camera(eye, at, fov, w / H); this.off = off;
    gl.viewport(0, 0, w, H); gl.clearColor(...bg, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2i(u.G, W, Hn); gl.uniformMatrix4fv(u.M, false, this.M); gl.uniform2f(u.off, ...off); gl.uniform1f(u.H, this.H); gl.uniform1f(u.night, night); gl.uniform3f(u.eye, ...eye); gl.uniform3f(u.bg, ...bg); gl.uniform4f(u.fade, ...fade); gl.uniform2f(u.res, w, H);
    gl.drawElementsInstanced(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0, W * Hn);
  }
  // 形状里的位置（0..100）换成屏幕位置（0..1），用来放名字
  spot(x, y) {
    const X = (x - 50) / 100 * this.size, Y = (50 - y) / 100 * this.size, m = this.M, w = m[3] * X + m[7] * Y + m[15];
    return [((m[0] * X + m[4] * Y + m[12]) / w + this.off[0] + 1) / 2, (1 - (m[1] * X + m[5] * Y + m[13]) / w - this.off[1]) / 2];
  }
  // 屏幕位置（-1..1）换成针墙上的位置
  pick(sx, sy, eye, at, fov, asp) {
    const n = a => { const l = Math.hypot(...a); return a.map(v => v / l); }, z = n(eye.map((v, i) => v - at[i])), x = n([z[2], 0, -z[0]]), y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], t = Math.tan(fov / 2);
    const X = (sx - this.off[0]) * t * asp, Y = (sy - this.off[1]) * t, d = [0, 1, 2].map(i => x[i] * X + y[i] * Y - z[i]), k = (2.5 - eye[2]) / d[2];
    return [eye[0] + d[0] * k, eye[1] + d[1] * k];
  }
}
