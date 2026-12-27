'use strict';
// 认字：把随口说的话收拾干净，认出里面的人、地方、东西、数目、方向、时间。这里只认，不做事（做事在 say.js）。
// 认出来的人换成一个记号字（\uE000 加第几号），地方换成 \uE100 加第几个，后面的规则就不用管名字有多长。
(function () {
  const G = window.G, W = G.words = {}, PI = Math.PI;
  const NUM = W.NUM = '(?:\\d+(?:\\.\\d+)?|[零一二两三四五六七八九十百]+|好几|几|俩|仨|半)';
  const MW = W.MW = '(?:棵|颗|株|个|盏|张|把|块|只|条|朵|丛|口|座|堆|束|盆|件|根|段|头|匹|排|片|圈|些|对|样|种|栋|间|辆|架|艘|台|杯|碗|座|幅|面|窝|串|位|名)';
  const P = W.P = '[\\uE000-\\uE009]', ALL = W.ALL = '\uE010', OTH = W.OTH = '\uE011', NOBODY = W.NOBODY = '\uE012';
  const re = W.re = (s, f) => new RegExp(s, f);

  // ================= 数目 =================
  W.num = function (s) {
    if (/^\d/.test(s)) return parseFloat(s);
    const fix = { 好几: 4, 几: 3, 俩: 2, 仨: 3, 半: 0.5 };
    if (fix[s]) return fix[s];
    const d = '零一二三四五六七八九';
    if (/^[一二两三四五六七八九]{2}$/.test(s)) s = s[0];   // “三四棵”算三棵
    let sum = 0, cur = 0;
    for (const c of s) {
      if (c === '十') { sum += (cur || 1) * 10; cur = 0; } else if (c === '百') { sum += (cur || 1) * 100; cur = 0; } else cur = c === '两' ? 2 : d.indexOf(c);
    }
    return sum + cur;
  };
  // 话里“几棵、几个”的数目，没说就是 null
  W.count = function (c, mw) {
    const m = c.match(re('(' + NUM + ')(?:来)?(?:大|小)?(' + (mw || MW) + ')(?!小时|钟头|时辰)'));
    if (!m) return null;
    const n = W.num(m[1]);
    if (m[1] === '一' && /些/.test(m[2])) return 3;
    if (m[1] === '一' && m[2] === '对') return 2;
    if (m[1] === '一' && m[2] === '排') return 4;
    if (m[1] === '一' && m[2] === '片') return 6;
    if (m[1] === '一' && m[2] === '圈') return 6;
    return m[2] === '对' ? n * 2 : m[2] === '排' ? n * 4 : Math.max(1, Math.round(n));
  };

  // ================= 收拾干净 =================
  const OLD = '讓让燈灯關关開开樹树來来過过帶带邊边個个兩两這这裡里裏里點点嗎吗麼么幾几時时間间誰谁種种給给別别還还從从對对沒没樣样麥麦魚鱼壯壮師师傅傅櫃柜滿满東东後后裝装張张條条隻只盞盏塊块號号聽听說说話话為为開开紅红黃黄藍蓝綠绿貓猫雞鸡頭头門门見见現现離离遠远陣阵會会歲岁鐘钟陽阳陰阴晝昼夢梦風风雲云';
  const modern = {}; for (let i = 0; i < OLD.length; i += 2) modern[OLD[i]] = OLD[i + 1];
  W.clean = function (raw) {
    let s = Array.from(raw).map(c => modern[c] || c).join('').replace(/[\uFF01-\uFF5E]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[\uE000-\uF8FF]/g, '').toLowerCase();
    s = s.replace(/(\d{1,2})\s*:\s*(\d\d)/g, '$1点$2分').replace(/["'“”‘’「」『』()《》【】~*#@]/g, '').replace(/\?+/g, '?，').replace(/[!。;:,，…\n]+|\.(?!\d)|\.\.+/g, '，').replace(/\s+/g, '');
    s = s.replace(/(跟|和|像)(刚才|刚刚|之前|前面|那个|那棵|这个|这棵)的?(那个|那棵)?(一样|同样)的?/g, '同样的').replace(/(^|，)[喂嘿嗨哎诶欸]+(?=，|$)/g, '$1').replace(/[啊呀啦哦噢喔呗咯哟欸诶嘞唉哎嗯呃哈吧]/g, '').replace(/(?<!干)嘛/g, '').replace(/(?<=[这那哪点会块边头伴玩圈份事活猫狗花鸟鱼])儿(?!子|童)/g, '');
    s = s.replace(/你们|诸位/g, '大家');
    // 客气话和问句样子的请求
    s = s.replace(/能不能|可不可以|能否|可否|可以不可以|行不行|好不好|可以吗|行吗|好吗|成吗|行不$|好不$|要不要|方不方便/g, '¿');
    s = s.split('，').map(c => {
      if (/¿/.test(c)) return c.replace(/[¿?]|吗(?=\??$)/g, '');
      if (/(能|可以|愿意|肯|你会)/.test(c) && /(吗|么)\??$/.test(c) && !/什么|怎么/.test(c)) return c.replace(/(你|您)?(能|可以|愿意|肯|会)/, '').replace(/(吗|么)\??$/, '');
      return c;
    }).join('，');
    s = s.replace(/麻烦(你|您)?|劳驾|拜托(你|您)?|谢谢(你|您)?|多谢|辛苦(你|您)?了?|请问|帮个忙|帮帮我|帮我|替我|为我|给我|请(?!客)/g, '');
    s = s.replace(/我(想|要|希望|觉得|觉得应该|想要)?(?=让|叫|把)/g, '').replace(/(^|，)(你|您)(?!是|能|会|叫什么|好|在|家|的)/g, '$1').replace(/要不然?|不如|干脆|那就|那么(?=.)|(^|，)那(?=让|叫|把|就|再|来|去)/g, '$1');
    s = s.replace(/赶紧|赶快|马上|立刻|立马|尽快|快点|快快|现在就|顺手|麻溜|稍微|其实|好像|应该|干脆|直接|统一/g, '').replace(/一下(?!午)子?|一起|一块(?=去|来|回|到|走|过)|一同|一道|一直/g, '');
    s = s.replace(/全都|统统|通通|一律|全部(?!的?人)|全给|所有的?(?=灯|树|凳|椅|花|东西)/g, '都');
    s = s.replace(/啥/g, '什么').replace(/(干|做|搞|弄|忙)(嘛|吗(?=$|，|\?|呢)|些?什么)/g, '干什么').replace(/咋/g, '怎么').replace(/瞅瞅?|瞧瞧?/g, '看').replace(/招呼|喊|唤/g, '叫').replace(/派|命令|吩咐|通知|提醒|安排/g, '让');
    s = s.replace(/什么地方|何处|哪(里|边|块|个地方|个位置)/g, '哪').replace(/这(里|边|块(?!石))/g, '这').replace(/那(里|边|块(?!石))/g, '那').replace(/放东西/g, '放样东西');
    // “身后偏左的地方”就是左后方
    s = s.replace(/(?:正|身|背)?(前|后)(?:面|边|方)?(?:偏|靠|往)(左|右)(?:边|面|手边?)?(?:一?点|一?些)?/g, '$2$1方');
    return s.replace(/，+/g, '，').replace(/^，|，$/g, '');
  };

  // ================= 人 =================
  const ALIAS = {
    阿橘: '阿橘|阿桔|阿菊|啊橘|橘子姐|橘姐|卖橘子的|卖水?果子?的', 麦婶: '麦婶婶?|麦大婶|麦阿姨|卖饼的|大婶|婶婶|婶子', 沈掌柜: '沈掌柜的?|沈老板|老沈|掌柜的?|老板|开店的',
    鱼伯: '鱼伯伯?|渔伯伯?|老鱼|渔夫|渔翁|打鱼的|大伯|伯伯', 大壮: '大壮|大状|阿壮|壮壮|壮哥', 田叔: '田叔叔?|老田|田大叔|种田的|种地的|农夫|大叔|叔叔', 云师傅: '云师傅|云师父|老云|师傅|师父|和尚|大师',
    白先生: '白先生|老白|小白|先生|书生|画家', 竹生: '竹生|竹升|阿竹|小竹|竹匠', 小满: '小满|小曼|满满|小孩子?|孩子|小朋友|小姑娘|小丫头|丫头|小家伙'
  };
  const tok = p => String.fromCharCode(0xE000 + p.id - 1), toks = l => l.map(tok).join('');
  W.tok = tok;
  W.folk = s => Array.from(s).filter(c => c >= '\uE000' && c <= '\uE009').map(c => G.folk[c.charCodeAt(0) - 0xE000]).filter((p, i, a) => p && a.indexOf(p) === i);
  const names = G.folk.flatMap(p => (ALIAS[p.name] || p.name).split('|').map(a => [a, p])).sort((a, b) => b[0].length - a[0].length);
  const doings = Array.from(new Set(G.folk.flatMap(p => p.plan.map(s => s.doing)))).join('|');
  const near = (l, x, z) => l.slice().sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
  W.nearest = near;
  const women = ['阿橘', '麦婶', '小满'];
  W.people = function (s) {
    const me = G.me;
    for (const [a, p] of names) s = s.replace(re(a, 'g'), tok(p));
    // “正在钓鱼的那个人”“睡觉的人”
    s = s.replace(re('(?:正在|在|正)?(' + doings + ')的(?!地方|时候|' + P + ')(?:那|这)?(?:' + NUM + ')?(?:个|位|些)?(?:人|家伙|老人|女人|男人)?们?', 'g'), (m, d) => {
      let l = G.folk.filter(p => p.doing.includes(d));
      if (!l.length) { l = G.folk.filter(p => p.plan.some(q => q.doing === d)); if (l.length !== 1) l = []; }
      return l.length ? toks(l) : NOBODY;
    });
    s = s.replace(re('(?:离我)?最近的(?:那|这)?(' + NUM + ')?(?:个|位)?(?:人|村民|邻居|家伙)', 'g'), (m, n) => toks(near(G.folk, me.x, me.z).slice(0, n ? W.num(n) : 1)));
    s = s.replace(re('(?<![头场桥井塔街亭摊巷林树口店边])(?:我|我的)?(左边|右边|前面|后面|旁边|身边|附近|周围|面前|眼前|跟前|这)的?(那|这)?(' + NUM + ')?(个|位|些)?的?(?:人|家伙|村民)们?(?!去|来|多)', 'g'), (m, d, one, n, g) => {
      const a = W.dirs('我' + d)[0];
      let l = near(G.folk, me.x, me.z).filter(p => Math.hypot(p.x - me.x, p.z - me.z) < 22);
      if (a) l = l.filter(p => Math.abs(W.off(p.x, p.z) - a.a - PI * 2 * Math.round((W.off(p.x, p.z) - a.a) / PI / 2)) < 0.9);
      if (n) l = l.slice(0, W.num(n)); else if (g && g !== '些') l = l.slice(0, 1);
      return l.length ? toks(l) : NOBODY;
    });
    s = s.replace(re('(' + P + ')\\1+', 'g'), '$1');
    // “小满和麦婶以外的人”
    s = s.replace(re('(?:除了?|除开|除去)?((?:' + P + '(?:和|跟|与|、|还有)?)+)(?:以外|之外)的?(?:所有|其他|其它|其余|别的)*的?人们?', 'g'), '除了$1以外' + ALL);
    s = s.replace(re('[那这](?:个|位)(?=' + P + ')', 'g'), '').replace(/谁(?=都|也)/g, ALL).replace(re('给(' + P + ')(送|带|拿|端|捎)', 'g'), '找$1$2');
    s = s.replace(/其他人|其它人|其余的?人?(?!灯|树)|剩下的?人|别人|别的人|旁人|另外的人/g, OTH);
    s = s.replace(/所有的?人|全部的?人|全体(人员)?|大家伙|大伙|大家|每个人|每一个人|人人|各位|乡亲们?|(全岛|全村|岛上|村里|全镇|镇上)的?(所有|全部)?的?(人|村民|居民)们?|村民们?|居民们?|岛民们?|所有村民|(?<=把|让|叫)人(?=都)/g, ALL).replace(re(ALL + '(们|都来)?' + ALL, 'g'), ALL);
    s = s.replace(/(女的|女人|姑娘|女生|女士)们?/g, toks(G.folk.filter(p => women.includes(p.name)))).replace(/(男的|男人|男生|小伙子|小伙)们?/g, toks(G.folk.filter(p => !women.includes(p.name))));
    s = s.replace(/(老人家?|老头|老爷爷|爷爷)们?/g, toks(G.folk.filter(p => p.name === '鱼伯'))).replace(/大人们?/g, toks(G.folk.filter(p => p.name !== '小满')));
    // “跟谁说……”就是让谁……
    return s.replace(re('(?:跟|和|对|给|告诉)((?:' + P + '|' + ALL + ')+)(?:说|讲)?(?:一声)?，?(?:叫|让)?(?:他们?|她们?)?(?=.{0,2}(?:去|来|回|过来|别|到))', 'g'), (m, l) => /说|讲|告诉/.test(m) ? '让' + l : m);
  };

  // ================= 地方 =================
  // [名字, 怎么说, x, z, 多大一片, 是不是一片（人站中间就行）]
  const shop = G.folk[2].plan.find(s => s.act === 'shop') || G.folk[2].plan[0];
  const PLACES = W.places = [
    ['大树下', '(?:山顶上?的?)?(?:大银杏树?|大树|老树|古树|神树|银杏树)(?:底下|下面|下边|下|旁边|边上|边|那|跟前)?|山顶上?|山上|山头|(?:上|爬|登)山(?!顶|头|上)|山里', 0, -66.3, 15],
    ['钟亭', '钟亭|钟楼|大钟(?:那|旁边|边上|下)?|敲钟的?地方', 0, -106.6, 9], ['月洞门', '月洞门|月亮门|圆门|月门', 0, -50, 5],
    ['码头', '码头(?:上|边|那)?|港口|渡口|海港|大船(?:那|边|旁边)?|船边', 0, 88, 26], ['井边', '(?:水井|打水的地方|井)(?:那|边上|旁边|边|台)?', 7.6, 14, 4],
    ['果摊', '(?:水?果|橘子)?摊(?:子|位)?(?:那|边|旁边|前)?', -5.6, 11.6, 4], ['广场', '广场(?:上|中间|中央|那)?|草坪(?:上|那)?', 0, 18, 13],
    ['牌坊', '牌坊(?:下|底下|下面|那)?|门楼|村口', 0, 76, 5], ['南街', '南街(?:上|那)?|大街(?:上)?|街上|集市|市场', 0, 62, 13],
    ['东桥', '东(?:边的?|面的?)?桥(?:上|头|那)?', 55, 40, 7], ['西桥', '西(?:边的?|面的?)?桥(?:上|头|那)?', -55, 40, 7], ['石桥', '(?:大|小)?石?拱?桥(?:上|头|边|那)?', 0, 40, 7],
    ['水巷边', '水巷(?:边|旁边|那)?|河边上?|河岸|水边|小河(?:边|那)', 9.5, 33.8, 6], ['田里', '稻田(?:里|边|那)?|田(?:里|边|间|地里?|埂上?)|地里|庄稼地', -82, 7.6, 17],
    ['竹林', '竹林(?:里|边|那)?', -77.5, -37.5, 18], ['海边', '海亭|海边(?:的?亭子)?上?|看海的?地方|亭子(?:里|那)?|凉亭|海滩|沙滩', 83, -4, 9], ['塔下', '(?:宝|高|石)?塔(?:下面|底下|下|边|旁边|里|那)?', 58, -70.6, 12],
    ['店门口', '(?:杂货|小)?店(?:铺)?(?:里|门口|那)|铺子(?:里|那)?|商店', shop.spot ? (G.houseAt(shop.x, shop.z) || { front: [shop.x, shop.z] }).front[0] : shop.x, (G.houseAt(shop.x, shop.z) || { front: [shop.x, shop.z] }).front[1], 5]
  ].map((p, i) => ({ i, name: p[0], re: re(p[1], 'g'), x: p[2], z: p[3], r: p[4] }));
  // “种一棵大树”里的大树是东西，“去大树那”才是地方
  W.place = s => {
    for (const p of PLACES) s = s.replace(p.re, (m, i, all) => p.i === 0 && /[树杏]$/.test(m) && /(种|栽|棵|颗|株|添|加|要|来|成|把|些|点|个|几)$/.test(all.slice(0, i)) ? m : String.fromCharCode(0xE100 + p.i));
    return s;
  };
  W.placeIn = s => { const m = s.match(/[\uE100-\uE11F]/g); return m ? PLACES[m[m.length - 1].charCodeAt(0) - 0xE100] : null; };
  // 这个位置怎么称呼
  W.where = function (x, z, self) {
    const h = G.houseAt(x, z);
    if (h) {
      const o = G.folk.find(p => p.house === h);
      return o ? (o === self ? '自己家' : o.name + '家') : self && self.act === 'shop' ? '自己店里' : '一间屋里';
    }
    let best = null, d = 1;
    for (const p of PLACES) { const q = Math.hypot(p.x - x, (p.name === '码头' ? Math.max(82, Math.min(112, z)) : p.z) - z) / p.r; if (q < d) { d = q; best = p; } }
    if (best) return best.name;
    let road = null, e = 14;
    for (const r of G.roads) for (let i = 0; i < r.line.length; i += 4) { const q = Math.hypot(r.line[i].x - x, r.line[i].z - z); if (q < e) { e = q; road = r; } }
    return road ? road.name + '边' : '野地里';
  };

  // ================= 方向：0 是说话的人脸朝的前方，往右转为正 =================
  const REL = { 前: 0, 右前: PI / 4, 右: PI / 2, 右后: PI * 0.75, 后: PI, 左后: -PI * 0.75, 左: -PI / 2, 左前: -PI / 4 };
  const SKY = { 北: 0, 东北: PI / 4, 东: PI / 2, 东南: PI * 0.75, 南: PI, 西南: -PI * 0.75, 西: -PI / 2, 西北: -PI / 4 };
  const DIR = '左右两[边侧旁]|左右|两[边侧旁]|前后|(?:左前|右前|左后|右后)(?:方|边|面|侧)?|(?:东南|东北|西南|西北)(?:方向?|边|面|侧|角)?|[左右](?:手边?|边|面|侧|方)?|正?[前后](?:头|面|边|方)|正前|(?<=我|我的|往|朝|向|在|从|靠)[前后](?!来|悔|天)|眼前|面前|跟前|对面|背后|身后|身前|屁股后面|[东南西北](?:边|面|侧|方|头)|(?<=往|朝|向|靠|正)[东南西北]';
  // 话里的方向，照出现的先后：{ a 角度, name, i 在第几个字, end }
  W.dirs = function (c) {
    const out = [], add = (k, i, end, sky) => out.push({ a: sky ? SKY[k] - G.me.yaw : REL[k], name: k.length > 1 || sky ? k + (sky ? '边' : '方') : k + (k === '前' || k === '后' ? '面' : '边'), i, end });
    for (const m of c.matchAll(re(DIR, 'g'))) {
      const s = m[0], i = m.index, e = i + s.length;
      if (/^(左右|两)/.test(s)) { add('左', i, e); add('右', i, e); } else if (s === '前后') { add('前', i, e); add('后', i, e); }
      else if (/^(眼前|面前|跟前|对面|身前|正前)/.test(s)) add('前', i, e); else if (/^(背后|身后|屁)/.test(s)) add('后', i, e);
      else { const k = s.match(/^(左前|右前|左后|右后|东南|东北|西南|西北)/) || s.match(/[左右前后东南西北]/); add(k[0], i, e, /[东南西北]/.test(k[0])); }
    }
    return out;
  };
  // 那个位置在我的什么方向（弧度）、怎么说
  W.off = (x, z) => { const a = Math.atan2(x - G.me.x, -(z - G.me.z)) - G.me.yaw; return a - PI * 2 * Math.round(a / (PI * 2)); };
  W.bearing = function (x, z) {
    const d = Math.hypot(x - G.me.x, z - G.me.z);
    if (d < 2.5) return '就在你身边';
    const k = Math.round(W.off(x, z) / (PI / 4)), n = ['前方', '右前方', '右边', '右后方', '身后', '左后方', '左边', '左前方'][(k + 8) % 8];
    return '在你' + n + ' ' + Math.round(d) + ' 米';
  };

  // ================= 东西 =================
  const TREE = { 桃: '桃树', 樱: '樱花树', 梅: '梅树', 桂: '桂花树', 枫: '红枫', 柿: '柿子树', 银杏: '银杏', 松: '松树', 柳: '柳树', 苹果: '苹果树', 橘: '橘子树', 橙: '橘子树', 柠檬: '橘子树', 枇杷: '橘子树', 梨: '梨树', 李: '梨树', 杏: '梨树', 石榴: '石榴树', 枣: '石榴树', 荔枝: '石榴树', 果: '苹果树' };
  const THINGS = [
    ['snowman', '雪人', '雪人'], ['scare', '稻草人', '稻草人|草人'], ['hay', '草垛', '草垛|草堆|稻草堆?'], ['bench', '长凳', '长(?:木|石)?[椅凳]子?|石[凳椅]子?|条凳|座位|坐的(?:地方|东西)?'], ['chair', '椅子', '小?椅子?|靠椅'],
    ['stool', '凳子', '小?(?:板|木)?凳子?|马扎'], ['table', '桌子', '小?(?:石|木|茶|饭)?桌子?|茶几'], ['lamp', '灯笼', '灯笼'], ['lamp', '路灯', '路灯|石灯|小?灯'], ['umbrella', '大伞', '(?:遮|太)?阳?伞'], ['rock', '石头', '大?石头|石块|假山'],
    ['jar', '水缸', '水?缸|坛子|罐子'], ['crate', '箱子', '木?箱子?|货箱'], ['fence', '篱笆', '篱笆|栅栏|围栏'], ['cat', '小猫', '小?(?:花|橘|黑|白)?猫咪?'], ['dog', '小狗', '小?(?:黄|黑|白|大)?狗狗?'], ['rabbit', '兔子', '小?(?:白)?兔子?'], ['hen', '鸡', '小?(?:母|公)?鸡'],
    ['flower', '花', '(?:小|野|鲜|菊|荷|兰|牡丹|玫瑰|月季|百合|向日葵|[红黄白紫粉蓝橙]色?的?)?花(?:丛|盆|草)?|牡丹|玫瑰|月季|百合|向日葵|郁金香']
  ];
  W.kind = function (c) {
    let m = c.match(/(桃|樱|梅|桂|枫|柿|银杏|松|柳|苹果|橘|橙|柠檬|枇杷|梨|李|杏|石榴|枣|荔枝|果)(子|花|叶)?树|(桃|樱|梅|桂)花|(红枫|枫叶?|银杏|松柏|杨?柳)(?!树)/);
    const size = /巨大|特别大|很大|超大|最大/.test(c) ? 1.45 : /大|高/.test(c) ? 1.25 : /小/.test(c) ? 0.75 : 1;
    if (m) {
      const k = m[1] || m[3] || (m[4].match(/枫|银杏|松|柳/) || [])[0], sort = TREE[k];
      return { kind: 'tree', sort, name: m[1] && !TREE[m[1]].startsWith(m[1]) && m[1] !== '枫' ? m[1] + (m[2] === '子' ? '子' : '') + '树' : sort, size, i: m.index, len: m[0].length };
    }
    m = c.match(/竹子|竹(?!林|生)/);
    if (m) return { kind: 'tree', sort: '竹子', name: '竹子', size, i: m.index, len: m[0].length };
    m = c.match(/(樟|槐|榕|杨|梧桐|椰子?|芒果|圣诞)?(树苗|树林|树木|树)/);
    if (m) return { kind: 'tree', sort: m[1] === '圣诞' ? '松树' : '树', name: m[1] ? m[1] + '树' : '树', size: m[2] === '树苗' ? 0.75 : size, many: m[2] === '树林', any: !m[1], i: m.index, len: m[0].length };
    for (const [kind, name, s] of THINGS) {
      m = c.match(re(s));
      if (!m) continue;
      const col = kind === 'flower' || kind === 'umbrella' ? (c.match(/红|黄|白|紫|粉|蓝|橙/) || [''])[0] : '';
      const own = kind === 'flower' && (m[0].match(/菊花|荷花|兰花|牡丹|玫瑰|月季|百合|向日葵|郁金香|野花/) || [])[0];
      return { kind, sort: '', name: own || (kind === 'flower' && col ? col + '花' : name), size: 1, color: col || { 向日葵: '黄', 菊花: '黄', 玫瑰: '红', 百合: '白' }[own] || '', i: m.index, len: m[0].length };
    }
    return null;
  };

  // ================= 时间 =================
  // [怎么说, 就是几点, 这会儿已经算是了吗（从、到）, 说几点时算下午还是上午]
  const PART = [['凌晨', 3, 2, 5, 'am'], ['半夜|深夜|午夜|三更', 0, 23, 27, 'night'], ['天亮|日出|太阳(?:出来|升起来?)|天明|破晓', 6.5, 6.2, 17.5, 'am'], ['清早|清晨|早晨|早上|一早|大早|早(?=' + NUM + '点)|(?<=明|今)早', 7, 6, 9.5, 'am'],
    ['上午', 9.5, 9, 11.5, 'am'], ['中午|正午|晌午', 12, 11.5, 13.2, 'noon'], ['下午|午后', 15, 13.5, 17.5, 'pm'], ['傍晚|黄昏|日落|落日|夕阳|晚霞|太阳(?:下山|落山|落下去?|下去)', 17.8, 17.3, 18.8, 'pm'],
    ['天黑|入夜|夜晚|夜里|晚上|(?<=今|明)晚|天(?:都|怎么|什么时候)?(?:还没|还不|快点?|才|会|要|能|变|弄|调|得|给我)*黑|黑夜|夜(?:色|幕|景)|星星|月亮|星空', 20, 18.9, 29, 'pm'], ['白天', 10, 6.5, 17.3, 'am'], ['天(?:都|怎么|什么时候)?(?:还没|还不|快点?|才|会|要|能|变|弄|调|得|给我)*亮', 6.5, 6.2, 17.5, 'am']];
  // 返回 { t 到哪一刻（总小时数）, add 过几小时, already 已经是了, past 想倒回去, word, rest 去掉时间后剩下的字 }；没说时间就是 null
  W.time = function (c) {
    const T = G.day.T, now = G.day.hour, day0 = Math.floor(T / 24) * 24;
    if (/昨天|昨晚|前天|倒回|倒退|倒流|往回|退回|过去的时间|从前|时间.{0,3}(倒|退)/.test(c)) return { past: true, rest: '' };
    let m = c.match(re('(' + NUM + ')(?:个)?(半)?(?:多)?(小时|钟头|时辰|分钟|刻钟|天|日|晚上|夜)(半)?(以后|之后|后|过去)?'));
    if (m && !/第$/.test(c.slice(0, m.index)) && m[3] !== '日' && !(m[1] === '半' && /夜|晚/.test(m[3]))) {
      let h = W.num(m[1]);
      if (m[1] === '半' && m[3] === '天') h = 0.25;
      if (m[2] || m[4]) h += 0.5;
      h *= { 小时: 1, 钟头: 1, 时辰: 2, 分钟: 1 / 60, 刻钟: 0.25, 天: 24, 晚上: 24, 夜: 24 }[m[3]];
      return { t: T + h, add: h, rest: c.slice(0, m.index) + c.slice(m.index + m[0].length) };
    }
    m = c.match(/(过|等|快进|跳过?).{0,2}(一会|一阵|片刻|会)/);
    if (m) return { t: T + 1, add: 1, rest: c.replace(m[0], '') };
    let off = null, rest = c, part = null, hour = null;
    m = rest.match(/大?后天|明天?(?=早|晚|上午|中午|下午|[，]|$|的|天|凌|傍|清|再|就|到|\d|[一二两三四五六七八九十])|第二天|次日|今天?(?=早|晚|上午|中午|下午|夜|凌|傍)/);
    if (m) { off = /大后天/.test(m[0]) ? 3 : /后天/.test(m[0]) ? 2 : /今/.test(m[0]) ? 0 : 1; rest = rest.replace(/大?后天|明天|第二天|次日|今天/, '').replace(/([明今])(?=早|晚)/, '$1'); }
    for (const p of PART) { const q = rest.match(re(p[0])); if (q) { part = p; rest = rest.replace(q[0], ''); break; } }
    rest = rest.replace(/^[明今]/, '');
    m = rest.match(re('(' + NUM + ')点(?:(半)|(钟|整)|(一刻|三刻)|(' + NUM + ')分?)?'));
    if (m && !(m[1] === '一' && !m[2] && !m[3] && !m[4] && !m[5] && !part && !/到|调|拨/.test(c)) && !/^(几|好几|半|俩|仨)$/.test(m[1])) {
      hour = W.num(m[1]) + (m[2] ? 0.5 : m[4] === '一刻' ? 0.25 : m[4] ? 0.75 : m[5] ? W.num(m[5]) / 60 : 0);
      rest = rest.replace(m[0], '');
      if (hour > 24.01) return null;
    }
    if (part === null && hour === null && off === null) return null;
    let h;
    if (hour !== null) {
      h = hour;
      if (part && h < 12 && (part[4] === 'pm' || part[4] === 'noon' && h < 6)) h += part[1] === 20 && h < 5 ? 24 : 12;
      if (part && part[4] === 'night' && h >= 8 && h < 12) h += 12;
      if (part && h === 12 && (part[4] === 'night' || part[1] === 20)) h = 24;
      if (!part && off === null && h <= 12) { const a = ((h - now) % 24 + 24) % 24, b = ((h + 12 - now) % 24 + 24) % 24; h = a < 0.03 ? h : b < 0.03 || b < a ? h + 12 : h; }
    } else if (part) {
      h = part[1];
      if (!off && (now >= part[2] && now < part[3] || now + 24 >= part[2] && now + 24 < part[3])) return { t: T, already: true, word: part[0].split('|')[0], rest };
    } else h = off === 0 ? now : 7;
    let t = day0 + h;
    if (off) t = day0 + 24 * off + h % 24 + (h >= 24 ? 24 : 0);
    else while (t <= T + 0.02) t += 24;
    if (t - T > 23.97 && t - T < 24.03 && !off && hour !== null) return { t: T, already: true, word: '', rest };
    return { t, rest };
  };
  W.clock = function (h) { let m = Math.round(h % 24 * 60); const a = Math.floor(m / 60) % 24; m %= 60; return a + ' 点' + (m ? (m === 30 ? '半' : ' ' + m + ' 分') : ''); };
})();
