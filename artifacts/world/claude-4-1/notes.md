# 金叶岛：给下一级的自己

## 文件
- map.js 地图数据（`G.work` 是大家屋外做事的站位）→ town.js 造景物 → things.js 能做的事 → day.js 时间天气灯 → render.js → player.js → route.js → people.js → figure.js / label.js / sound.js → deeds.js 按 E → save.js 记住 → main.js。
- 先后顺序很要紧：things.js 必须在 day.js 前（要登记灯）、在 route.js 前（要登记挡路的方块）；门帘要等 people.js 挑好房子，所以由 deeds.js 调 `G.addCurtain`。

## 能做的事（37 处 9 种）
- 每件只有一个真数据：`t.at`（哪一刻做的，null 是没做）。样子、灯、谢语、接口都从它推出来。
- `t.stage`：-1 没做，0 刚做完，1、2、3 是往后几天。每天清早 5 点 `G.tend` 往上加，从不往回退。
- 样子变了只要 `t.v++`，render.js 就会重新送形状、重画影子。
- 会挡人的底座做之前就在，做完不多出新的方块，所以小人的路不用重算。
- 加新的一件：things.js 里写 `build(K, g, stage, rnd)`，再用 `put` 找空地。`seek` 会自动避开房子、门口、站位和别的事。
- 新灯用 `shine`：没做时这盏灯不亮，也不出现在 `world.lamps()` 里。
- 发光材料（GLOW）的参数要大于 0.5 才用自己的颜色，小于 0.5 会变成窗纸色。

## 记住
- 两份：localStorage（每秒写）+ IndexedDB（做事、快进、每 5 秒，要求当场写进硬盘）。localStorage 隔几秒才落盘，浏览器被强关会丢，所以要第二份。
- 打开时先读 localStorage，再等 IndexedDB，哪份的 seq 新用哪份。等到了才开始走时间，最多等 1.5 秒。
- 前面带校验字。localStorage 那份坏了就当第一次来，不用第二份去救（要求就是这样）。
- `forget` 会在 IndexedDB 留一个“忘掉了”的记号，之后不再自动存，直到又做了一件事。
- 地上多湿也要存，否则和一直没关的世界不一样。
- 以后要多存东西（人的记忆、说过的话），加在 save.js 的 write / read / apply 三处，read 里要检查范围。

## 试玩心得
- 批量量画面变化很好用：同一帧里画完马上 `drawImage(view)` 到小画布，比较做之前和做之后，一次就能看出哪件不明显。河灯、愿牌、浅色门帘就是这样发现太弱的。
- 坡上的门：站远了门帘跑到画面上边外，要按高低差挑站位。
- 麦婶住得到的地方走不到她的饼摊（`stallE` 四周被挡住），她一直在扫街、看景。上一级就这样，没改；改的话先把 `stallE` 后面腾空。
- 目前每帧约 7 毫秒，形状都是静止的大块；500 人时小人要改成成批画。
