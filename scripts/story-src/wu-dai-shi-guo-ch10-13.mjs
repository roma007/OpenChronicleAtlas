// 五代十国 · 第 10—13 章（959—979）

export const ch10 = {
  id: "c10",
  title: { zh: "第十一章 柴荣北伐与陈桥兵变（959—961）", en: "Chapter 11: Chai Rong’s Northern Campaign and the Chenqiao Mutiny (959–961)" },
  music: "audio/music/wd-10.m4a",
  segments: [
    {
      id: "c10s1",
      atlasTime: "0959-04-01",
      lines: [
        { t: "公元九五九年，柴荣率军北伐辽国，意图收复燕云。", event: "zhou-northern-expedition-959" },
        { t: "后周军连克瓦桥、益津、淤口三关，辽军不战而退，关南尽归后周。", event: "zhou-kaideng-959" },
        { t: "就在北伐顺利推进时，柴荣突然病倒。", event: "zhou-kaideng-959" },
        { t: "他只得班师回汴，北伐的成果未能继续扩大。", event: "zhou-kaideng-959" },
      ],
    },
    {
      id: "c10s2",
      atlasTime: "0959-06-19",
      lines: [
        { t: "公元九五九年六月，柴荣病逝，年仅三十九岁。", event: "chenqiao-planning-959" },
        { t: "七岁的幼帝柴宗训继位，孤儿寡母，兵权落于殿前都点检赵匡胤之手。", event: "chenqiao-planning-959" },
        { t: "主少国疑，后周的最高权力出现真空。", event: "chenqiao-planning-959" },
      ],
    },
    {
      id: "c10s3",
      atlasTime: "0960-02-03",
      preview: true,
      lines: [
        { t: "公元九六零年正月，赵匡胤率军北上抵御辽兵，行至陈桥驿。", event: "chenqiao-mutiny-960" },
        { t: "部下将黄袍披在他身上，拥立他为帝，史称黄袍加身。", event: "song-yellow-robe" },
        { t: "赵匡胤回师汴州，后周恭帝禅让，北宋建立。", event: "song-yellow-robe", bind: "chenqiao-planning-959" },
        { t: "关于兵变是否出于赵匡胤授意，史书另有异说，通行说法是部下拥立。", event: "song-yellow-robe" },
      ],
    },
    {
      id: "c10s4",
      atlasTime: "0960-07-01",
      lines: [
        { t: "公元九六零年，宰相赵普献先南后北、先易后难统一方略。", event: "song-zhao-pu-strategy" },
        { t: "公元九六一年，北宋确立枢密院掌兵、中书门下掌政的二府制。", event: "song-bingquan" },
        { t: "同年，按通行说法，赵匡胤设晚宴解除将领兵权，加强中央集权。", event: "song-cafang-harmony" },
        { t: "这些安排防止了唐末藩镇割据的重演，也为统一战争准备了条件。", event: "song-cafang-harmony" },
      ],
    },
  ],
};

export const ch11 = {
  id: "c11",
  title: { zh: "第十二章 北宋先南后北：荆湖与后蜀（963—965）", en: "Chapter 12: South First: Jinghu and the Later Shu (963–965)" },
  music: "audio/music/wd-11.m4a",
  segments: [
    {
      id: "c11s1",
      atlasTime: "0963-02-01",
      lines: [
        { t: "公元九六三年，北宋以讨伐张文表为名，借道荆南。", event: "song-feigned-invasion-963" },
        { t: "荆南高继冲主动纳土，宋军兵不血刃取得江陵。", event: "song-jiangling-jingnan" },
        { t: "宋军随即南下，平定湖南，执武平主周保权。", event: "song-chu-ma-changsha" },
        { t: "荆南与湖南入手，北宋打开了南方的通道。", event: "song-chu-ma-changsha" },
      ],
    },
    {
      id: "c11s2",
      atlasTime: "0965-02-14",
      lines: [
        { t: "公元九六五年，北宋命王全斌、崔彦进率军从北路入蜀，刘光义从东路夹击。", event: "song-destroyed-hou-shu-965" },
        { t: "两路宋军进展迅速，后蜀军队难以抵挡。", event: "song-destroyed-hou-shu-965" },
        { t: "后蜀后主孟昶出降，被俘至汴州，次年病逝。", event: "song-hou-shu-mengchang", bind: "song-zhao-pu-strategy" },
        { t: "后蜀灭亡，北宋取得四川，南方诸国更加孤立。", event: "song-destroyed-hou-shu-965" },
      ],
    },
    {
      id: "c11s3",
      atlasTime: "0965-03-01",
      lines: [
        { t: "后蜀立国三十余年，孟昶前期勤政，后期渐趋奢靡。", event: "song-destroyed-hou-shu-965" },
        { t: "后蜀灭亡，北宋取得四川，南方诸国更加孤立。", event: "song-destroyed-hou-shu-965" },
        { t: "四川的财富与险要，使北宋更坚定了统一南方的决心。", event: "song-destroyed-hou-shu-965" },
      ],
    },
  ],
};

export const ch12 = {
  id: "c12",
  title: { zh: "第十三章 灭南汉与南唐（970—975）", en: "Chapter 13: The Conquest of Southern Han and Southern Tang (970–975)" },
  music: "audio/music/wd-12.m4a",
  segments: [
    {
      id: "c12s1",
      atlasTime: "0970-03-01",
      lines: [
        { t: "公元九七零年，北宋命潘美率军南下，水陆并进攻打南汉。", event: "song-destroyed-nan-han-970" },
        { t: "宋军攻破广州，南汉后主出降，被封为恩赦侯。", event: "song-nan-han-tongguan" },
        { t: "南汉据岭南五十余年，至此归入北宋。", event: "song-destroyed-nan-han-970" },
      ],
    },
    {
      id: "c12s2",
      atlasTime: "0974-11-01",
      lines: [
        { t: "公元九七四年，北宋在采石矶架设长江浮桥，大军渡江直逼金陵。", event: "song-nan-tang-pontoon" },
        { t: "曹彬为帅，水陆两路合围金陵，李煜坚守一年。", event: "song-cao-bin-jinling" },
        { t: "南唐的长江防线未能挡住宋军。", event: "song-nan-tang-pontoon" },
      ],
    },
    {
      id: "c12s3",
      atlasTime: "0975-11-27",
      preview: true,
      lines: [
        { t: "公元九七五年十一月，金陵城破，李煜肉袒出降。", event: "song-caobin-jinling-breach" },
        { t: "南唐灭亡，李煜被俘至汴州，北宋封他为违命侯。", event: "song-destroyed-nan-tang-975", bind: "song-liyu-bianzhou" },
        { t: "三年后，他因唱《虞美人》为宋太宗毒杀。", event: "song-liyu-bianzhou" },
        { t: "春花秋月何时了，成为南唐词学最后的绝唱。", event: "song-liyu-bianzhou" },
      ],
    },
    {
      id: "c12s4",
      atlasTime: "0975-12-01",
      lines: [
        { t: "李煜在汴州的囚居生活中，写下了许多追忆故国的词章。", event: "song-liyu-bianzhou" },
        { t: "他的词风由早年的绮丽转为沉痛，境界为之一变。", event: "song-liyu-bianzhou" },
        { t: "南唐虽亡，其词学与文脉却影响了北宋一代。", event: "song-liyu-bianzhou" },
      ],
    },
  ],
};

export const ch13 = {
  id: "c13",
  title: { zh: "第十四章 吴越纳土与北汉灭亡（978—979）", en: "Chapter 14: Wuyue’s Submission and the Fall of Northern Han (978–979)" },
  music: "audio/music/wd-13.m4a",
  segments: [
    {
      id: "c13s1",
      atlasTime: "0978-05-01",
      lines: [
        { t: "南唐灭亡后，吴越国王钱俶见大势已去。", event: "wu-yue-surrenders-978" },
        { t: "公元九七八年，钱俶纳土归宋，两浙兵不血刃实现和平统一。", event: "song-wuyue-qianshu" },
        { t: "同年，清源军节度使陈洪进纳土，泉、漳二州归宋。", event: "chen-hongjin-978" },
        { t: "南方割据至此基本结束，北宋的目光转向北方。", event: "chen-hongjin-978" },
      ],
    },
    {
      id: "c13s2",
      atlasTime: "0979-06-03",
      preview: true,
      lines: [
        { t: "公元九七九年，宋太宗赵光义亲征太原，攻打北汉。", event: "song-destroyed-bei-han-979" },
        { t: "宋军先击败辽国援军，随后攻破太原城。", event: "song-beihan-taiyuan" },
        { t: "北汉末帝刘继元出降，五代十国至此终结。", event: "song-destroyed-bei-han-979" },
        { t: "从公元九零七年朱温建后梁算起，分裂局面延续了七十余年。", event: "song-destroyed-bei-han-979" },
      ],
    },
    {
      id: "c13s3",
      atlasTime: "0979-07-01",
      lines: [
        { t: "灭北汉后，赵光义乘胜北伐辽国，意图收复燕云。", event: "song-liao-gaolianghe" },
        { t: "宋军在高梁河惨败，赵光义乘驴车南逃。", event: "song-liao-gaolianghe" },
        { t: "此后二十五年，宋辽维持对峙，北宋未能收复燕云。", event: "song-liao-gaolianghe" },
      ],
    },
    {
      id: "c13s4",
      atlasTime: "0979-07-01",
      lines: [
        { t: "五代十国七十余年的分裂，至此告一段落。", event: "song-liao-gaolianghe" },
        { t: "中原五次易代，南方诸国先后归宋，统一成为大势。", event: "song-liao-gaolianghe" },
        { t: "但燕云十六州仍在辽国手中，宋辽对峙的局面长期延续。", event: "song-liao-gaolianghe", bind: "jin-xiongzhou-cession-936" },
        { t: "这段分裂与重组的经历，为北宋的制度与边防留下了深刻印记。", event: "song-liao-gaolianghe" },
      ],
    },
  ],
};
