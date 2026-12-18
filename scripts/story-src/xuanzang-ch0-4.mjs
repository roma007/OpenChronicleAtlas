// 丝绸之路：玄奘西行 · 序章至第五章（629—631）

export const ch0 = {
  id: "c0",
  title: { zh: "序章 长安出发与河西走廊", en: "Prologue: From Chang’an to the Hexi Corridor" },
  music: "audio/music/xz-00.m4a",
  segments: [
    {
      id: "c0s1",
      atlasTime: "0629-08-01",
      preview: true,
      lines: [
        { t: "贞观三年秋，玄奘从长安出发，踏上西行求法之路。", event: "changan-629-08", zoom: 5.2, lng: 107.5, lat: 35.2, toDate: "0629-09-01" },
        { t: "他沿丝绸之路南道西行，先到秦州，再赴兰州。", event: "qinzhou-629-09" },
        { t: "在兰州，他渡过黄河，继续向河西走廊前进。", event: "lanzhou-629-10" },
        { t: "此时的唐朝初定，边禁尚严，玄奘只能以普通行旅身份悄然西去。", event: "lanzhou-629-10", date: "0629-10-01" },
        { t: "这条通往西域的道路，此后十七年将反复出现在他的旅程与记忆中。", event: "lanzhou-629-10", date: "0629-10-01" },
      ],
    },
    {
      id: "c0s2",
      atlasTime: "0629-11-01",
      lines: [
        { t: "继续西行，玄奘来到河西重镇凉州。", event: "liangzhou-629-11", zoom: 6.0, lng: 101.0, lat: 38.5 },
        { t: "凉州是丝绸之路东段的重要都会，商旅与僧侣往来不绝。", event: "liangzhou-629-11", date: "0629-11-01" },
        { t: "他在凉州停留讲经，随后又向西北前往瓜州。", event: "liangzhou-629-11", date: "0629-11-01", toDate: "0629-12-01" },
        { t: "瓜州是唐代河西通往西域的要冲，玄奘在此准备出关。", event: "guazhou-629-12", zoom: 6.8, lng: 95.78, lat: 40.52 },
        { t: "从瓜州往西，绿洲渐少，戈壁与荒漠开始占据前路。", event: "guazhou-629-12", date: "0629-12-01" },
      ],
    },
    {
      id: "c0s3",
      atlasTime: "0630-01-01",
      lines: [
        { t: "贞观四年初，玄奘来到玉门关附近，准备偷渡出关。", event: "yumen-630-01", zoom: 7.2, lng: 93.0, lat: 40.5 },
        { t: "玉门关是唐朝西境的重要关隘，过关需要官府凭证。", event: "yumen-630-01", date: "0630-01-01" },
        { t: "在向导帮助下，玄奘绕过玉门关，进入莫贺延碛。", event: "yumen-630-01", date: "0630-01-01" },
        { t: "出关之后，前路只剩下茫茫戈壁，东归的门也已经关闭。", event: "yumen-630-01", date: "0630-01-01" },
      ],
    },
  ],
};

export const ch1 = {
  id: "c1",
  title: { zh: "第一章 莫贺延碛与高昌", en: "Chapter 1: The Mohe Desert and Gaochang" },
  music: "audio/music/xz-01.m4a",
  segments: [
    {
      id: "c1s1",
      atlasTime: "0630-01-10",
      preview: true,
      lines: [
        { t: "贞观四年初，玄奘偷渡玉门关后进入莫贺延碛。", event: "mohe-630-01", zoom: 6.6, lng: 93.3, lat: 41.6 },
        { t: "途中他失手打翻水囊，又迷失道路，五天四夜滴水未进，几乎渴死。", event: "mohe-630-01", date: "0630-01-10" },
        { t: "绝望之中，他默念观音名号，发誓宁可就西而死，岂归东而生。", event: "mohe-630-01", date: "0630-01-10" },
        { t: "最终，识途老马把他引到野马泉，玄奘得以生还。", event: "mohe-630-01", date: "0630-01-10" },
        { t: "这段经历，成为西行途中最惊险的生死考验之一。", event: "mohe-630-01", date: "0630-01-10" },
      ],
    },
    {
      id: "c1s2",
      atlasTime: "0630-01-20",
      lines: [
        { t: "走出莫贺延碛后，玄奘抵达伊吾，也就是今天的哈密。", event: "yiwu-630-01", zoom: 6.2, lng: 91.3, lat: 42.9 },
        { t: "当地玉佛寺的汉僧听说故乡来人，衣服来不及整理便抱泣相迎。", event: "yiwu-630-01", date: "0630-01-20" },
        { t: "高昌王麴文泰闻讯，立即遣使携马匹前来迎接。", event: "yiwu-630-01", date: "0630-01-20", bind: "gaochang-630-02" },
        { t: "他盛情邀请玄奘西行高昌，玄奘由此踏上新的行程。", event: "yiwu-630-01", date: "0630-01-20", bind: "gaochang-630-02" },
      ],
    },
    {
      id: "c1s3",
      atlasTime: "0630-02-01",
      lines: [
        { t: "玄奘抵达高昌，受到高昌王麴文泰的隆重接待。", event: "gaochang-630-02", zoom: 7.2, lng: 89.2, lat: 42.9 },
        { t: "麴文泰敬重玄奘的学识与志向，与他结为兄弟。", event: "gaochang-630-02", date: "0630-02-01" },
        { t: "高昌王为玄奘提供人马、物资与书信，助他继续西行。", event: "gaochang-630-02", date: "0630-02-01" },
        { t: "在高昌的支持下，玄奘的西行之路获得了重要保障。", event: "gaochang-630-02", date: "0630-02-01" },
      ],
    },
  ],
};

export const ch2 = {
  id: "c2",
  title: { zh: "第二章 西域北道与凌山", en: "Chapter 2: The Northern Route and the Bedel Pass" },
  music: "audio/music/xz-02.m4a",
  segments: [
    {
      id: "c2s1",
      atlasTime: "0630-04-01",
      lines: [
        { t: "离开高昌后，玄奘经焉耆进入塔里木盆地北道。", event: "yanqi-630-04", bind: "gaochang-630-02", zoom: 6.6, lng: 87.8, lat: 42.4 },
        { t: "焉耆是西域古国，地处天山南麓，绿洲与商道在此交汇。", event: "yanqi-630-04", date: "0630-04-01" },
        { t: "继续西行，他来到龟兹，也就是今天的库车一带。", event: "kucha-630-06" },
        { t: "玄奘在龟兹停留，观察当地佛教与音乐，随后准备翻越凌山。", event: "kucha-630-06", date: "0630-06-01", bind: "lingshan-630-08" },
        { t: "龟兹佛教兴盛，乐舞名闻西域，给他留下深刻印象。", event: "kucha-630-06", date: "0630-06-01" },
      ],
    },
    {
      id: "c2s2",
      atlasTime: "0630-08-01",
      lines: [
        { t: "离开龟兹后，玄奘一行向西北行进，翻越凌山。", event: "lingshan-630-08", bind: "kucha-630-06", zoom: 6.8, lng: 81.6, lat: 42.1 },
        { t: "凌山即今天的别迭里山口，山高雪深，道路险峻。", event: "lingshan-630-08", date: "0630-08-01" },
        { t: "翻越天山之后，他们进入中亚草原。", event: "lingshan-630-08", date: "0630-08-01" },
        { t: "高山冰雪与严寒，让这支西行队伍付出了艰苦努力。", event: "lingshan-630-08", date: "0630-08-01" },
      ],
    },
    {
      id: "c2s3",
      atlasTime: "0630-09-01",
      preview: true,
      lines: [
        { t: "翻越凌山后，玄奘抵达大清池，即今天的伊塞克湖。", event: "issyk-kul-630-09", bind: "lingshan-630-08", zoom: 6.8, lng: 77.3, lat: 42.45 },
        { t: "据《大唐西域记》记载，此湖周千四五百里，东西长，南北狭，四面负山。", event: "issyk-kul-630-09", date: "0630-09-01" },
        { t: "湖面洪涛浩汗，惊波汩㴔，是中亚商道上的重要地标。", event: "issyk-kul-630-09", date: "0630-09-01" },
        { t: "玄奘沿湖而行，随后继续向西前往碎叶。", event: "issyk-kul-630-09", date: "0630-09-01", bind: "suyab-630-10" },
      ],
    },
  ],
};

export const ch3 = {
  id: "c3",
  title: { zh: "第三章 碎叶与河中地区", en: "Chapter 3: Suyab and Transoxiana" },
  music: "audio/music/xz-03.m4a",
  segments: [
    {
      id: "c3s1",
      atlasTime: "0630-10-01",
      lines: [
        { t: "玄奘抵达碎叶，见到了西突厥统叶护可汗。", event: "suyab-630-10", zoom: 6.4, lng: 76.0, lat: 42.8 },
        { t: "统叶护可汗接见了这位来自东方的僧人，并准许他继续西行。", event: "suyab-630-10", date: "0630-10-01" },
        { t: "碎叶是西突厥的重要据点，也是丝绸之路北道上的交通枢纽。", event: "suyab-630-10", date: "0630-10-01" },
        { t: "获得可汗的支持后，玄奘的西行道路更加顺畅。", event: "suyab-630-10", date: "0630-10-01" },
      ],
    },
    {
      id: "c3s2",
      atlasTime: "0630-11-01",
      lines: [
        { t: "自碎叶川西行，玄奘经过千泉、怛罗斯、白水城与赭时。", event: "talas-630-11", bind: "suyab-630-10", zoom: 6.3, lng: 73.5, lat: 42.4 },
        { t: "怛罗斯位于今天哈萨克斯坦塔拉兹一带，是西突厥控制下的粟特商道重镇。", event: "talas-630-11", date: "0630-11-01" },
        { t: "沿途他记录城邑、物产与突厥可汗的游牧势力。", event: "talas-630-11", date: "0630-11-01" },
        { t: "这一线连接草原与河中绿洲，是东西方贸易的重要通道。", event: "talas-630-11", date: "0630-11-01" },
      ],
    },
    {
      id: "c3s3",
      atlasTime: "0630-12-01",
      lines: [
        { t: "玄奘来到撒马尔罕，这座粟特重镇给他留下深刻印象。", event: "samarkand-630-12", zoom: 7.0, lng: 66.96, lat: 39.65 },
        { t: "撒马尔罕是河中地区的商业中心，粟特商人的足迹远达东西方。", event: "samarkand-630-12", date: "0630-12-01" },
        { t: "玄奘在此了解中亚佛教与商业，并记录当地城邑与物产。", event: "samarkand-630-12", date: "0630-12-01" },
        { t: "离开撒马尔罕后，他继续向南前往铁门。", event: "samarkand-630-12", date: "0630-12-01", bind: "iron-gate-631-03" },
      ],
    },
    {
      id: "c3s4",
      atlasTime: "0631-03-01",
      lines: [
        { t: "贞观五年春，玄奘来到撒马尔罕以南的铁门。", event: "iron-gate-631-03", zoom: 7.0, lng: 66.9, lat: 38.15 },
        { t: "铁门是河中通往吐火罗地区的重要关隘，地势险要。", event: "iron-gate-631-03", date: "0631-03-01" },
        { t: "穿过铁门，他正式进入吐火罗地区。", event: "iron-gate-631-03", date: "0631-03-01" },
        { t: "从此往南，山路与河谷取代了草原，佛教遗迹也逐渐增多。", event: "iron-gate-631-03", date: "0631-03-01" },
      ],
    },
  ],
};

export const ch4 = {
  id: "c4",
  title: { zh: "第四章 吐火罗与北印度", en: "Chapter 4: Tokharistan and Northern India" },
  music: "audio/music/xz-04.m4a",
  segments: [
    {
      id: "c4s1",
      atlasTime: "0631-04-15",
      lines: [
        { t: "贞观五年，玄奘到访缚喝，即今天的阿富汗巴尔赫。", event: "balkh-631-04", zoom: 6.6, lng: 67.0, lat: 35.8 },
        { t: "缚喝是吐火罗地区的佛教中心之一，寺院与圣迹众多。", event: "balkh-631-04", date: "0631-04-15" },
        { t: "他参访当地佛教寺院与圣迹，记录沿途见闻。", event: "balkh-631-04", date: "0631-04-15", toDate: "0631-06-01" },
        { t: "随后，玄奘来到巴米扬，瞻仰石窟大佛。", event: "bamiyan-631-06", zoom: 7.0, lng: 67.83, lat: 34.82 },
        { t: "他记录了当地佛教的盛况与石窟造像的规模。", event: "bamiyan-631-06", date: "0631-06-01" },
      ],
    },
    {
      id: "c4s2",
      atlasTime: "0631-09-01",
      lines: [
        { t: "离开巴米扬后，玄奘东行至迦毕试。", event: "kapisa-631-09", zoom: 6.8, lng: 68.5, lat: 34.8 },
        { t: "迦毕试是古代犍陀罗地区的重要佛教中心，城北有佛顶骨城。", event: "kapisa-631-09", date: "0631-09-01" },
        { t: "继续东南行，他进入健陀罗地区，参访白沙瓦一带的佛教寺院。", event: "gandhara-631-10", zoom: 7.2, lng: 71.58, lat: 34.02 },
        { t: "犍陀罗是佛教艺术与部派佛教的重镇，圣迹遍布各地。", event: "gandhara-631-10", date: "0631-10-01" },
        { t: "玄奘在这里停留参访，记录寺院与圣迹的分布。", event: "gandhara-631-10", date: "0631-10-01" },
      ],
    },
    {
      id: "c4s3",
      atlasTime: "0631-11-01",
      lines: [
        { t: "玄奘来到呾叉始罗，即今天巴基斯坦的塔克西拉。", event: "taxila-631-11", zoom: 7.4, lng: 72.6, lat: 33.9 },
        { t: "呾叉始罗是古代北印度的佛教中心，寺院与遗址众多。", event: "taxila-631-11", date: "0631-11-01" },
        { t: "随后他北行至乌仗那，也就是今天的斯瓦特地区。", event: "udyana-631-11", zoom: 7.4, lng: 72.36, lat: 34.77 },
        { t: "乌仗那山谷幽深，佛教圣迹与传说丰富。", event: "udyana-631-11", date: "0631-11-15" },
        { t: "在这里，玄奘为接下来的迦湿弥罗求学做好了准备。", event: "udyana-631-11", date: "0631-11-15" },
      ],
    },
  ],
};
