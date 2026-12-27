'use strict';
// 听话：回车打一句话 → 拆成几小句 → 每小句找一种意思 → 真的去改世界 → 回一句很短的话。
// 每个“意思”是一个函数：不是这个意思就返回 null，是就做完返回 { ok, reply }。改的都是世界自己的数据（天气、灯、人、东西），这里不另存一份。
(function () {
  const G = window.G, W = G.words, R = G.route, { P, ALL, OTH, NOBODY, NUM, MW, re, num, count } = W, PI = Math.PI;
  const yes = reply => ({ ok: true, reply }), no = reply => ({ ok: false, reply });
  const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), has = (s, r) => re(r).test(s);
  const T0 = P + '|' + ALL + '|' + OTH, LIST = '(?:' + P + '(?:和|跟|与|及|同|、|还有|以及)?)+';

  G.heard = [];
  // 上一句说到了什么：act 上一件事是哪种；add、go、lamp 最近一次添东西、叫人、动灯；who 说到的人；batch 刚添的东西；undo 能退回去的几步；later 说好以后再做的
  let ctx;
  const blank = () => ({ act: '', add: null, go: null, lamp: null, who: [], batch: [], undo: [], later: [], said: '' });
  ctx = blank();
  G.talkSaved = () => ctx;
  G.talkBack = c => { ctx = Object.assign(blank(), c && typeof c === 'object' && Array.isArray(c.undo) && Array.isArray(c.who) && Array.isArray(c.batch) && Array.isArray(c.later) ? c : null); };
  const did = (act, back) => { ctx.act = act; if (back) { ctx.undo.push(back); if (ctx.undo.length > 12) ctx.undo.shift(); } };
  let serial = Date.now();                           // 每条关灯开灯的规矩一个号，重开后也不会重
  let queued = [];                                   // 这句话里前面已经派了事、后面还要接着做的人
  const queueUp =(p, o) => { let q = p.order; while (q.then) q = q.then; q.stay = 1.1; q.then = o; };

  const nameAll = l => l.length === G.folk.length ? '大家' : l.length > 3 ? l.length + ' 个人' : l.map(p => p.name).join('、');
  const isDark = () => G.day.hour > 18.4 || G.day.hour < 5.6;
  const wrap = a => a - PI * 2 * Math.round(a / (PI * 2));

  // ================= 天气 =================
  function rain(c, but, env) {
    if (/雪(?!人)|打雷|闪电|雷|(?<!台)风(?!筝|景|车|铃|扇|光)|彩虹|雾|冰雹|台风|地震/.test(c) && !/雨/.test(c) && !has(c, P)) return no('这个我还不会，只会下雨和停雨');
    const w = /雨/.test(c), wet = G.day.rain > 0.03, told = G.day.sky && G.day.sky.p > 0 && G.day.sky.e > G.day.T, on = wet || told;
    const clear = /(天|放|转)晴|晴(天|朗)|出太阳|太阳.{0,2}出来|(要|来|变)晴|大太阳/.test(c), bare = /^(别|不要|不想|别再|不用|停止?|先别|不|不许)(再|继续)?下?(下去)?了?$/.test(c) && /下|停/.test(c) && (on || ctx.act === 'rain');
    if (/阴天|多云|乌云|云/.test(c) && !w && !has(c, P)) { did('rain', { t: 'sky', was: G.setSky(0, 1, 3) }); return yes('云聚过来了，天阴了'); }
    if (!w && !clear && !bare) {
      if (ctx.act === 'rain' && /^再?(下)?(大|小)(一?点|一?些|了?点)$|^(继续|接着|再)下|^(不过|但是?|可是?)?(别|不要)(下)?(得)?(太|这么|那么)(大|猛)/.test(c)) c += '雨'; else return null;
    }
    if (/雨伞|避雨|躲雨|淋/.test(c)) return null;
    const smaller = /(小|轻)(一?点|一?些)|太大|别(下)?(这|那)么大|变小|小下来/.test(c), bigger = /(?<!小)(大|猛)(一?点|一?些)|太小|变大|再大|更大/.test(c);
    const keep = /(别|不要|不许|不准)(让雨)?停|继续下|接着下/.test(c);
    const stop = !keep && (clear || bare || /停|(别|不要|不想|不用|不许|不|没|甭|莫|免)(再|让|想|要|看见|见)?.{0,2}(下|有|雨)|雨.{0,5}烦|雨.{0,3}(够了|止|收|走开|消失|别下)|(止|收|关)(住|掉)?雨|烦.{0,2}雨|雨.{0,2}(关|去掉)/.test(c)) && !/怎么(还)?不下|还不下/.test(c);
    if (stop && !(smaller && !/停|别下/.test(c))) {
      const was = G.setSky(0, 0, 4.5);
      did('rain', { t: 'sky', was });
      if (clear && isDark() && /太阳/.test(c)) { jump(((8 - G.day.hour) % 24 + 24) % 24); return yes('天亮了，出太阳了'); }
      return yes(on ? '雨停了' : clear ? '天放晴了' : '好，这几个小时都不下雨');
    }
    if (/^(下(着|大|小)?雨|雨)(了|呢|着)+$/.test(c) && on) return env.more ? yes('') : yes('是，正下着呢');
    const now = Math.max(G.day.rain, told ? G.day.sky.p : 0);
    let p = smaller ? (on ? Math.max(0.2, now * 0.45) : 0.4) : bigger ? Math.min(1, on ? Math.max(now + 0.25, 0.95) : 1) : /大|暴|猛|倾盆|瓢泼|痛快/.test(c) ? 1 : /小|毛毛|细|蒙蒙|绵绵/.test(c) ? 0.42 : 0.8;
    const h = c.match(re('(' + NUM + ')个?半?整?(小时|钟头|天)')), t = /到/.test(c) ? W.time(c) : null;
    const long = h ? num(h[1]) * (h[2] === '天' ? 24 : 1) : t && t.t > G.day.T ? t.t - G.day.T : 3.2;
    did('rain', { t: 'sky', was: G.setSky(p, 1, Math.max(2.1, Math.min(72, long))) });
    return yes(smaller ? '雨小一点了' : bigger ? '雨大起来了' : p === 1 ? '大雨来了' : p < 0.5 ? '下起小雨了' : '下雨了');
  }

  // ================= 时间 =================
  function jump(h) { G.passTime(h); G.settleFolk(h); }
  const dayWord = () => '第 ' + G.dayOf(G.day.T) + ' 天 ' + W.clock(G.day.hour);
  function time(c, but, env) {
    if (/时间.{0,3}(停|暂停|慢|定)|(慢|停).{0,2}时间/.test(c)) return no('时间停不住，只能往后跳');
    if (/(别|不要|不许|不想).{0,3}(天黑|天亮|黑|亮)/.test(c) && /天|太阳/.test(c)) return no('天黑天亮我拦不住，只能往后跳');
    if (/好$/.test(c)) return null;
    let t = W.time(c);
    if (!t && /睡(一)?觉|睡一?会|困了/.test(c) && !has(c, T0)) t = W.time('明天早上');
    if (/^(再|天)?(更)?晚(一?点|一?些)$/.test(c)) t = W.time('过一会');
    if (!t) { if (/时间.{0,2}快|快进/.test(c)) t = W.time('过一会'); else return null; }
    if (t.past) return no('时间只能往前走，回不去');
    if (has(c, T0)) return null;
    if (t.add && !/过|后|快进|跳|等|往|推|加|时间|到|再/.test(c) && t.rest.length > 1) return null;   // “玩了一天了”不是要过一天
    if (t.rest.replace(/[到变调拨快想要跳成看怎么还不没进入切换等换时间把直接天的了我让就再过从现在去]/g, '').length > 3) return null;
    if (t.already) { if (env.more) return yes(''); did('time', { t: 'time' }); return yes('现在就是，' + W.clock(G.day.hour)); }
    const h = t.t - G.day.T;
    if (h > 24 * 40) return no('太久了，一次最多跳 40 天');
    jump(h);
    if (/星星|月亮|日出|日落|夕阳|晚霞|星空/.test(c) && (G.day.rain > 0 || G.day.over > 0.3)) G.setSky(0, 0, 3);
    did('time', { t: 'time' });
    return yes('到' + dayWord() + '了');
  }

  // ================= 灯 =================
  function lampsIn(q) {                              // 这几个字说的是哪些灯；all 表示没有限定
    const me = G.me, live = G.lamps.filter(l => !l.of || l.of.at !== null), fresh = () => live.slice().sort((a, b) => far(a, me) - far(b, me));
    let l = fresh(), all = true, say = '';
    const who = W.folk(q), pl = W.placeIn(q), n = count(q, '盏|个|只'), ds = W.dirs(q.replace(/跟前|面前|眼前/g, ''));
    const cut = (r, s) => { l = r; all = false; say += s; };
    if (who.length) {
      const side = /[\uE000-\uE009](的)?(旁|身|附|周|跟|那|边)/.test(q);
      cut(l.filter(a => who.some(p => side ? far(a, p) < 10 : a.home === p.house.id)), nameAll(who) + (side ? '身边' : '家'));
    } else if (pl) cut(l.filter(a => far(a, pl) < Math.max(12, pl.r)), pl.name);
    else if (/屋里|家里|屋内|室内|房(子|间)|各家|每家|家家|窗/.test(q)) cut(l.filter(a => a.home !== undefined), '屋里');
    else if (/路灯|街|外面|屋外|路上|路边/.test(q)) cut(l.filter(a => a.home === undefined), '外面');
    if (ds.length) cut(l.filter(a => ds.some(d => Math.abs(wrap(W.off(a.x, a.z) - d.a)) < 0.85) && (/[东南西北]/.test(ds[0].name) || far(a, me) < 45)), ds[0].name);
    else if (/旁边|身边|附近|周围|四周|跟前|眼前|面前|这(?!么)|最近|身旁|边上|我(们)?(这|身|旁|附|周|跟|面|眼|边)|门口/.test(q) && !who.length && !pl) {
      const r = l.filter(a => far(a, me) < 11);
      cut(n ? l : r.length ? r : l.slice(0, 1), '你身边');   // 说了几盏，就从近到远数够
    }
    if (/刚(才)?(放|添|加|挂|装)|新(放|添|加|挂)/.test(q)) cut(l.filter(a => ctx.batch.includes(a.key)), '刚放');
    if (n && !/各|每|几个灯/.test(q)) cut(l.slice(0, n), ''); else if (/(那|这)(盏|个|只)|最近的/.test(q)) cut(l.slice(0, 1), '那盏');
    if (/一半/.test(q)) cut(l.filter((a, i) => i % 2), '一半');
    return { l, keys: l.map(a => a.key), all, say: say + (n ? '那 ' + l.length + ' 盏' : '') };
  }
  function lamp(c, but, env) {
    const w = /灯|烛/.test(c), prev = ctx.act === 'lamp' || env.last === 'lamp';
    if (/台灯|灯塔|河灯/.test(c)) return null;
    let on = null;
    if (/还(不|没)(关|灭|熄)/.test(c)) on = false;   // “怎么还不关灯”
    else if (/(别(?!的|处)|不要|不用|不许|甭|不|没)(再|让|给|把|都)?.{0,3}(关|灭|熄)/.test(c) && !/怎么(还)?不(关|灭|熄)|还不(关|灭|熄)/.test(c)) on = true;
    else if (/(别(?!的|处)|不要|不用|不许|甭|不想)(再|让|给|把|都)?.{0,3}(开|亮|点|照)/.test(c)) on = false;
    else if (/关|灭|熄|掐|吹|黑着|太亮|刺眼|晃眼|不亮(?!了)/.test(c) && !/怎么|为什么|没关/.test(c)) on = false;
    else if (/(只|就).{0,4}(留|剩)|留(着|下)/.test(c)) on = false;
    else if (/开|亮|点|照|太暗|太黑|没灯/.test(c)) on = true;
    if (!w) {
      if (has(c, P) && !(prev && /关|开着|亮|灭/.test(c))) return null;
      if (/(太|有点|好|这么|黑)(黑|暗|漆漆|乎乎|咕隆咚)|看不见路|看不清|照亮|亮堂|亮一点|亮点/.test(c) && !/天(?!太)(?!.*太)/.test(c)) on = true;
      else if (/^(太|有点|好|这)*(太)?(亮|刺眼|晃眼)了?$/.test(c)) on = false;
      else if (!(prev && /关|开|灭|亮|点(上|着|亮)|熄/.test(c) && !/开始|离开|开会|亮了/.test(c.replace(/都亮了|点亮了/, '')) && !/天/.test(c))) return null;
    }
    if (on === null) return null;
    const T = G.day.T, h = G.day.hour;
    const till = o => o ? Math.max(T + 3, isDark() ? 0 : T + 18.7 - h, ...G.day.rules.map(r => r.e)) : Math.max(T + 3, T + ((7 - h) % 24 + 24) % 24);
    const add = (o, all, keys) => ({ id: serial++, on: o, e: till(o), all, keys });
    const rules = [], end = '了';
    let reply, m, last = null;
    // 留着的那些：除了…、只留…、下一小句的“别动”
    let skip = [], skipSay = '', lost = false;
    const spare = q => { if (/别的|其他|其余|剩下/.test(q)) return; const r = lampsIn(q); if (r.all) { lost = true; return; } skip = skip.concat(r.keys); skipSay = skipSay || r.say; };
    if ((m = c.match(/(?:除了?|除开|除去)(.+?)(?:以外|之外|外面?|别的|其他|其它|其余|剩下|都|把|，)(.*)$/))) { spare(m[1]); c = '都' + m[2]; }
    else if ((m = c.match(/(?:(?:只|光|单)(?:留|剩|开|亮|点|要)|就(?:留|剩))(?:着|下|亮|上)?(.+)$/)) || (m = c.match(/^(?:留|剩)(?:着|下)?(.+?)(?:别的|其他|其它|其余|剩下)/)) || (m = c.match(/(?:都|把灯).{0,4}(?:关|灭|熄).{0,3}(?:留|剩)(?:着|下)?(.+)$/))) { spare(m[1]); c = '灯'; on = false; last = 'only'; }
    else if ((m = c.match(/^把?(?:别的|其他|其它|其余|剩下)/)) && ctx.lamp) { skip = ctx.lamp.keys; c = '灯'; }
    for (const b of but) spare(b.replace(/别关|不关|别动|留着|留下|别开/g, ''));
    if (lost) return no('没听出要留下哪几盏');
    if (/(别的|其他|其余|剩下)/.test(c)) c = '灯';
    // “再关两盏”：挑还没关的
    const zone = lampsIn(c);
    // “把它打开”“还是开着吧”：说的是刚动过的那几盏
    if (zone.all && prev && ctx.lamp && ctx.lamp.part && !/都|全/.test(c) && (!w || /它|那|这/.test(c)) && !skip.length) { zone.all = false; zone.keys = ctx.lamp.keys; zone.say = '刚才' + (zone.keys.length === 1 ? '那盏' : '那几盏'); }
    if (/再/.test(c) && count(c, '盏|个')) { const l = G.lamps.filter(a => (!a.of || a.of.at !== null) && a.on !== on).sort((a, b) => far(a, G.me) - far(b, G.me)).slice(0, count(c, '盏|个')); zone.l = l; zone.keys = l.map(a => a.key); zone.all = false; zone.say = '又有 ' + l.length + ' 盏'; }
    if (zone.all) {
      rules.push(add(on, true, skip));
      if (last === 'only') rules.push(add(true, false, skip));
      reply = skip.length ? (on ? '灯都亮了，' : '灯都关了，') + (last === 'only' ? '只留' : '') + (skipSay || '那几盏') + (last === 'only' ? '的' : '的没动') : on ? '灯都亮了' : '灯都关了';
    } else {
      const keys = zone.keys.filter(k => !skip.includes(k));
      if (!keys.length) return no((zone.say || '那边') + '没有灯');
      rules.push(add(on, false, keys));
      reply = zone.say + (/盏$/.test(zone.say) ? '' : '的') + '灯' + (on ? '亮' : '关') + end;
    }
    G.setRules(G.day.rules.concat(rules));
    ctx.lamp = { on, part: !zone.all, keys: zone.all ? skip.slice(0, 60) : zone.keys.slice(0, 200) };
    did('lamp', { t: 'lamp', ids: rules.map(r => r.id) });
    return yes(reply);
  }

  // ================= 添东西 =================
  const PUT = '种|栽|植|放|摆|添|加|搁|搭|建|造|盖|立|弄|变|整|安|装|挂|摘|养|搞|生|竖|砌|堆|铺|布置|设|来|要|送|多|有|缺|少|想要|点';
  const verbOf = k => k === 'tree' || k === 'flower' ? '种了' : /cat|dog|rabbit|hen/.test(k) ? '来了' : '放了';
  function add(c, but, env, again) {
    let k = null, body = c;
    if (!again) {
      const strong = '种|栽|植|放|摆|添|加|搁|搭|建|造|盖|立|弄|变|整|安|装|挂|养|搞|竖|砌|堆|铺|布置|设', m = c.match(re('(?:' + strong + ')(?!心|学|松)(.*)$')), few = has(c, '(?:' + PUT + ')?.{0,6}(' + NUM + ')(大|小)?' + MW + '(?!人|小时|钟头)') || /(来|要|想要|缺|少|多|有)(点|些|个|棵|只|盏|把|张|条|块|杯|碗|匹|头|艘)/.test(c);
      if (!m && !few) return null;
      if (/怎么|为什么/.test(c)) return null;
      if (/灯/.test(c) && /关|灭|熄|开|点(亮|上|着)|亮/.test(c) && !/放|挂|添|加|摆|立|装|搁|种/.test(c)) return null;   // 说的是开灯关灯
      k = m && W.kind(m[1]) || W.kind(c);
      if (k && k.any && /再|又|还|多|同样/.test(c) && ctx.add && ctx.add.kind === 'tree') k = Object.assign({}, ctx.add, { many: k.many });   // “再种两棵树”还是刚才那种
      if (k && /把/.test(c) && /(放|挪|移|搬|摆)(到|在|去)/.test(c) && G.made.some(o => o.kind === k.kind)) return move(c);
      if (!k && /(种|放|摆|添|加|来|弄)(点|些|个)?(什么|随便|样?东西)/.test(c)) k = /种/.test(c) ? W.kind('树') : W.kind('花');
      if (!k) {
        if (has(c, P) || /雨|天气|太阳/.test(c)) return null;
        if (m && W.placeIn(c) && /造|盖|建|搭/.test(c)) return no('这么大的我造不出来，树、花、桌椅、灯笼这些可以');
        const n = c.match(re('(?:' + strong + '|来|要|给)(?:出来?|上)?(?:' + NUM + ')?(?:大|小)?' + MW + '([\\u4e00-\\u9fa5]{1,6})$')) || c.match(/(?:造|盖|建|搭|养|种|变出|变)(?:出来?|个|点|些|座|艘|辆|架|只|条|间|栋|匹|头)?([\u4e00-\u9fa5]{1,6})$/);
        return n && !/左|右|前|后|边|雨|成|天|黑|亮|晚|早|人|小的|大的|小时|钟头|觉|次|遍|来|去|^(好|了|着|下|过)/.test(n[1]) ? no('我还不会变“' + n[1] + '”，树、花、桌椅、灯笼这些可以') : null;
      }
    } else k = Object.assign({}, ctx.add, { size: /小(的|点|一点|些)|小(棵|个|盏)/.test(c) ? 0.75 : /大(的|点|一点|些)|大(棵|个|盏)/.test(c) ? 1.25 : ctx.add.size });
    // 数目和方向：“左边两棵右边三棵”“左右各一棵”“围着我种一圈”
    const plain = body.replace(re(NUM + '个?(米|步)', 'g'), ''), said = W.dirs(plain), ds = /^也放/.test(c) && !said.length && env.dirs ? env.dirs : said, ring =/一圈|四周|周围|围着|团团/.test(c) && !ds.length;
    const some = k.many ? 6 : /(种|放|摆|来|添|加|弄|搞|要|多)(点|些)/.test(plain) || /几(?!米)/.test(plain) ? 3 : null;
    let n = count(plain) || some || (ring ? 6 : 1);
    if (!again && k.kind === 'flower' && count(plain, '朵')) n = Math.min(12, Math.round(count(plain, '朵')));   // 说几朵就几丛，数得清
    const groups = [];
    if (ds.length > 1) {
      const each = ds.map((d, i) => count(plain.slice(d.end, ds[i + 1] && ds[i + 1].i > d.i ? ds[i + 1].i : undefined)));
      if (/各|每/.test(plain)) for (const d of ds) groups.push([[d], n]);
      else if (ds.every((d, i) => each[i]) && ds.every((d, i) => !i || d.i > ds[i - 1].i)) ds.forEach((d, i) => groups.push([[d], each[i]]));
      else groups.push([ds, Math.max(n, ds.length)]);
    } else groups.push([ds, n]);
    let used = again && !ds.length ? ctx.add.dirs : groups.flatMap(g => g[0].map(d => ({ a: d.a, name: d.name })));
    if (again && !ds.length && ctx.add.dirs.length) { const old = W.dirs(ctx.add.dirs.map(d => d.name).join('和')); if (old.length) groups[0][0] = old; }
    // 挨着谁、挨着哪
    const who = W.folk(c), pl = W.placeIn(c);
    let at = null, atSay = '';
    if (who.length && re(P + '(的)?(旁|身|边|家|跟|门|那|附|左|右|前|后|面)').test(c)) { const p = who[0], home = re(P + '(的)?(家|门)').test(c); at = home ? { x: p.house.front[0], z: p.house.front[1] } : { x: p.x, z: p.z }; atSay = p.name + (home ? '家门口' : '旁边'); } else if (pl && !/我/.test(c)) { at = pl; atSay = pl.name; }
    if (at) { if (far(at, G.me) > 9.5) return no(atSay + '太远了，走近些再说'); for (const g of groups) g[0] = []; }
    const dist = c.match(re('(' + NUM + ')(?:大)?(米|步)'));
    let made = [], want = 0, spill = false;
    for (const [d, q] of groups) {
      const w = Math.min(q, 40), o = { kind: k.kind, sort: k.sort, name: k.name, size: k.size, color: k.color, n: w, dirs: d.map(x => x.a), ring, dist: dist ? num(dist[1]) * (dist[2] === '步' ? 0.7 : 1) : null, at };
      let put = G.make(o);
      // 方向是上一句留下来的，这句没说：那边满了就放到别的空处
      if (put.length < w && again && !said.length && d.length) { const more = G.make(Object.assign(o, { n: w - put.length, dirs: [] })); if (more.length) spill = true; put = put.concat(more); }
      want += q; made = made.concat(put);
    }
    const mw = G.madeKinds[k.kind].mw;
    if (!made.length) return no((used.length && !at ? used[0].name : at ? atSay : '这附近') + '没有空地，放不下' + k.name);
    // 关着灯的时候放灯：新放的这盏还是亮着
    if (k.kind === 'lamp') { const off = G.day.rules.filter(r => !r.on && r.all); if (off.length) G.setRules(G.day.rules.concat([{ id: serial++, on: true, e: Math.max(...off.map(r => r.e)), all: false, keys: made.map(m => m.id) }])); }
    ctx.add = { kind: k.kind, sort: k.sort, name: k.name, size: k.size, color: k.color, dirs: used.slice(0, 4) };
    ctx.batch = made.map(m => m.id); env.dirs = ds;
    did('add', { t: 'add', ids: ctx.batch });
    const side = at ? atSay : spill ? '你身边' : ring ? '你四周' : used.length ? '你' + used.map(d => d.name).filter((v, i, a) => a.indexOf(v) === i).join('和') : '你' + (again ? '身边' : /旁边|身边|附近/.test(c) ? '旁边' : '前面');
    const text = '在' + side + (again || /再|多/.test(c) ? '又' : '') + verbOf(k.kind) + ' ' + made.length + ' ' + mw + k.name;
    return made.length < want ? no(text + '，再多放不下了') : yes(text);
  }

  // ================= 拿走东西 =================
  const AWAY = '拿走|拿掉|拿开|拿去|去掉|去除|拆|砍|伐|搬走|搬开|撤|移走|移除|移开|删|清(?!早|晨)|收走|收起|收掉|收了|扔|弄走|弄掉|铲|拔|挪走|挪开|丢掉|丢了|除掉|消失|变没|弄没|带走|不见|减|推倒|搞掉|赶走|没收|退掉|不留';
  function pickMade(c) {                             // 话里说的是哪些添过的东西
    const k = W.kind(c), me = G.me, ds = W.dirs(c), ring = (l, x, z) => W.nearest(l, x, z);
    let l = G.made.slice();
    if (k) l = l.filter(m => m.kind === k.kind && (k.kind !== 'tree' || k.any || m.sort === k.sort && (m.name === k.name || m.sort !== '树')) && (!k.color || m.color === k.color));
    else if (/棵|株/.test(c)) l = l.filter(m => m.kind === 'tree'); else if (/盏/.test(c)) l = l.filter(m => m.kind === 'lamp'); else if (/只/.test(c)) l = l.filter(m => /cat|dog|hen|rabbit/.test(m.kind));
    l = ring(l, me.x, me.z);
    if (ds.length) l = l.filter(m => far(m, me) < 30 && ds.some(d => Math.abs(wrap(W.off(m.x, m.z) - d.a)) < 0.9));
    else if (/旁边|身边|附近|跟前|眼前|面前/.test(c)) l = l.filter(m => far(m, me) < 12);
    return { l, k, ds };
  }
  function remove(c, but) {
    const cut = re(AWAY).test(c) || (/^(只|就)?(留|剩)/.test(c) || has(c, '(留|剩)(下|着)?' + NUM + MW)) &&!/灯/.test(c) && !has(c, T0) && G.made.length > 0, nix = /(不要|不想要|不用|别要|少|多了)/.test(c) && !/不要(动|拿|拆|砍|碰)/.test(c);
    if (/(别|不要|不用|不许)(再)?(拿|拆|砍|动|碰|搬|扔|撤|清)/.test(c) && !/了$/.test(c)) return null;
    if (!cut && !nix) return null;
    if (has(c, P) && /让|叫|去|来/.test(c) && !/把.*(树|花|凳|椅|桌|灯)/.test(c)) return null;
    if (/灯/.test(c) && /开|亮|关|灭|点/.test(c) && !cut) return null;
    const keep = c.match(re('(?:只|就)?(?:留|剩)(?:下|着)?(' + NUM + ')' + MW)) || c.match(/(?:只|就)?留(?:下|着)?(.+?)(?=其他|其它|其余|别的|剩下|$)/);
    let { l, k, ds } = pickMade(keep ? c.replace(keep[0], '') : c);
    const some = k || /它|棵|盏|只|个|块|张|把(?=.*走)|东西|刚|都|这些|那些|全/.test(c) || ds.length;
    if (!cut && !some) return null;
    if (!k) {                                        // 说的是别的什么：雨、人不归这里管；房子、桥这些拆不动
      const left = c.replace(re(AWAY, 'g'), '').replace(re(NUM + MW + '?', 'g'), '').replace(/太多了?|多了|刚才|刚刚|最近|东西|所有|一切|不想要|不要|不用|别要|干净|清空|其他|其它|其余|剩下|别的|[把都全了掉走我你那这些它们给种放添加摆的少点个棵盏只张块条丛株边旁左右前后面身新再又还是上下里光去来开让请想要通和跟留着就]/g, '');
      if (/雨|天|时间/.test(left) || has(left, P)) return null;
      if (left) return cut ? no('岛上原来的东西动不了，只能拿走你添的') : null;
    }
    if (/雨|灯/.test(c) && !l.length && !cut) return null;
    if (!some && !ctx.batch.length) return null;
    if (!G.made.length) return no(k && k.kind === 'tree' ? '岛上原来的树动不了，只能拿走你添的' : '你还没添过东西，原来的动不了');
    const m = keep && has(keep[1], '^' + NUM + '$') ? keep : null, whole = /都|全|所有|一切|光|干净|统|清空|每|不留/.test(c);
    if (keep && !m) but = but.concat(keep[1]);
    for (const b of but) { const q = pickMade(b).l, n = count(b), one = n ? q.slice(0, n) : /那|这|最/.test(b) ? q.slice(0, 1) : q; l = l.filter(o => !one.includes(o)); }
    const batch = l.filter(o => ctx.batch.includes(o.id)), n = m || /不留/.test(c) ? null : count(c.replace(/刚才|刚刚/g, ''));
    let out, lack = false;
    if (m) out = l.slice(0, Math.max(0, l.length - num(m[1])));
    else if (whole && !n) out = l;
    else if (n) { const near = ds.length ? l : batch.concat(l.filter(o => !batch.includes(o))); out = near.slice(0, n); lack = near.length < n; }
    else if (/(那|这)(棵|个|盏|只|张|把|条|块|口|丛)|它(?!们)|最近/.test(c)) out = (ds.length || !batch.length ? l : batch).slice(0, 1);
    else if (/刚|那些|它们|这些/.test(c) || !k && !ds.length) out = batch.length ? batch : l;
    else out = l;
    if (!out.length) return no((ds.length ? ds[0].name : '') + '没有你添过的' + (k ? k.name : '东西'));
    const items = out.map(G.bare), names = Array.from(new Set(out.map(o => o.name)));
    for (const o of out) G.unmake(o);
    ctx.batch = ctx.batch.filter(id => !items.some(o => o.id === id));
    did('remove', { t: 'drop', items });
    const text = '拿走了 ' + items.length + ' ' + (names.length === 1 ? G.madeKinds[items[0].kind].mw + names[0] : items.every(o => o.kind === 'tree') ? '棵树' : '样东西');
    return lack ? no('只有 ' + items.length + (names.length === 1 ? ' ' + G.madeKinds[items[0].kind].mw : ' 样') + '，都拿走了') : yes(text);
  }
  function move(c) {                                 // 挪到右边、换成别的树
    const swap = c.match(/(?:换|改)(?:成|为|做)(.+)$/), to = W.dirs(c);
    if (swap) {
      const k = W.kind(swap[1]), src = c.slice(0, swap.index), old = W.kind(src) ? pickMade(src).l : G.made.filter(m => ctx.batch.includes(m.id));
      if (!k) return null;
      if (!old.length) return no('没有可以换的东西');
      const items = old.map(G.bare); let put = [];
      for (const o of old) G.unmake(o);
      for (const o of items) { const d = W.off(o.x, o.z), q = G.make({ kind: k.kind, sort: k.sort, name: k.name, size: k.size, color: k.color, n: 1, dirs: [], ring: false, at: far(o, G.me) < 7.8 ? o : null, dist: Math.min(7, far(o, G.me)) }); put = put.concat(q); if (!q.length) G.putBack(o); }
      ctx.batch = put.map(m => m.id); ctx.add = { kind: k.kind, sort: k.sort, name: k.name, size: k.size, color: k.color, dirs: [] };
      did('add', { t: 'swap', ids: ctx.batch, items });
      return put.length === items.length ? yes('换成' + k.name + '了') : no('只换了 ' + put.length + ' ' + G.madeKinds[k.kind].mw + '，别的放不下');
    }
    if (!to.length || !/挪|移|搬|放到|放在|摆到|换到/.test(c)) return null;
    const src = c.split(/挪|移|搬|放到|放在|摆到|换到/)[0], k = W.kind(src);
    let l = k || W.dirs(src).length ? pickMade(src).l : G.made.filter(m => ctx.batch.includes(m.id));
    if (/那|这|它(?!们)/.test(src)) l = l.slice(0, 1);
    if (!l.length) return G.made.length ? no('没找到你说的那个') : null;
    const items = l.map(G.bare); let put = [];
    for (const o of l) G.unmake(o);
    const d = to[to.length - 1];
    for (const o of items) { const q = G.make(Object.assign({}, o, { n: 1, dirs: [d.a], ring: false, at: null, dist: null })); put = put.concat(q); if (!q.length) G.putBack(o); }
    ctx.batch = put.map(m => m.id);
    did('add', { t: 'swap', ids: ctx.batch, items });
    return put.length ? yes(items[0].name + '挪到你' + d.name + '了') : no(d.name + '没有空地');
  }

  // ================= 人：去哪、找谁、回家 =================
  const DOES = [['跳(个|支)?舞', null, 'dance', '跳舞'], ['打拳|练拳|太极|练功|锻炼|做操', null, 'taichi', '打拳'], ['钓鱼|捕鱼', '码头', 'fish', '钓鱼'], ['看海', '海边', 'gaze', '看海'], ['打水|挑水|提水', '井边', 'well', '打水'], ['敲钟|撞钟', '钟亭', 'bell', '敲钟'],
    ['拜树|许愿|祈福|上香', '大树下', 'pray', '拜树'], ['割稻|种田|种地|干农活|浇菜', '田里', 'reap', '干农活'], ['砍竹|挖笋', '竹林', 'chop', '砍竹'], ['逛街|买东西|买菜', '南街', 'idle', '逛街'], ['扫地|打扫|扫街', null, 'sweep', '扫地'], ['看(星星|月亮)', null, 'stars', '看星星']];
  // 那家屋里空着的地方，离主人的床近的先
  function inHouse(p, n, go) {
    const h = p.house, l = [], out = [];
    for (let x = h.cx - h.hx; x <= h.cx + h.hx; x += 0.3) for (let z = h.cz - h.hz; z <= h.cz + h.hz; z += 0.3) if (G.houseAt(x, z) === h && far(p.home, { x, z }) > 0.9 && R.roomy(x, z, 0.36)) l.push({ x, z });
    l.sort((a, b) => far(a, p.home) - far(b, p.home));
    for (const q of l) {
      if (out.length >= n) break;
      if (out.some(o => far(o, q) < 0.95) || far(q, G.me) < 0.9 || G.folk.some(o => !go.includes(o) && far(o.order || o, q) < 0.7)) continue;
      out.push(Object.assign(q, { yaw: Math.atan2(p.home.x - q.x, -(p.home.z - q.z)) }));
    }
    return out.length < n ? out.concat(G.roomNear(h.front[0], h.front[1], n - out.length, { min: 1.2, max: 7, go })) : out;
  }
  function send(list, d) {
    const me = G.me, n = list.length, put = [], act = d.act || 'idle', stay = d.stay || 1.6;
    // 同一句话里又说到这个人（“先去井边再回家”）：排在后面，做完前一件再做
    const go = (p, s, o) => { const v = Object.assign({ x: s.x, z: s.z, yaw: s.yaw, act, stay }, o); if (queued.includes(p) && p.order) queueUp(p, v); else G.order(p, v); put.push(p); };
    if (d.t === 'home') for (const p of list) go(p, p.bed, { go: '回家', at: d.sleep ? '在家睡觉' : '在家歇着', act: d.sleep ? 'sleep' : 'idle', stay: d.sleep ? 3 : stay });
    else if (d.t === 'stay') for (const p of list) go(p, { x: p.x, z: p.z, yaw: p.yaw }, { go: d.does || '在这儿等着', at: d.does || '在这儿等着' });
    else if (d.t === 'house') inHouse(G.folk[d.id - 1], n, list).forEach((s, i) => go(list[i], s, { go: '去' + d.name + '家', at: '在' + d.name + '家做客' }));
    else {
      const q = d.t === 'who' ? G.folk[d.id - 1] : d.t === 'me' || d.t === 'follow' ? me : d, mine = q === me, a = mine ? me.yaw + (d.dir || 0) : d.t === 'who' ? Math.atan2(list[0].x - q.x, -(list[0].z - q.z)) : 0;
      const o = { min: d.t === 'spot' ? (d.min === undefined ? 0 : d.min) : 1.3, max: 6, yaw: a, go: list, see: true, me: 1.2, door: d.t !== 'spot' };
      let l = [];
      if (mine && d.dir !== undefined) l = G.roomNear(me.x + Math.sin(a) * 1.9, me.z - Math.cos(a) * 1.9, n, { min: 0, max: 1.6, go: list, see: false, me: 1.1, door: true });
      if (l.length < n) l = G.roomNear(q.x, q.z, n, o);
      if (l.length < n) l = G.roomNear(q.x, q.z, n, Object.assign(o, { max: 13, see: false }));
      const w = d.t === 'who' ? { who: d.id, go: '去找' + q.name, at: '陪着' + q.name } : d.t === 'follow' ? { me: true, follow: true, go: '跟着你', at: '跟着你', stay: Math.max(stay, 3) } : mine ? { me: d.dir === undefined, go: '来找你', at: d.does ? d.does : '在你身边等着' } : { go: '去' + d.name, at: d.does || '在' + d.name + '等着' };
      list.forEach((p, i) => { if (l[i]) { if (d.yaw !== undefined && far(l[i], d) < 2) l[i].yaw = d.yaw; if (mine) l[i].yaw = Math.atan2(me.x - l[i].x, -(me.z - l[i].z)); go(p, l[i], Object.assign({ bx: q.x, bz: q.z }, w)); } });
    }
    return put;
  }
  const HOUSE = '(的)?(家|屋|房|院|店|门)';
  function go(c, but, env) {
    const first = c;
    let all = false, m;
    const skip = [];
    c = c.replace(re('(?:除了?|除开|除去|不算|不包括|不带|不叫)(' + LIST + ')(?:以外|之外|外)?的?', 'g'), (a, l) => { skip.push(...W.folk(l)); all = true; return ''; });
    if (all || has(c, ALL + '|' + OTH) || but.length) c = c.replace(re('(?:就|只有|但是?|让|叫)?(' + LIST + ')(?:们|就)?(?:除外|例外|不算|留下|(?:别|不用|不要|不必|不|甭)(?:去|来|叫|管|动|回|走)了?)', 'g'), (a, l) => { skip.push(...W.folk(l)); return ''; });
    for (const b of but) skip.push(...W.folk(b));
    if (has(c, NOBODY)) return no('没找到你说的人');
    if (!has(c, T0) && (/时间/.test(c) || !/让|叫/.test(c) && /看(星星|月亮)/.test(c))) return null;   // 说的是时候，不是人

    // 去找谁：动词后面跟着的那个人
    let target = null, house = false, span = '';
    if ((m = c.match(re('(' + P + ')(?:把|去)?送(' + P + ')(?:回|到)?(?:自己)?的?家')))) {   // 谁送谁回家
      const a = W.folk(m[1])[0], b = W.folk(m[2])[0], put = send([b], { t: 'home' }).concat(send([a], { t: 'house', id: b.id, name: b.name }));
      ctx.who = [b.id]; did('go', { t: 'go', ids: put.map(p => p.id) });
      return yes(a.name + '送' + b.name + '回家了');
    }
    if ((m = c.match(re('(' + P + ')(?:去|来|过去)?(?:跟|和|与|同)(' + P + ')(?:去)?[^\\uE100-\\uE1FF我家在这那]{0,3}(?:聊|说说?话|玩|见(?:个)?面|碰|汇合|会合|聚|下棋|喝|作伴|做伴|待|坐)')))) { target = m[2]; span = m[2]; } else {
      const r = re('(找|看|见|陪|跟着|跟上|去|到|来|往|上|帮|接|追|等|回|在|奔|问|教|向|朝)(' + P + ')(?!(?:、|和|跟|与)?' + P + '*(?:来|过(?!去)|去(?!了|$|一)|回|到|一|也|都|别|不|叫|让|带|给))' + HOUSE + '?', 'g');
      for (const q of c.matchAll(r)) { target = q[2]; house = !!q[4]; span = q[0]; }
    }
    const t = target && W.folk(target)[0], rest = target ? c.replace(span, '去') : c;

    // 谁去
    let list = W.folk(rest).filter(p => p !== t || !target), told = list.length > 0;
    if (has(rest, OTH)) {
      // “其他人”：没在听你的话做事的那些；大家都在做事时，就是除了刚说到的
      const busy = G.folk.filter(p => p.order || ctx.who.includes(p.id)), last = ctx.who.map(i => G.folk[i - 1]);
      const but0 = skip.length ? skip : env.used.length ? env.used : ctx.act === 'go' && busy.length < G.folk.length ? busy : last; list = G.folk.filter(p => !but0.includes(p) && !list.includes(p)); all = true; told = true; } else if (has(rest, ALL) || all && (!told || target)) { list = G.folk.slice(); all = true; told = true; }
    let some = null;
    if (!told) {
      m = rest.match(re('(' + NUM + ')(?:个|位|名|口)?(?:人|村民|帮手|伙计)')) || rest.match(re('(?:来|叫|找|让|多)(' + NUM + ')(?:个|位|名)(?=过来|来|去|帮|，|$)'));
      if (m) some = Math.max(1, Math.round(num(m[1]))); else if (/一半的?人?/.test(rest)) some = 5; else if (/(来|叫|找|让|有)(个|位|些)?人/.test(rest)) some = /些人/.test(rest) ? 3 : 1;
      if (some) told = true;
      if (some >= G.folk.length) { list = G.folk.slice(); all = true; some = null; }
    }
    if (!told && env.carry.length) { list = env.carry; told = true; }
    queued = env.used.length && (!told || /再/.test(first)) ? env.used.slice() : [];
    if (!told && env.used.length &&!/我(们)?(想|要|去|也|自己)|带我/.test(first)) { list = ctx.who.map(i => G.folk[i - 1]); told = true; }   // “叫小满过来，再去井边”：还是小满

    const quiet = !told && !/让|叫|他|她|它/.test(first);
    const pl = W.placeIn(rest.replace(/我(种|放|添)的.*/, '')), ds = W.dirs(rest);
    let act = DOES.find(q => has(rest, q[0]));
    const nope = act && has(rest, '(别|不要|不用|停止|不许|甭)(再|去)?(' + act[0] + ')');
    if (nope) act = null;
    const strong = /找我|见我|陪(陪|着)?我|我(这|身|旁|跟前|面前|边|附近|眼前)|我(的)?(左|右|前|后)|来我|到我|围(着|过来|住)|过来找/.test(rest);
    const weak = /(?<!出|起|下|原)来|集合|集中|靠拢|这$|到这|在这|站这/.test(rest);
    const home = /回(自己|各自|他|她)?们?的?(家|屋|房)|各回各家|回家|进屋|到家|在家|睡觉|去睡|睡(了|会|个|着)?$|上床|躲雨|避雨|淋雨|淋湿|淋着|赶(走|回|跑)/.test(rest);
    const back = /散了|解散|散会|散开|各忙各的|各干各的|该干什么|忙自己的|忙(你|他|她|它)?们?的?(去|吧)|去忙|自由活动|继续(干活|忙|工作)|接着(忙|干)|回到?岗位|干活去|去干活|去工作|去上班|走开|离开/.test(rest) || told && !ds.length && /(?<!赶|别|不要|不许|不准)走了?$/.test(rest);
    const halt = re('(别|不用|不要|不必|甭)(再)?((让|叫)(' + LIST + '|' + ALL + '|去))?(再)?(去|来|过来|过去|找|跟|等|陪|叫|回家|回去|回)').test(rest) && !/别(走|动)/.test(rest);

    // 不去了、各忙各的
    if (halt || back || /回去/.test(rest) && !home) {
      let l = told && !some ? list : G.folk.filter(p => p.order && (all || !ctx.who.length || ctx.who.includes(p.id)));
      l = l.filter(p => !skip.includes(p));
      const busy = l.filter(p => p.order);
      if (halt && (t || pl)) ctx.go = { d: t ? { t: house ? 'house' : 'who', id: t.id, name: t.name } : { t: 'spot', x: pl.x, z: pl.z, name: pl.name } };   // “让小满别去码头，让阿橘去”
      if (!busy.length && /回去/.test(rest) && told) return finish(l, { t: 'home' }, '回家了');
      if (!l.length && !told) return halt || back ? no('现在没人在听你的话做事') : null;
      for (const p of busy) G.release(p);
      env.used = env.used.concat(l); ctx.who = l.map(p => p.id); did('go', { t: 'go', ids: [] });
      return yes(busy.length ? nameAll(busy) + '忙自己的去了' : nameAll(l) + (halt ? '不去了' : '本来就在忙自己的'));
    }

    let d = null;
    if (nope || told && !target && !pl && !strong && !home && /歇|休息/.test(rest)) d = { t: 'stay', does: '歇着' };
    else if (some && /^再|^多|^又/.test(rest) && ctx.go && !strong && !pl && !target) d = ctx.go.d;   // “再叫两个人”：去的还是那里
    else if (/跟(着|上|紧)?我|随我|陪(陪|着)?我(走|逛|一会|$)/.test(rest)) d = { t: 'follow' };
    else if (target && has(first, target + '(的)?(家)?(的)?门(口|外|前)')) d = { t: 'spot', x: t.house.front[0], z: t.house.front[1], min: 1, name: t.name + '家门口' };
    else if (target) d = house ?{ t: 'house', id: t.id, name: t.name } : { t: 'who', id: t.id, name: t.name };
    else if (strong) d = { t: 'me' };
    else if (pl) d = { t: 'spot', x: pl.x, z: pl.z, name: pl.name };
    else if (home) d = { t: 'home', sleep: /睡|上床/.test(rest) };
    else if (/(树|凳|椅|桌|灯|花|石头|猫|狗|雪人|伞)子?(底?下|旁|边|那|跟前)/.test(rest) && G.made.length) { const o = pickMade(rest).l; const q = o.find(k => ctx.batch.includes(k.id)) || o[0]; if (q) d = { t: 'spot', x: q.x, z: q.z, min: q.r + 0.7, name: q.name + '旁边' }; }
    else if (weak && !ds.length) d = { t: 'me' };
    else if (ds.length && /走|去|到|站|跑|退|挪|往|朝|向/.test(rest)) {
      const n = rest.match(re('(' + NUM + ')(?:来)?(米|步)')), a = G.me.yaw + ds[0].a, l = n ? num(n[1]) * (n[2] === '步' ? 0.7 : 1) : 8;
      const p = list[0] || G.me; d = { t: 'spot', x: p.x + Math.sin(a) * l, z: p.z - Math.cos(a) * l, name: ds[0].name };
    }
    else if (/出来|出门|外面|出去|(?<!飞|跳|站|跑|唱|动|笑|坐)起来|起床|叫醒/.test(rest) && list.length) d = { t: 'out' };
    if (d && d.t === 'me' && ds.length) { d.dir = ds[0].a; d.side = ds[0].name; }
    if (act) {
      if (act[1] && (!d || d.name === act[1])) {     // 岛上本来就有人在那儿做这件事的话，就站到同一个位置去做
        const q = W.places.find(o => o.name === act[1]), job = G.folk.flatMap(p => p.plan).find(s => s.act === act[2] && far(s, q) < q.r + 6) || q;
        d = { t: 'spot', x: job.x, z: job.z, name: q.name, yaw: job.yaw };
      }
      if (!d) d = { t: 'stay' };
      d = Object.assign({}, d, { act: act[2], short: act[3] }); d.does = (d.t === 'spot' ? '在' + d.name : '') + act[3];
    }
    if (!d && /别动|别走|不要走|别跑|站住|停下|等着|等一?(会|等)|原地|待着|待在|留在|留下|歇|休息|别(干|忙)|站好|不许动|停手/.test(rest) && (told || ctx.who.length)) { d = { t: 'stay' }; if (!told) { list = ctx.who.map(i => G.folk[i - 1]); told = true; } }
    if (!d && /^(是|改成|换成|换|改|还是)*(让|叫|把)?(也|都|再|还是|照样|同样|就)*(去|来|过去|一样)了?$/.test(rest.replace(re(T0 + '|和|跟|、', 'g'), '')) && told && ctx.go) d = ctx.go.d;   // “小满也去”
    if (!d && /^(再|然后|接着)?(叫|来|让|找)/.test(rest) && some && ctx.go) d = ctx.go.d;
    if (!d) {
      if (!told) return null;
      env.lost = list;
      if (/去|来|到/.test(rest) && list.length && rest.length > 2) return no('没听出要' + nameAll(list) + '去哪');
      return null;
    }
    if (told && /^(改|换)/.test(first)) for (const i of ctx.who) if (!list.includes(G.folk[i - 1])) G.release(G.folk[i - 1]);   // “改成大壮去”：原来那个不去了
    // 没说谁去：说的是我自己
    if (!told && !(ctx.act === 'go' && /再|改|换|还是|然后|接着|他|她/.test(first) && ctx.who.length)) return quiet && d.t !== 'stay' && d.t !== 'follow' ? (/去|到|找|见|逛|回|进|往|走|想/.test(first) ? take(first, d) : null) : d.t === 'follow' || d.t === 'me' ? (ctx.who.length ? finish(ctx.who.map(i => G.folk[i - 1]), d) : no('你想叫谁？')) : no('你想让谁去？');
    if (!told) list = ctx.who.map(i => G.folk[i - 1]);
    const h = rest.match(re('(' + NUM + ')个?半?(小时|钟头)'));
    d = Object.assign({}, d, { stay: 0 });
    if (h) d.stay =Math.max(1.1, Math.min(48, num(h[1]) + (/半(小时|钟头)/.test(h[0]) && h[1] !== '半' ? 0.5 : 0)));
    if (d.t === 'out') { const put = []; for (const p of list.filter(p => !skip.includes(p))) put.push(...send([p], { t: 'spot', x: p.house.front[0], z: p.house.front[1], min: 1, name: '屋外' })); ctx.who = put.map(p => p.id); did('go', { t: 'go', ids: ctx.who }); return put.length ? yes(nameAll(put) + '出门了') : no('没有地方站'); }
    if (some) {
      const c0 = d.t === 'me' ? G.me : d.t === 'who' ? t : d.t === 'house' ? { x: t.house.cx, z: t.house.cz } : d.x === undefined ? G.me : d;
      const cost = p => far(p, c0) + (p.act === 'sleep' ? 80 : 0) + (p.order ? 500 : 0), same = p => p.order && (d.t === 'me' && p.order.me || /再|又|还|多|另/.test(first) && ctx.act === 'go' && ctx.who.includes(p.id));
      list = G.folk.filter(p => !same(p) && p !== t && !skip.includes(p) && !env.used.includes(p)).sort((a, b) => cost(a) - cost(b)).slice(0, some);   // 先叫闲着的、近的
      if (!list.length) return no('没有闲着的人了');
    }
    list = list.filter(p => !skip.includes(p) && !(d.t === 'who' && p.id === d.id));
    if (!list.length) return no('没有人要去');
    return finish(list, d, null, some && list.length < some ? some : 0);

    function finish(l, q, word, lack) {
      const put = send(l, q);
      env.used = env.used.concat(put);
      if (!put.length) return no('那儿没有地方站了');
      ctx.who = put.map(p => p.id); ctx.pair = q.t === 'who' ? ctx.who.concat(q.id) : null; ctx.go = { d: q }; did('go', { t: 'go', ids: ctx.who });
      const n = nameAll(put), near = put.length === 1 && q.t === 'me' ? Math.round(far(put[0], G.me)) : 0;
      let s = word ? n + word : q.t === 'me' ? n + (near > 6 ? '这就' : '') + (q.side ? '到你' + q.side + '来' : '过来') + (q.short || '') + (near > 6 ? '，还有 ' + near + ' 米' : '了') : q.t === 'follow' ? n + '跟着你了' : q.t === 'home' ? n + (q.sleep ? '回家睡觉了' : '回家了') : q.t === 'house' ? n + '去' + q.name + '家了' : q.t === 'who' ? n + '去找' + q.name + '了'
        : q.t === 'stay' ? n + (q.does === '歇着' ? '歇下了' : q.does ? '开始' + q.does + '了' : '就在那儿等着') : n + '去' + q.name + (q.short || '') + '了';
      if (skip.length && all) s += '，' + nameAll(skip) + '没叫';
      if (lack) return no(s + '，只有这几个闲着');
      return put.length < l.length ? no(s + '，别的站不下') : yes(s);
    }
  }

  // ================= 带我去 =================
  function spotBy(x, z, o) {                         // 给玩家找个空处
    for (let r = o.min; r <= o.max; r += 0.2) for (let i = 0; i < 20; i++) {
      const a = (o.yaw || 0) + (i % 2 ? 1 : -1) * Math.ceil(i / 2) / 20 * PI * 2, px = x + Math.sin(a) * r, pz = z - Math.cos(a) * r;
      if (!R.roomy(px, pz, 0.34) || !G.free(px, pz) || G.folk.some(p => far(p, { x: px, z: pz }) < 0.8)) continue;
      if (o.see && !R.line(x, z, px, pz, 0.04) || o.house && G.houseAt(px, pz) !== o.house) continue;
      return { x: px, z: pz };
    }
    return null;
  }
  function take(c, d) {
    const me = G.me, was = { t: 'take', x: me.x, z: me.z, yaw: me.yaw };
    let s = null, to = null, say = '', p = null;
    if (d.t === 'me') return no('你就在这儿呀');
    if (d.t === 'who') {
      p = G.folk[d.id - 1]; to = p;
      const a = p.walking ? p.yaw : p.yaw;
      s = spotBy(p.x, p.z, { min: 1.3, max: 3.6, yaw: a, see: true }) || spotBy(p.x, p.z, { min: 1, max: 3.7, yaw: a });
      say = '到' + p.name + '身边了，' + (p.walking ? '正走着呢' : '在' + p.doing.replace(/^在/, ''));
    } else if (d.t === 'house') {
      p = G.folk[d.id - 1]; to = p.home;
      s = spotBy(p.home.x, p.home.z, { min: 1.2, max: 3.8, house: p.house }) || spotBy(p.home.x, p.home.z, { min: 0.9, max: 3.9 });
      say = '到' + p.name + '家了' + (p.indoor && p.house === G.houseAt(p.x, p.z) ? '' : '，' + p.name + '不在家');
      p = null;
    } else if (d.t === 'home') return no('你在岛上还没有家，可以说去谁家');
    else if (d.x !== undefined) { to = d; s = spotBy(d.x, d.z, { min: d.min || 0, max: 9 }); say = /面|边|方/.test(d.name) && !/海边|井边|巷边|旁边/.test(d.name) ? '到了' : '到' + d.name + '了'; }
    if (!s) return no('那边没有地方站');
    G.stopFollow();
    G.put(s.x, s.z, to.x - s.x || Math.sin(me.yaw), to.z - s.z || -Math.cos(me.yaw));
    if (p && p.walking) G.startFollow(p, true);
    if (p) ctx.who = [p.id];
    did('take', was);
    return yes(say);
  }
  function takeMe(c, but, env) {
    const guide = c.match(re('^(?:让|叫)?(' + P + ')(?:来|过来)?(?:带|领|送)(?:着)?我(?=.*(?:去|到|找))'));
    if (guide) {                                     // “让小满带我去码头”：我先到，小满跟着来
      const p = W.folk(guide[1])[0], a = takeMe(c.replace(guide[0], '带我'), but, env);
      if (a && a.ok && !W.folk(c.replace(guide[0], '')).includes(p)) { send([p], { t: 'me' }); a.reply += '，' + p.name + '随后就到'; }
      return a;
    }
    const open = /(带|领|送|传送?|载|引|拉|背)(着|一?下)?我(们)?/.test(c) && !has(c, '^(让|叫|找|派|来)?' + P) || /^陪我去/.test(c) ||/把我(带|送|弄|传|放|挪|搬|移|拉|扔|变)/.test(c) || /让我(去|到|见|看|过去|找)/.test(c);
    const self = /^回到?(刚才|刚刚|原来|原地|之前)/.test(c) || /^我(们)?(也|就)?(想|要|得|打算|准备|想要)?(去|到|找|见|看|过去|逛|拜访|探望|回)/.test(c) || re('^(想|要)?(去|到)?(找|见见?|看看?|拜访|探望|去|到)' + P).test(c) || re('^我(们)?(也)?(想|要)+(去|到)?[\\uE100-\\uE11F]$|^我(们)?(想|要)*(和|跟|与|同)' + P + '(聊|说|见|玩|待|坐|呆)').test(c);
    if (!open && !self || !open && asking(c)) return null;
    if (/^送我/.test(c) && !/去|到|回/.test(c) && !W.placeIn(c)) return null;   // “送我一只猫”
    if (/去(睡|干活)|看(星星|月亮|日出|日落|夕阳|晚霞|雨)/.test(c)) return null;
    if (/回去|回到?(刚才|刚刚|原来|原地|之前)|回来/.test(c)) { const u = ctx.undo.slice().reverse().find(q => q.t === 'take'); if (!u) return no('我还没带你去过别处'); ctx.undo.splice(ctx.undo.indexOf(u), 1); G.stopFollow(); G.put(u.x, u.z, Math.sin(u.yaw), -Math.cos(u.yaw)); ctx.act = 'take'; return yes('回到刚才的地方了'); }
    if (has(c, NOBODY)) return no('没找到你说的人');
    const tail = c.replace(/^.*?我(们)?/, ''), who = W.folk(tail), pl = W.placeIn(tail);
    if (who.length) { const p = who[who.length - 1], q = tok1(p); return take(c, re(q + HOUSE).test(c) ? { t: 'house', id: p.id, name: p.name } : { t: 'who', id: p.id, name: p.name }); }
    if (pl) return take(c, { t: 'spot', x: pl.x, z: pl.z, name: pl.name });
    if (/(个|有|找)人|热闹|人多/.test(tail)) { const l = W.nearest(G.folk.filter(p => far(p, G.me) > 3), G.me.x, G.me.z); return take(c, { t: 'who', id: l[0].id, name: l[0].name }); }
    if (/树|凳|椅|花|灯|猫|狗|雪人|东西/.test(tail) && G.made.length) { const q = pickMade(tail).l[0]; if (q) return take(c, { t: 'spot', x: q.x, z: q.z, min: q.r + 1.2, name: '你的' + q.name + '旁边' }); }
    if (/我(种|放|添|摆)的/.test(c)) return no('你还没添过东西');
    if (/回家|我家/.test(c)) return take(c, { t: 'home' });
    if (/海/.test(tail)) { const q = W.places.find(o => o.name === '海边'); return take(c, { t: 'spot', x: q.x, z: q.z, name: q.name }); }
    const ds = W.dirs(tail);
    if (ds.length) { const n = c.match(re('(' + NUM + ')(米|步)')), l = n ? num(n[1]) * (n[2] === '步' ? 0.7 : 1) : 8, a = G.me.yaw + ds[0].a; return take(c, { t: 'spot', x: G.me.x + Math.sin(a) * l, z: G.me.z - Math.cos(a) * l, name: ds[0].name }); }
    if (open && /去|过去|看看|那/.test(tail)) {        // “带我过去”：去刚说到的那个人、那个地方
      if (ctx.act === 'go' && ctx.go && ctx.go.d.x !== undefined) return take(c, ctx.go.d);
      const p = ctx.who.length && G.folk[ctx.who[0] - 1];
      if (p) return take(c, { t: ctx.asked && /家|住/.test(ctx.asked) ? 'house' : 'who', id: p.id, name: p.name });
      const q = ctx.asked && W.placeIn(ctx.asked);
      if (q) return take(c, { t: 'spot', x: q.x, z: q.z, name: q.name });
    }
    return open ? no('你想去哪？可以说去找谁、去谁家') : null;
  }
  const tok1 = p => W.tok(p);

  // ================= 问 =================
  function status(p) {
    const w = W.where(p.x, p.z, p), b = W.bearing(p.x, p.z);
    if (p.walking) return p.name + (/家$|里$/.test(w) ? '在' : '走在') + w + '，' + (p.order ? '正要' : '正去') + p.doing.replace(/^正/, '') + '，' + b;
    const s = p.doing, at = s.startsWith('在') || /跟着|陪着/.test(s);
    return p.name + (at ? s + (/(在家|在你)/.test(s) ? '' : '（' + w + '）') : '在' + w + s) + '，' + b;
  }
  const asking = c => /\?|哪(?!也|都)|谁|什么|几点|几个人|多少|怎么走|多远|多久|吗$|么$|呢$|有没有|是不是|在不在|(?<=有|了|过|总共|一共)几(?:棵|个|盏)|第几|在干|不见了|找不到|还有几|会不会|是.{1,6}还是|忙不忙|听得?懂不|[了着]没(有)?$/.test(c) && !/(来|叫|找|让|派|多|再|喊).{0,2}几个人|随便|怎么(还|都|也|就)?不|怎么还没|为什么不|(种|放|来|添|弄|做)点什么|什么都|什么时候都/.test(c);
  function ask(c, but, env) {
    const l = W.folk(c), T = G.day.T, me = G.me;
    if (!asking(c)) return null;
    if (re('^(让|叫)' + '.*(去|来|回|找)').test(c) && !/\?$|吗$/.test(c)) return null;
    if (has(c, NOBODY)) return yes('现在没有这样的人');
    if (re('^那?' + P + '呢\\??$').test(c)) return null;   // “小满呢？”接着上一问（one 里答）
    if (/几点|什么时候|多久|什么时间/.test(c)) {
      if (l.length) {
        const p = l[0], q = p.plan.find(s => c.includes(s.doing)) || (/睡/.test(c) ? p.plan.filter(s => s.act === 'sleep').pop() : /吃/.test(c) ? p.plan.find(s => s.act === 'eat' && s.from > G.day.hour) || p.plan.find(s => s.act === 'eat') : /回家/.test(c) ? p.plan.find(s => s.from >= 16 && ['eat', 'cook', 'feed', 'weave', 'split'].includes(s.act)) : null);
        if (q) return yes(p.name + ' ' + W.clock(q.from) + '开始' + q.doing);
        const n = p.plan.find(s => s.from > G.day.hour) || p.plan[0];
        return yes(p.name + ' ' + W.clock(n.from) + '要去' + n.doing);
      }
      if (/天黑|黑|晚/.test(c)) { const h = ((18.7 - G.day.hour) % 24 + 24) % 24; return yes(isDark() ? '已经天黑了，现在 ' + W.clock(G.day.hour) : '再过 ' + Math.max(1, Math.round(h)) + ' 小时天黑'); }
      if (/天亮|亮|早/.test(c)) { const h = ((5.7 - G.day.hour) % 24 + 24) % 24; return yes(isDark() ? '再过 ' + Math.max(1, Math.round(h)) + ' 小时天亮' : '天已经亮了，现在 ' + W.clock(G.day.hour)); }
      if (/雨/.test(c)) return wet(c);
      return yes('现在是' + dayWord());
    }
    if (/(白天|晚上|早上|下午|上午).{0,2}还是/.test(c)) return yes((isDark() ? '是晚上' : '是白天') + '，' + W.clock(G.day.hour));
    if (/雨|天气|晴/.test(c)) return wet(c);
    function wet() {
      if (/明天/.test(c)) { const q = G.nextRain(); return yes(q && Math.floor(q.s / 24) === Math.floor(T / 24) + 1 ? '明天 ' + W.clock(q.s % 24) + '左右会下' : '明天说不准，想下雨就跟我说'); }
      const s = G.day.sky, told = s && s.e > T, on = told && s.p !== null ? s.p > 0 : G.day.rain > 0.03;
      if (on) { const e = s && s.p > 0 && s.e > T ? s.e : (G.nextRain() || { e: T + 1 }).e; return yes('正下着，大约 ' + Math.max(1, Math.round(e - T)) + ' 小时后停'); }
      const q = G.nextRain(), a = q ? Math.max(q.s, s && s.p === 0 ? s.e : 0) : 0;
      return yes(q ? '现在没下，' + (a - T < 14 ? '大约 ' + Math.max(1, Math.round(a - T)) + ' 小时后会下' : '明天才会下') : '现在没下雨');
    }
    if (/听(得|的)?(懂|见|到)/.test(c)) return yes('听得懂一些，你说说看');
    if (l.length) {
      const t = W.time(c), h = t && !t.past && !t.already && !t.add && !/住|家/.test(c) ? t.t % 24 : null;
      if (h !== null) { const p = l[0], s = p.plan.find(q => h >= q.from && h < q.to) || p.plan[0]; return yes(p.name + ' ' + W.clock(h) + '在' + W.where(s.x, s.z, p) + s.doing); }   // “小满下午干什么”
      if (/(跟|和|与)谁/.test(c)) { const p = l[0], q = G.folk.filter(o => o !== p && far(o, p) < 4); return yes(p.name + (q.length ? '跟' + nameAll(q) + '在一起' : '一个人') + '，' + W.bearing(p.x, p.z)); }
      if (re('(' + P + ')(们)?(的)?(家|屋子?|房子?)').test(c) && !/在家(吗|\?|没|不)|家(里)?.{0,2}灯/.test(c) || /住/.test(c)) return yes(l.slice(0, 2).map(p => p.name + '家在' + homePlace(p) + '，' + W.bearing(p.home.x, p.home.z)).join('；'));
      if (/在家/.test(c)) { const p = l[0], at = p.indoor && G.houseAt(p.x, p.z) === p.house; return yes(p.name + (at ? '在家，' + p.doing : '不在家，' + status(p).slice(p.name.length))); }
      if (/喜欢|觉得|多大|几岁|认识/.test(c)) return no('这个我说不上来');
      return yes(l.length <= 2 ? l.map(status).join('；') : group(l));
    }
    if (has(c, ALL) || /他们|她们/.test(c)) return yes(group(G.folk));
    function group(q) {
      const by = new Map();
      for (const p of q) { const k = (p.walking ? '走着' : p.doing); by.set(k, (by.get(k) || []).concat(p)); }
      const a = Array.from(by).sort((x, y) => y[1].length - x[1].length);
      return a.slice(0, 5).map(x => (x[1].length > 2 ? x[1].length + ' 个人' : x[1].map(p => p.name).join('和')) + (x[0] === '走着' ? '在路上' : x[0])).join('，') + (a.length > 5 ? '…' : '');
    }
    const pl = W.placeIn(c);
    if (/谁|有没有人|有人|几个人|多少人/.test(c)) {
      const d = G.folk.filter(p => c.includes(p.doing) && !p.walking);
      const verb = Array.from(new Set(G.folk.flatMap(p => p.plan.map(s => s.doing)))).find(v => c.includes(v));
      if (verb) ctx.who = d.map(p => p.id);
      if (verb) return yes(d.length ? nameAll(d) + '在' + verb : '现在没人在' + verb);
      if (/没睡|醒着|不睡/.test(c)) { const q = G.folk.filter(p => p.act !== 'sleep' || p.walking); return yes(q.length ? nameAll(q) + '醒着' : '大家都睡了'); }
      if (/睡/.test(c)) { const q = G.folk.filter(p => p.act === 'sleep' && !p.walking); return yes(q.length ? (q.length > 3 ? nameAll(q) : nameAll(q)) + '在睡觉' : '现在没人睡觉'); }
      if (pl) { const q = G.folk.filter(p => far(p, pl) < Math.max(8, pl.r)); return yes(q.length ? pl.name + '有' + (q.length > 4 ? q.length + ' 个人' : q.map(p => p.name).join('、')) : pl.name + '现在没人'); }
      const ds = W.dirs(c), n = W.nearest(G.folk, me.x, me.z).filter(p => !ds.length || Math.abs(wrap(W.off(p.x, p.z) - ds[0].a)) < 0.9);
      if (/你是谁/.test(c)) return yes('我是这座岛，你说话我都听着');
      if (/我是谁/.test(c)) return yes('你是岛上的客人');
      if (/最远/.test(c)) return yes(status(n[n.length - 1]));
      if (/几个人|多少人/.test(c) && (ds.length || /附近|旁边|身边|周围/.test(c))) { const q = n.filter(p => far(p, me) < 30); return yes((ds.length ? '你' + ds[0].name : '附近') + ' 30 米里有 ' + q.length + ' 个人' + (q.length && q.length < 4 ? '：' + nameAll(q) : '')); }
      if (/附近|旁边|身边|周围|这|最近|那|前|后|左|右|他是|她是/.test(c)) { if (n.length) ctx.who = [n[0].id]; return n.length ? yes(status(n[0])) : yes('那边没有人'); }
      if (/几个人|多少人/.test(c)) return yes('岛上住着 ' + G.folk.length + ' 个人');
      return no('这个我答不上来');
    }
    if (/第几天|几号|星期|哪天|哪一天/.test(c)) return yes('今天是第 ' + G.dayOf(T) + ' 天');
    if (/我(现在)?在哪|这是哪|这在哪|我的位置/.test(c)) return yes('你在' + W.where(me.x, me.z));
    if (pl) return yes(pl.name + W.bearing(pl.x, pl.z));
    if (/灯/.test(c)) { const q = G.lamps.filter(a => a.on).length; return yes(q ? '现在亮着 ' + q + ' 盏灯' : '灯都没亮'); }
    if (/(种|放|添|加)了|我的|多少棵|几棵|多少(树|花|东西)/.test(c)) { const { l: q, k } = pickMade(c.replace(/几棵|多少棵/, '')); return yes(q.length ? '你添了 ' + q.length + ' ' + (k ? G.madeKinds[q[0].kind].mw + k.name : '样东西') : '你还没添过' + (k ? k.name : '东西')); }
    if (/我.{0,3}说/.test(c)) { const h = G.heard[G.heard.length - 1]; return yes(h ? '你说：' + h.text.slice(0, 20) : '你还没说过话'); }
    if (/你|会什么|能做什么|怎么(玩|用)|帮助/.test(c)) return help();
    const t = W.time(c);                             // “到中午了吗”
    if (t && !t.past && !t.add) return yes((t.already ? '是，' : '还没，') + '现在 ' + W.clock(G.day.hour));
    return no('这个我答不上来');
  }
  function homePlace(p) {
    const h = p.house, f = h.front;
    const s = W.where(f[0], f[1]);
    return s === '野地里' ? h.road + '边' : s;
  }
  const help = () => yes('可以叫人、下雨、换时间、开关灯、种树，也可以问谁在哪');
  function greet(c) {
    if (/^(你|大家|您)?(们)?(好|嗨|哈喽|hello|hi|早上好|早|晚上好|中午好|下午好|晚安|再见|拜拜)$/.test(c) || /^(早上|晚上|中午|下午)好$/.test(c)) return yes(/晚安/.test(c) ? '晚安' : /再见|拜拜/.test(c) ? '下次再来' : '你好，想让岛上发生点什么？');
    if (/^(帮助|help|你会(干)?什么|能干什么|有什么用)/.test(c)) return help();
    if (/^(真?(好看|漂亮|好玩|不错|棒|厉害|美|好)|太(好|棒|美)了|很好|可以|行|好的?|ok|对|是的|嗯+|知道了|干得(好|不错)|谢了?)了?$/.test(c)) return yes('好');
    return null;
  }

  // ================= 还是算了、再来两个 =================
  function undo(c, but, env) {
    // “算了别让他来了”“别种了”：说的就是刚才那件事
    const v = c.match(/^(?:还是)?(?:(?:算了|不要了|不用了)(?=别|不)|)(?:别|不|不用|不要)(?:再)?(种|栽|放|添|摆|加|关|开|挪|换|去|叫|来|找)了?$/), kind = v && (/种|栽|放|添|摆|加/.test(v[1]) ? 'add' : /关|开/.test(v[1]) ? 'lamp' : /挪|换/.test(v[1]) ? 'add' : 'go');
    if (!(kind && kind === ctx.act) && !/^(还是)?(算了|不用了)(还是)?(别|不)/.test(c) && !/^(还是)?(就)?(算了|不用了|不要了|不必了|别了|免了|取消|撤销|撤回|撤|收回|当我没说|当没说|我?反悔了?|我?后悔了|还原|恢复(原样|原来)?|(把?它?们?都?)?(变|放|摆|种|搬|弄)回(来|去|原来的?样?子?|原样|原处)|退回去?|回到刚才那样|不对|不是|我?(搞|说|弄)错了)(了|它)?$|^(把)?刚才(的|那个|那句|说的|的话|那下|这个)*(.{0,4})(不算|算了|取消|作废|撤销|收回|撤回|别做|不要)了?$/.test(c)) return null;
    const u = ctx.undo.pop();
    if (!u) return no('没有可以取消的事');
    return back(u);
  }
  function back(u) {
    ctx.act = 'undo';
    if (u.t === 'time') return no('时间已经过去了，退不回去');
    if (u.t === 'sky') { G.backSky(u.was); return yes('好，天气照原来的来'); }
    if (u.t === 'lamp') { G.setRules(G.day.rules.filter(r => !u.ids.includes(r.id))); return yes('好，灯照原来的来'); }
    if (u.t === 'add' || u.t === 'swap') { const l = G.made.filter(m => u.ids.includes(m.id)), n = l.length, name = n ? G.madeKinds[l[0].kind].mw + l[0].name : ''; for (const m of l) G.unmake(m); if (u.t === 'swap') { restore(u.items); return yes('好，变回原来的了'); } ctx.batch = []; return n ? yes('好，刚添的 ' + n + ' ' + name + '拿走了') : no('刚添的已经不在了'); }
    if (u.t === 'drop') { const n = restore(u.items); return n === u.items.length ? yes('好，又放回来了') : no('有的地方被占了，只放回 ' + n + ' 样'); }
    if (u.t === 'go') { const l = u.ids.map(i => G.folk[i - 1]).filter(p => p && p.order); for (const p of l) G.release(p); return yes(l.length ? '好，' + nameAll(l) + '忙自己的去了' : '好，不叫了'); }
    if (u.t === 'take') { G.stopFollow(); G.put(u.x, u.z, Math.sin(u.yaw), -Math.cos(u.yaw)); return yes('好，送你回来了'); }
    return yes('好');
  }
  function restore(items) {
    let n = 0;
    for (const o of items) {
      const r = G.madeKinds[o.kind].r + 0.35;
      if (far(o, G.me) < r + 0.1 || G.folk.some(p => far(p, o) < r) || G.made.some(m => far(m, o) < 0.5)) continue;
      G.putBack(o); G.rethink(o.x, o.z, r); n++;
    }
    ctx.batch = items.map(o => o.id);
    return n;
  }
  function again(c, but, env) {
    if (/^(再|还要)?多(来|种|放)?(一?点|一?些)$/.test(c) && ctx.add && ctx.act === 'add') return add('再来两个', but, env, true);
    const more = /^(再|又|还|多|继续|也|同样|一样的)/.test(c) || /(也|再)(来|要|种|放|加|添|摆|一)/.test(c), n = count(c) || (/(来|种|放|加|添|要|摆)(个|棵|盏|把|张|只|丛|条|块|朵)/.test(c) ? 1 : null), ds = W.dirs(c);
    if (/^(再来一?(次|遍|回)|重来|再做一?(次|遍)|同样的再来.*|继续)$/.test(c)) { if (!ctx.said || env.deep) return no('还没有可以重复的事'); env.deep = true; const r = run(ctx.said, env); return r; }
    if (/太多了|少(一?点|一?些)|多了/.test(c) && ctx.batch.length) return remove('拿走一个', []);
    if (!n && !ds.length && !/^(再|多|也)?(来|种|放|加|添|要|摆|弄)(点|些|几)?$/.test(c)) return null;
    if (!more && !(ds.length && n) && !re('^(左|右|前|后|东|南|西|北)').test(c) && !(n && /^(来|要|种|放|加|添|摆)/.test(c))) return null;
    if (/盏/.test(c) && ctx.act === 'lamp' && !(ctx.add && ctx.add.kind === 'lamp')) return lamp('灯再' + (ctx.lamp.on ? '开' : '关') + c.replace(/再/, ''), [], env);
    const people = /人|位|名/.test(c) || ctx.act === 'go' && !/棵|株|盏|张|把|块|条|只/.test(c) && ctx.go;
    if (people && ctx.go) return go('再叫' + (n || 1) + '个人去', [], env) || null;
    if (ctx.add) return add(c, but, env, true);
    return null;
  }

  // ================= 拆句、挑意思 =================
  function split(s) {
    s = s.replace(/(^|，)(除了?|除开|除去)([^，]{1,18}?)(以外|之外|外)?，(?=.)/g, (m, a, b, d, e, i, all) => !a || !/都|全|所有|\uE010/.test(all.slice(0, i)) ? a + b + d + '以外' : m)
      .replace(/([^，把将])((?:除了|除开)(?![^，]*外的)[^，都]{1,14})$/, '$1，$2');   // “都关了除了码头的”：后面这截算“留着”
    s = s.replace(/(只?留(?:下|着)?[^，]{1,10})，(?=(?:其他|其它|其余|别的|剩下)的?.{0,4}(?:拿|砍|拆|清|撤|搬|关|灭|熄))/g, '$1');
    s = s.replace(/^天都?(黑|亮)了(都|，)?(?=怎么|还不|还没)/, '').replace(/(?:来|放|摆|添|加|弄|安|搬)(?:个|一)?(?:套|副)?桌椅/g, '放一张桌子，也放两把椅子');
    s = s.replace(/^(天黑|天亮|下大?雨|天晴|出太阳|天晚|雨停)了(?=[^，])(?!再|就|以后|之后|的)/, '$1了，');
    s = s.replace(/然后再?|接着再?(?!下|忙|干)|顺便|同时|并且|而且|另外|随后|完了再?|之后再?/g, '，');
    s = s.replace(/先([^，]+?)，?再(?=去|回|到|来(?!一|两|三|几|点|个)|找|过)/g, '$1，再');
    s = s.split('，').map(c => /除/.test(c) ? c : c.replace(re('([雨灯黑亮晴树花凳椅猫狗点掉停]了?|[点半]钟?|早上|晚上|中午)(?:再|就|也)?(?=(?:让|叫|把|带我|送我)(?!' + '$))', 'g'), '$1，')
      .replace(re('((?:种|放|摆|来|加|添)[^，]{0,4}?(?:' + NUM + ')' + MW + '[^，左右前后]{0,5}?)(?:再)?(?=(?:在)?(?:我)?的?(?:左|右|前|后)(?:边|面|手边?)(?:再|也)?(?:种|放|摆|来|加|添|' + NUM + '))', 'g'), '$1，')
      .replace(re('((?:种|放|摆|来|加|添|要)[^，]{0,8}?' + NUM + MW + '[^，左右前后各\\d一二两三四五六七八九十几]{1,5}?)(?:和|跟|加上?|、|还有|以及)*(?=' + NUM + '(?!棵?树?$)' + MW + '[^人小钟]{1,5}$)', 'g'), '$1，也放')).join('，');
    // “种树，三棵，在右边”“我左边，来棵柳树”：数目、方向单独一截的，并回说东西的那截
    const bits = [], sow = c => /种|栽|放|摆|来|添|加|要/.test(c) && (W.kind(c) || /(种|放|摆|来|添|加)(点|些|个)(什么|东西)/.test(c)) &&!/灯/.test(c.replace(/灯笼|路灯/, ''));
    const amount = re('^(要|来|就|共|一共)?' + NUM + MW + '(就行|就够|够)?了?$'), side = c => W.dirs(c).length && !c.replace(/(太|有点|好|挺)?(空了?|光秃秃|空荡荡|空空|空落落|冷清了?)(的|了)?|什么(都|也)没有?|没东西/g, '').replace(/(种|放|摆)?在|我|的|(?:正|左|右|前|后|东|南|西|北)+(?:手边?|边|面|侧|方)?|身边|旁边|就行/g, '');
    for (let c of s.split('，').filter(Boolean)) {
      const p = bits[bits.length - 1];
      if (p && sow(p) && (amount.test(c) && !count(p) || side(c) && !W.dirs(p).length)) bits[bits.length - 1] = p + c;
      else if (p && sow(p) && /(点|些)的$/.test(c) && c.length < 7) continue;
      else if (p && side(p) && sow(c) && !W.dirs(c).length) bits[bits.length - 1] = p + c;
      else bits.push(c);
    }
    const out = [];
    for (const c of bits) {
      const prev = out[out.length - 1];
      const people = has(c, P) && (re('^(但是?|不过|可是?|就|只有|只是|只)?(让|叫)?(' + LIST + ')(们|自己|就|可以|要|得|先)*(除外|例外|不算|留下|留着|(别|不用|不要|不必|不|甭|免)(去|来|叫|管|动|回|走|跟|过来|过去)*)(了|就行)*$').test(c) || re('^(但|但是|不过)?(别|不要|不用|不)(叫|让|带|算|管|喊)(' + LIST + ')(们|去|来|过来|了)*$').test(c) || re(P + '.*(就)?(别|不用|不要|甭)(叫|去|来|管)?了$').test(c) && !/来|去/.test(c.replace(/(别|不用|不要|甭)(叫|去|来|管)?了$/, '')));
      const things = /(留着|留下|别关|不要关|不关|不用关|别动|不要动|不动|亮着|开着|别开|不用开|除外|不算|别拿|别砍)(了|就行|就好)*$/.test(c) || /^(只|就|但)?留(下|着)?.+$/.test(c);
      const spare = c.match(/^(?:除了?|除开|除去)(.+?)(以外|之外|外)?$/);
      if (prev && spare && !/都|全|别的|其他/.test(c)) { prev.but.push(spare[1]); continue; }
      if (prev && (people && (has(prev.c, ALL + '|' + OTH) || has(prev.c, P) || prev.but.length) || things && !has(c, '^(让|叫)') && /灯|关|开|灭|亮|拿|砍|拆|清|撤|搬/.test(prev.c))) prev.but.push(c); else out.push({ c, but: [] });
    }
    return out;
  }
  const RULES = [greet, undo, takeMe, ask, move, remove, add, lamp, again, rain, go, time];
  // 有些话先当成叫人：说了谁、又说了去来回
  const calls = c => has(c, P + '|' + ALL + '|' + OTH) && /去|来|回|到|找|跟|陪|躲|避|淋|睡|集合|别动|散/.test(c) && !/把.{0,10}灯|灯.{0,4}(关|开|灭|亮)|(关|开|熄).{0,8}灯/.test(c) && !has(c, '(?:种|放|摆|栽|搭|堆)(?:.{0,3})(?:' + NUM + ')' + MW) && !re('(种|栽)(树|花|上)').test(c);
  function one(c, but, env) {
    c = c.replace(re('^(过来|回来|来|回家|出来)(' + LIST + ')$'), '$2$1');   // “过来小满”
    if (/^都(过来|来|去|回|到|别动|散|跳|集合|站|睡)/.test(c) && !env.carry.length && !env.used.length) c = (ctx.act === 'go' && ctx.who.length > 1 ? ctx.who.map(i => W.tok(G.folk[i - 1])).join('') : ALL) + c;
    // 他、她说的是上一句的人
    if (/他俩|她俩|他们|她们|两个人都|俩人/.test(c) && ctx.who.length) c = c.replace(/他俩|她俩|他们(俩|两个?)?|她们(俩|两个?)?|两个人(?=都)|俩人/g, (ctx.pair && ctx.who.length === 1 ? ctx.pair : ctx.who).map(i => W.tok(G.folk[i - 1])).join(''));
    if (/他|她/.test(c) && ctx.who.length) c = c.replace(/其他|其她/g, '其余').replace(/他|她/g, W.tok(G.folk[ctx.who[ctx.who.length - 1] - 1]));
    if (env.more && /^(有点|实在)?(太|有点)?(多|密|挤|乱|吵|安静|冷清|无聊|热|冷|累|困)(了|死了)?$/.test(c)) return yes('');   // “太多了，拿掉两棵”：要做的在后一句
    if (env.last === 'undo' && (/回(来|去)|原样/.test(c) && !has(c, T0) || /忙(去|自己的)?$/.test(c))) return yes('');
    but = but.map(W.place);
    if (env.more && !has(env.next, T0) && has(c, '^(让|叫|把)?(' + LIST + '|' + ALL + ')(都|先)*(别|不要|不用)(再|老|总)*(在|待|呆|留|忙|干|玩|睡)')) { env.carry = has(c, ALL) ? G.folk.slice() : W.folk(c); return yes(''); }   // “叫大壮别在码头了，来我这儿”
    //“码头上的人”“谁在码头谁就过来”：这会儿在那儿的人
    const there = q => { const o = W.placeIn(q), l = G.folk.filter(p => far(p, o) < Math.max(8, o.r)); return l.length ? l.map(W.tok).join('') : NOBODY; };
    const f = W.place(c).replace(re('谁在[\\uE100-\\uE11F]的?，?谁(?:都|就)?', 'g'), there).replace(re('在?[\\uE100-\\uE11F](?:上|里|那|边|附近|旁边)*的(?:那|这)?(?:' + NUM + ')?(?:个|位|些)?(?:人|家伙)们?', 'g'), there), order = calls(f) && !asking(f) ? [undo, takeMe, go, ...RULES] : RULES;
    for (const r of order) {
      const a = r(f, but, env);
      if (!a) continue;
      if (r === ask) { const l = W.folk(f); if (l.length) ctx.who = l.map(p => p.id); ctx.asked = f; }
      env.last = ctx.act;
      return a;
    }
    const l = W.folk(f);
    if (l.length && ctx.go && ctx.act === 'go' && (has(f, '^(还有|再加上?|加上|也(叫|让|带)上?)' + LIST + '$') || has(f, '^' + LIST + '也(是|算上)?$'))) return go(l.map(W.tok).join('') + '也去', [], env);   // “还有阿橘”
    // “那小满呢”“小满”：接着上面问的
    if (l.length && f.replace(re(P + '|那|呢|\\?|的|和|、|人', 'g'), '').length === 0) {
      if (env.more) { env.carry = l; return yes(''); }
      ctx.who = l.map(p => p.id);
      return yes(ctx.asked && /家|住/.test(ctx.asked) ? l[0].name + '家在' + homePlace(l[0]) + '，' + W.bearing(l[0].home.x, l[0].home.z) : status(l[0]));
    }
    // “叫沈掌柜别看店了，来陪我”：前半句说的是谁，后半句才是要做的
    if (env.more && (l.length && has(f, '^(让|叫|把)?' + LIST + '(别|不要|不用|先别|停)') || has(f, '^' + ALL + '$'))) { env.carry = l.length ? l : G.folk.slice(); return yes(''); }
    if (l.length) { env.lost = l; ctx.who = l.map(p => p.id); }
    return null;
  }
  function run(s, env) {
    const parts = split(W.people(s)), out = [], lost = [];
    parts.forEach((q, i) => {
      env.more = parts.length > 1 && i < parts.length - 1;
      env.next = env.more ? parts[i + 1].c : '';
      const a = one(q.c, q.but, env);
      if (a) { if (a.reply) out.push(a); } else lost.push(q.c);
    });
    if (!out.length) return null;
    const miss = lost.find(c => re('^(让|叫|把|带|再)|' + P + '.*(去|来|回)|种|拿').test(c) && c.length > 2 && !/别挡|别碰|小心/.test(c));
    const l = out.map(a => a.reply).filter((v, i, a) => a.indexOf(v) === i).slice(0, 4);
    if (miss) return no(l.join('，') + '，后面那句没听懂');
    return { ok: out.every(a => a.ok), reply: l.join('，') };
  }
  // “天黑以后把灯都打开”：记下来，到时候再做
  const WHEN = '(?:今晚|今天|明天|明早|明晚|后天|第二天)?(?:早上|上午|中午|下午|傍晚|晚上|半夜|凌晨)?(?:' + NUM + '点(?:半|钟)?)?';
  function later(s) {
    let m = s.match(/^(等到?|到了?)?([^，]{1,12}?)(以后|之后|的时候|时候|了，?再|了，?就|再|后|就)，?([^，].*)$/);
    const q = s.match(re('^(' + WHEN + ')，?((?:让|叫|把|下|来|带|关|开|种|放|给|别|不要|都|所有|大家|' + '[\\u4e00-\\u9fa5]{2,3}(?:去|来|回)).+)$'));
    if (q && q[1] && !asking(q[2]) && !/^来了?$/.test(q[2])) m = [s, '', q[1], '', q[2]];
    if (!m || m[4].length < 2 || /^(说|讲)$/.test(m[4]) || /[\uE000-\uE011]/.test(W.people(m[2]))) return null;
    if (/^(刚|然|以|最|身|背)/.test(m[2]) || /我|让|叫|把|灯|雨|树/.test(m[2])) return null;
    const t = W.time(m[2]);
    if (!t || t.past || t.rest.replace(/[到过等的了时间在快进天再又]/g, '')) return null;
    if (t.already) return run(m[4], fresh());
    ctx.later.push({ T: t.t, s: m[4] });
    if (ctx.later.length > 10) ctx.later.shift();
    return yes('记下了，到' + W.clock(t.t % 24) + '就办');
  }
  const fresh = () => ({ used: [], carry: [], last: '', lost: [], more: false });
  const TRY = ['叫小满过来', '在我左边种两棵桃树', '下场雨', '天黑吧', '带我去找鱼伯', '把灯都关了', '白先生在干什么'];
  function think(raw) {
    const s = W.clean(raw);
    if (/^[哈呵嘿嘻啊呀哦噢嗯~！!。.，, ]+$/.test(raw)) return yes('嗯，我听着呢');
    if (!s.replace(/[，?]/g, '')) return no('没听清，再说一遍？');
    const env = fresh(), r = later(s) || run(s, env);
    if (r) { if (r.ok && !['undo', ''].includes(ctx.act) && !env.deep) ctx.said = s; return r.reply ? r : yes('好'); }
    if (env.lost.length) return no(nameAll(env.lost) + '不会这个，可以让人去哪、找谁、回家');
    return no('没听懂，试试说“' + TRY[G.heard.length % TRY.length] + '”');
  }
  G.think = think;

  // ================= 输入框和回答 =================
  const box = document.getElementById('ask'), input = box.querySelector('input'), reply = document.getElementById('reply'), button = document.getElementById('talk');
  let hide = 0, back1 = -1;
  function show(text, said, ms) {
    reply.children[0].textContent = said; reply.children[1].textContent = text;
    reply.classList.add('on'); clearTimeout(hide); hide = setTimeout(() => reply.classList.remove('on'), ms);
  }
  function open() {
    G.letGo(); G.talking = true; back1 = -1; input.value = '';
    input.placeholder = '想说什么都行，比如：' + TRY[(G.heard.length + 1) % TRY.length];
    box.classList.add('on'); input.focus();
  }
  function close() { G.talking = false; box.classList.remove('on'); input.blur(); }
  G.hear = function (text) {
    G.advance();
    if (G.follow.short) G.stopFollow();              // 又有新的话了，就站在这里说，不再被带着走
    let r;
    try { r = think(text); } catch (e) { console.warn(e); r = no('没听懂，换个说法试试'); }
    G.heard.push({ text, ok: r.ok, reply: r.reply });
    show(r.reply, '“' + text + '”', 9000);
    G.relight(); G.remember(true);
    if (r.ok) G.chime();
    return r;
  };
  G.dueWords = function () {                         // 到点了，做说好的事
    const i = ctx.later.findIndex(q => G.day.T >= q.T);
    if (i < 0) return;
    const q = ctx.later.splice(i, 1)[0], r = run(q.s, fresh());
    if (r) { show(r.reply, '到时候了', 9000); G.remember(true); }
  };
  window.addEventListener('keydown', e => {
    if (e.isComposing || e.keyCode === 229) return;  // 正在用输入法选字
    if (e.key === 'Enter') {
      if (e.repeat) { e.preventDefault(); return; }
      e.preventDefault();
      if (!G.talking) { G.begin(); open(); return; }
      const text = input.value.trim();
      close();
      if (text) G.hear(text);
    } else if (G.talking && e.key === 'Escape') { e.preventDefault(); close(); } else if (G.talking && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && G.heard.length) {   // 翻以前说过的话
      e.preventDefault();
      back1 = Math.max(-1, Math.min(G.heard.length - 1, back1 + (e.key === 'ArrowUp' ? 1 : -1)));
      input.value = back1 < 0 ? '' : G.heard[G.heard.length - 1 - back1].text;
    }
    if (G.talking && document.activeElement !== input) input.focus();
  }, true);
  document.getElementById('view').addEventListener('mousedown', () => { if (G.talking) close(); });
  button.addEventListener('mousedown', e => e.preventDefault());
  button.addEventListener('click', () => {
    if (!G.talking) { open(); return; }
    const text = input.value.trim(); close(); if (text) G.hear(text);
  });
})();
