// 长征微纪录片（竖屏）分集定义。
//
// 旁白直接复用 data/atlases/long-march/stories 里已逐条核对、并已配好地图镜头的
// 讲解段（云健音色）。这样画面、地图日期推进、字幕时间戳天然一致，不需要重新对轴。
//
// 每集只做三件事：加一个冷开场钩子、按幕合并段落、加片尾与下一集钩子。
// 文案口径见 docs/plans/2026-12-14-长征微纪录片-短剧化推广-plan.md。
//
// 分集原则：单集控制在 45–85 秒（竖屏完播率的甜区），
// 因此一段 35–40 秒的讲解不再硬凑三段，宁可多分一集。

export const SERIES = {
  id: 'long-march-docu',
  atlasId: 'long-march',
  title: '长征 · 地图上的两年',
  brand: '史迹时空',
  // 竖屏成片：1080×1920；片头 3.6s，片尾 4.4s，段间用 1.6s「日期幕」过渡。
  titleSeconds: 3.6,
  endSeconds: 4.4,
  segmentGap: 1.6,
  // 地图镜头整体退 0.5 级，给竖屏留一点呼吸；按 route 边界 fit 的段不受影响。
  zoomOffset: 0.5,
  // 纪录片配色：去掉橙色高速与 POI，整张地图接近宣纸，路线像朱笔勾出来。
  mapStyle: 'amap://styles/whitesmoke',
};

export const EPISODES = [
  {
    id: 'ep01',
    no: 1,
    title: '出发',
    slug: '01-出发',
    kicker: '第一集',
    hook: ['1934 年 10 月，江西于都。', '一支队伍在夜里渡河。'],
    subtitle: '1934.10—12 · 于都—湘江',
    segments: ['s02', 's03'],
    musicKey: 'd',
    next: { no: '02', title: '转兵', line: '湘江之后，中央红军往哪里走？' },
    cover: {
      title: '1934，于都',
      sub: '长征 · 地图上的两年',
      hook: '一支队伍在夜里渡河<br/>这一走，就是整整一年',
    },
  },
  {
    id: 'ep02',
    no: 2,
    title: '转兵',
    slug: '02-转兵',
    kicker: '第二集',
    hook: ['湘江之后，红军要选一个方向。', '下一步，往哪里走？'],
    subtitle: '1934.12—1935.1 · 通道—乌江',
    segments: ['s04', 's05'],
    musicKey: 'c',
    // 抖音版：删掉结尾「这是长征以来第一个较大的胜利」这句战果评价，避免触发审核口径。
    douyinTailCuts: { s05: 31800 },
    next: { no: '03', title: '遵义', line: '1935 年 1 月，遵义城里的一场会议。' },
    cover: {
      title: '转兵贵州',
      sub: '1934.12 — 1935.1',
      hook: '通道、黎平、猴场<br/>三次会议，改了一个方向',
    },
  },
  {
    id: 'ep03',
    no: 3,
    title: '遵义',
    slug: '03-遵义',
    kicker: '第三集',
    hook: ['1935 年 1 月，贵州遵义。', '一场政治局扩大会议。'],
    subtitle: '1935.1 · 遵义—土城',
    segments: ['s06', 's07'],
    musicKey: 'e',
    next: { no: '04', title: '赤水', line: '同一条河，走了四次。' },
    cover: {
      title: '遵义',
      sub: '1935.1',
      hook: '会议之后，红军准备北渡长江<br/>土城一战，计划改变',
    },
  },
  {
    id: 'ep04',
    no: 4,
    title: '赤水',
    slug: '04-赤水',
    kicker: '第四集',
    hook: ['一渡，二渡，三渡，四渡。', '同一条河，走了四次。'],
    subtitle: '1935.2—3 · 娄山关—赤水',
    segments: ['s09', 's11'],
    musicKey: 'g',
    // 抖音版：删掉结尾「是长征以来最大的一次胜利」的评价句。
    douyinTailCuts: { s09: 27750 },
    next: { no: '05', title: '金沙江', line: '六条木船，三十七名船工。' },
    cover: {
      title: '四渡赤水',
      sub: '1935.2 — 1935.3',
      hook: '娄山关、遵义、茅台<br/>在川黔滇边境来回穿插',
    },
  },
  {
    id: 'ep05',
    no: 5,
    title: '金沙江',
    slug: '05-金沙江',
    kicker: '第五集',
    hook: ['六条木船，三十七名船工。', '七天七夜，渡过金沙江。'],
    subtitle: '1935.4—5 · 贵阳—皎平渡',
    segments: ['s12b', 's13'],
    musicKey: 'd',
    next: { no: '06', title: '大渡河', line: '十三根铁索，二十二名勇士。' },
    cover: {
      title: '巧渡金沙江',
      sub: '1935.5 · 皎平渡',
      hook: '六条木船，三十七名船工<br/>七天七夜',
    },
  },
  {
    id: 'ep06',
    no: 6,
    title: '大渡河',
    slug: '06-大渡河',
    kicker: '第六集',
    hook: ['十三根铁索，二十二名勇士。', '桥板，已经被抽走。'],
    subtitle: '1935.5 · 安顺场—泸定桥',
    segments: ['s15', 's16'],
    musicKey: 'c',
    next: { no: '07', title: '雪山', line: '海拔四千多米的第一座大雪山。' },
    cover: {
      title: '飞夺泸定桥',
      sub: '1935.5.29',
      hook: '一昼夜二百四十里<br/>十三根铁索',
    },
  },
  {
    id: 'ep07',
    no: 7,
    title: '雪山',
    slug: '07-雪山',
    kicker: '第七集',
    hook: ['海拔四千多米。', '翻过去，是懋功达维。'],
    subtitle: '1935.6 · 夹金山—两河口',
    segments: ['s17', 's18'],
    musicKey: 'g',
    next: { no: '08', title: '草地', line: '沼泽、暴雨、饥饿。' },
    cover: {
      title: '翻越夹金山',
      sub: '1935.6',
      hook: '空气稀薄，天气说变就变<br/>翻过去，是懋功',
    },
  },
  {
    id: 'ep08',
    no: 8,
    title: '草地',
    slug: '08-草地',
    kicker: '第八集',
    hook: ['沼泽、暴雨、饥饿。', '走出草地，还有一道天险。'],
    subtitle: '1935.8—9 · 毛儿盖—腊子口',
    segments: ['s19', 's20'],
    musicKey: 'e',
    next: { no: '09', title: '落脚', line: '一张报纸，改了落脚点。' },
    cover: {
      title: '草地与腊子口',
      sub: '1935.8 — 1935.9',
      hook: '毛儿盖、松潘草地<br/>然后是天险腊子口',
    },
  },
  {
    id: 'ep09',
    no: 9,
    title: '落脚',
    slug: '09-落脚',
    kicker: '第九集',
    hook: ['一张报纸，改变了落脚点。', '1935 年 10 月，吴起镇。'],
    subtitle: '1935.9—10 · 哈达铺—吴起镇',
    segments: ['s21', 's22'],
    musicKey: 'c',
    next: { no: '10', title: '会师', line: '1936 年 10 月，会宁、将台堡。' },
    cover: {
      title: '落脚陕北',
      sub: '1935.10 · 吴起镇',
      hook: '哈达铺的一张报纸<br/>把落脚点指向陕北',
    },
  },
  {
    id: 'ep10',
    no: 10,
    title: '会师',
    slug: '10-会师',
    kicker: '第十集',
    hook: ['1936 年 10 月，会宁、将台堡。', '三大主力，在这里会合。'],
    subtitle: '1936.10 · 会宁—将台堡',
    segments: ['s24a', 's24b'],
    musicKey: 'g',
    next: { no: '', title: '全系列完', line: '地图上的两年，走完了。' },
    cover: {
      title: '三大主力会师',
      sub: '1936.10 · 会宁—将台堡',
      hook: '从于都到会宁<br/>地图上的两年',
    },
  },
];

export function findEpisode(id) {
  const episode = EPISODES.find((item) => item.id === id || item.slug === id);
  if (!episode) {
    throw new Error(`未知分集：${id}。可选：${EPISODES.map((e) => e.id).join(', ')}`);
  }
  return episode;
}
