// 隋唐 · 第 0—2 章（581—621）

export const ch0 = {
  id: "c0",
  title: { zh: "第一章 隋统南北：开皇之治与统一", en: "Chapter 1: The Sui Reunification and the Kaihuang Prosperity" },
  music: "audio/music/st-00.m4a",
  segments: [
    {
      id: "c0s1",
      atlasTime: "0581-02-01",
      preview: true,
      lines: [
        { t: "公元五八一年，北周外戚杨坚接受静帝禅让，建立隋朝，改元开皇，仍都长安。", event: "sui-founded-581" },
        { t: "杨坚随后废郡存州、精简机构，又推行大索貌阅与输籍定样，整顿户籍与赋役。", event: "kaihuang-581" },
        { t: "他继续推行均田与轻徭薄赋，并改革府兵制，使开皇年间户口大增、仓储充实。", event: "kaihuang-581" },
        { t: "这种休养生息与制度整备的局面，被后世称为开皇之治。", event: "kaihuang-581" },
      ],
    },
    {
      id: "c0s2",
      atlasTime: "0581-02-01",
      lines: [
        { t: "在户籍方面，隋文帝推行大索貌阅与输籍定样，把隐漏人口重新登记入册。", event: "kaihuang-581" },
        { t: "在土地与赋役方面，朝廷继续均田制，轻徭薄赋，使自耕农得以恢复生产。", event: "kaihuang-581" },
        { t: "在军事方面，府兵制也经过改革，成为隋朝统一与边防的重要支柱。", event: "kaihuang-581" },
        { t: "这些措施使开皇年间的户口与仓储显著增长，国家实力随之增强。", event: "kaihuang-581" },
      ],
    },
    {
      id: "c0s3",
      atlasTime: "0589-01-01",
      lines: [
        { t: "开皇九年，即公元五八九年，隋军分路南下，渡过长江，直指陈都建康。", event: "sui-unify-589" },
        { t: "隋军攻入建康，俘获陈后主，陈朝灭亡，南方州郡相继归附。", event: "sui-unify-589" },
        { t: "自西晋末年以来近三百年的南北分裂，至此重归一统。", event: "sui-unify-589" },
        { t: "隋朝在统一后推行制度整备，但如何治理庞大的新帝国，仍是摆在朝廷面前的难题。", event: "sui-unify-589" },
      ],
    },
  ],
};

export const ch1 = {
  id: "c1",
  title: { zh: "第二章 大运河与辽东：盛世下的裂痕", en: "Chapter 2: The Grand Canal and Liaodong: Cracks beneath the Prosperity" },
  music: "audio/music/st-01.m4a",
  segments: [
    {
      id: "c1s1",
      atlasTime: "0605-03-01",
      lines: [
        { t: "公元六零五年，隋炀帝下令开凿通济渠，以洛阳为中心沟通黄河与淮河。", event: "tongji-canal-605" },
        { t: "渠水自洛阳引出，东南入淮，成为隋唐大运河的骨干河段。", event: "tongji-canal-605" },
        { t: "它引谷、洛水入黄河，再引黄河水入淮河，使漕运不必再绕行远路。", event: "tongji-canal-605" },
        { t: "这条水道后来与邗沟、江南河相接，构成贯通南北的大运河。", event: "tongji-canal-605" },
      ],
    },
    {
      id: "c1s2",
      atlasTime: "0608-01-01",
      lines: [
        { t: "大业四年，即公元六零八年正月，炀帝发河北诸郡男女百余万开永济渠。", event: "yongji-canal-608" },
        { t: "此渠引沁水南达黄河，北通涿郡，全长二千余里。", event: "yongji-canal-608" },
        { t: "永济渠是隋唐大运河的北段，为朝廷东征高句丽、经略河北准备了运道。", event: "yongji-canal-608" },
        { t: "随后在大业六年，即公元六一零年，炀帝又下令开凿江南河。", event: "jiangnan-canal-610" },
      ],
    },
    {
      id: "c1s3",
      atlasTime: "0610-12-01",
      lines: [
        { t: "江南河自京口引长江水，南至余杭入钱塘江，全长八百余里。", event: "jiangnan-canal-610" },
        { t: "此河宽十余丈，可通龙舟，把京口与余杭连成一线。", event: "jiangnan-canal-610" },
        { t: "至此，以洛阳为中心，北起涿郡、南至余杭的大运河全线贯通。", event: "jiangnan-canal-610", bind: ["tongji-canal-605", "yongji-canal-608"] },
        { t: "大运河沟通南北水系，但工程征发浩繁，民力也开始被过度消耗。", event: "jiangnan-canal-610" },
      ],
    },
    {
      id: "c1s4",
      atlasTime: "0612-04-01",
      lines: [
        { t: "大业八年，即公元六一二年，隋炀帝亲征高句丽，隋军渡辽水围攻辽东城。", event: "liaodong-612" },
        { t: "辽东城久攻不下，隋军接连失利，这场远征成为隋末动乱的导火索之一。", event: "liaodong-612" },
        { t: "大业十一年，即公元六一五年八月，炀帝北巡至雁门。", event: "yanmen-siege-615" },
        { t: "突厥始毕可汗率骑兵南下围城，隋军屡战不利，形势十分危急。", event: "yanmen-siege-615" },
        { t: "义成公主遣使告变并从中周旋，各路援军渐集，突厥解围而去。", event: "yanmen-siege-615" },
      ],
    },
  ],
};

export const ch2 = {
  id: "c2",
  title: { zh: "第三章 隋末群雄：瓦岗、晋阳与江都", en: "Chapter 3: The Late-Sui Warlords: Wagang, Jinyang and Jiangdu" },
  music: "audio/music/st-02.m4a",
  segments: [
    {
      id: "c2s1",
      atlasTime: "0611-01-01",
      lines: [
        { t: "大业七年，即公元六一一年，东郡人翟让在瓦岗寨聚众起事，瓦岗军由此登上舞台。", event: "wagang-uprising-611" },
        { t: "单雄信、徐世勣等相继归附，瓦岗军据黄河与运河要冲，劫漕粮、拒官军。", event: "wagang-uprising-611" },
        { t: "后来李密加入瓦岗军并渐掌军权，这支武装成为隋末最强民变力量之一。", event: "wagang-uprising-611" },
        { t: "大业十三年二月，即公元六一七年，李密、翟让率瓦岗军袭取兴洛仓，也就是洛口仓。", event: "wagang-luokou-617" },
        { t: "瓦岗军开仓散粮，饥民纷纷归附，众至数十万，随后进逼东都，李密被推为魏公。", event: "wagang-luokou-617" },
      ],
    },
    {
      id: "c2s2",
      atlasTime: "0617-05-01",
      lines: [
        { t: "大业十三年五月，即公元六一七年，太原留守李渊在晋阳杀王威、高君雅，正式起兵。", event: "jinyang-uprising-617" },
        { t: "他联合突厥、收降西河，率军沿汾水南下，避开隋军主力，直取关中。", event: "jinyang-uprising-617" },
        { t: "十月至十一月间，李渊军渡过黄河，进入长安，控制关中要地。", event: "jinyang-uprising-617", date: "0617-10-01", bind: "tang-founded-618" },
        { t: "晋阳起兵是唐朝建立的开端，李渊集团由此取得关中根据地。", event: "jinyang-uprising-617", date: "0617-11-01" },
      ],
    },
    {
      id: "c2s3",
      atlasTime: "0618-03-01",
      lines: [
        { t: "大业十四年三月，即公元六一八年，随炀帝滞留江都的骁果军思归。", event: "jiangdu-coup-618" },
        { t: "司马德戡、宇文化及等趁机发动兵变，缢杀隋炀帝，拥立秦王杨浩为傀儡。", event: "jiangdu-coup-618" },
        { t: "叛军随后率众西归，隋朝名存实亡。", event: "jiangdu-coup-618" },
        { t: "同年五月，李渊在长安称帝，建立唐朝，改元武德。", event: "tang-founded-618" },
        { t: "此后唐朝逐步平定各地割据势力，走向统一。", event: "tang-founded-618" },
      ],
    },
    {
      id: "c2s4",
      atlasTime: "0621-04-01",
      preview: true,
      lines: [
        { t: "武德四年，即公元六二一年，秦王李世民率军围攻东都，王世充据城坚守。", event: "hulao-621" },
        { t: "窦建德率援军南下救援，李世民抢先占据虎牢关，扼住要道。", event: "hulao-621" },
        { t: "唐军据险坚守，待窦建德军疲惫，突然出击，一战击溃其主力。", event: "hulao-621" },
        { t: "窦建德被俘，王世充见援军已败，随后出城投降，唐军夺取中原。", event: "hulao-621" },
        { t: "虎牢关之战扫平了唐朝统一北方的最大障碍，为全国统一奠定基础。", event: "hulao-621" },
      ],
    },
  ],
};
