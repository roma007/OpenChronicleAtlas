// 京杭大运河 · 序章至第三章（605—1200）

export const ch0 = {
  id: "c0",
  title: { zh: "序章 隋唐大运河的贯通", en: "Prologue: The Sui–Tang Grand Canal" },
  music: "audio/music/gc-00.m4a",
  segments: [
    {
      id: "c0s1",
      atlasTime: "0605-01-01",
      preview: true,
      lines: [
        { t: "隋大业元年，隋炀帝下令疏浚邗沟，自山阳南至江都入长江。", event: "sui-hangou-605", zoom: 6.4, lng: 118.5, lat: 33.0 },
        { t: "邗沟沟通淮河与长江，是隋唐大运河的南段，也是后来里运河的前身。", event: "sui-hangou-605", date: "0605-01-01" },
        { t: "江都位于邗沟南端、长江北岸，是运河连接江南河与淮河的关键节点。", event: "sui-jiangdu-605" },
        { t: "同年，隋炀帝又下令开凿通济渠，自洛阳西苑引谷、洛水入黄河，再引黄河水入淮河。", event: "tongji-canal-605", zoom: 5.6, lng: 115.5, lat: 34.2, toDate: "0608-01-01" },
        { t: "洛阳城北的含嘉仓也在大业年间营建，成为隋唐运河洛阳枢纽的皇家粮仓。", event: "hanjiacang-605" },
      ],
    },
    {
      id: "c0s2",
      atlasTime: "0608-01-01",
      lines: [
        { t: "大业四年，隋炀帝下令开凿永济渠，引沁水南达黄河，北通涿郡。", event: "yongji-canal-608", zoom: 5.8, lng: 114.0, lat: 37.0 },
        { t: "永济渠纵贯华北平原，把洛阳与北方的涿郡连接起来。", event: "yongji-canal-608", date: "0608-01-01" },
        { t: "大业六年，他又下令开凿江南河，自京口至余杭，沟通长江与钱塘江。", event: "jiangnan-canal-610", toDate: "0611-01-01" },
        { t: "到六一一一年前后，通济渠、永济渠、江南河相继完成，以洛阳为中心的隋唐大运河形成。", event: "sui-canal-611", zoom: 5.0, lng: 113.0, lat: 35.0 },
        { t: "这条水道把黄河、淮河、长江、钱塘江四大水系连成一体，改变了南北交通格局。", event: "sui-canal-611", date: "0611-01-01" },
      ],
    },
    {
      id: "c0s3",
      atlasTime: "0730-01-01",
      lines: [
        { t: "八世纪前期，唐代漕运以洛阳、长安为中心，江淮粮米经运河转运关中。", event: "tang-canal-730", zoom: 5.2, lng: 114.0, lat: 34.3 },
        { t: "开元二十一年，裴耀卿任江淮都转运使，改革漕运，改直运为分段转运。", event: "pei-yaoqing-canal-reform-733", zoom: 5.8, lng: 113.4, lat: 34.8 },
        { t: "他在河阴、柏崖、集津与盐仓等地置仓转输，避免江南船工直接驶入黄河。", event: "pei-yaoqing-canal-reform-733", date: "0733-01-01" },
        { t: "三年间运粮七百万石，节省陆运钱三十万缗，成为唐代漕运改革的范例。", event: "pei-yaoqing-canal-reform-733", date: "0733-01-01" },
        { t: "运河粮仓与转输制度，使洛阳成为唐代连接江淮与关中的漕运中心。", event: "luoyang-canal-800", date: "0800-01-01" },
      ],
    },
    {
      id: "c0s4",
      atlasTime: "0764-01-01",
      lines: [
        { t: "唐代宗广德二年，刘晏领东都、河南、淮西、江南东西转运使，主持漕运改革。", event: "liu-yan-canal-reform-764", zoom: 6.2, lng: 118.0, lat: 33.2 },
        { t: "他在扬州设船场造歇艎支江船二千艘，每船受千斛。", event: "liu-yan-canal-reform-764", date: "0764-01-01" },
        { t: "又把直运改为分段转运，使江船不入汴、汴船不入河、河船不入渭。", event: "liu-yan-canal-reform-764", date: "0764-01-01" },
        { t: "沿扬州、汴口、河阴、渭口置仓转输，并用盐利雇募船工，十船为纲，军官押运。", event: "liu-yan-canal-reform-764", date: "0764-01-01", bind: "pei-yaoqing-canal-reform-733", zoom: 5.0, lng: 116.8, lat: 33.6 },
        { t: "刘晏改革提高了漕运效率，也让扬州成为唐代造船与转输的重要中心。", event: "liu-yan-canal-reform-764", date: "0764-01-01", zoom: 7.0, lng: 119.41, lat: 32.39 },
      ],
    },
  ],
};

export const ch1 = {
  id: "c1",
  title: { zh: "第一章 北宋汴河漕运", en: "Chapter 1: The Bian River in the Northern Song" },
  music: "audio/music/gc-01.m4a",
  segments: [
    {
      id: "c1s1",
      atlasTime: "0960-01-01",
      lines: [
        { t: "北宋建立后，以开封为中心，汴河成为连接江淮与京师的漕运主干。", event: "song-canal-960", zoom: 5.6, lng: 114.8, lat: 34.2 },
        { t: "汴河自开封向东南，经商丘、宿州、泗州直抵淮安，接通淮南与江南。", event: "song-canal-960", date: "0960-01-01" },
        { t: "对北宋而言，汴河不只是水道，更是维系京师粮食供应的生命线。", event: "song-canal-960", date: "0960-01-01" },
        { t: "朝廷沿河设仓、置闸，组织纲船与夫役，维持这条漕运干线的畅通。", event: "song-canal-960", date: "0960-01-01" },
      ],
    },
    {
      id: "c1s2",
      atlasTime: "1010-01-01",
      lines: [
        { t: "宋真宗大中祥符年间，汴河岁运江淮米达六百万石。", event: "bian-river-annual-grain-1010", zoom: 5.8, lng: 114.3, lat: 34.8 },
        { t: "这是北宋漕运最高额之一，京师与北方军民的粮食供应高度依赖汴河。", event: "bian-river-annual-grain-1010", date: "1010-01-01" },
        { t: "然而汴河引黄河水，泥沙淤积严重，朝廷每年都要投入大量人力清淤、狭河、护堤。", event: "bian-river-annual-grain-1010", date: "1010-01-01" },
        { t: "岁运额与河道维护能力直接相关，汴河的兴衰也牵动着北宋财政与民生。", event: "bian-river-annual-grain-1010", date: "1010-01-01" },
      ],
    },
    {
      id: "c1s3",
      atlasTime: "1079-06-17",
      lines: [
        { t: "北宋元丰二年，宋神宗命宋用臣提举导洛通汴。", event: "daoluo-tongbian-1079", zoom: 6.2, lng: 113.8, lat: 34.8 },
        { t: "工程自巩县任村沙谷至河阴汴口开河五十余里，引伊、洛水入汴，并闭断黄河汴口。", event: "daoluo-tongbian-1079", date: "1079-06-17", bind: "pei-yaoqing-canal-reform-733" },
        { t: "六月工程完工，历时四十五日，汴河由黄汴变为清汴，泥沙大减。", event: "daoluo-tongbian-1079", date: "1079-06-17" },
        { t: "清汴使汴河四时通漕，但洛水水量有限，仍难以完全解决运力与淤积问题。", event: "daoluo-tongbian-1079", date: "1079-06-17" },
      ],
    },
    {
      id: "c1s4",
      atlasTime: "1100-01-01",
      lines: [
        { t: "北宋东京开封以汴河为漕运主干，江淮粮船经汴河入京。", event: "kaifeng-canal-1100", zoom: 7.2, lng: 114.3, lat: 34.8 },
        { t: "汴河穿城而过，州桥、相国寺桥一带为码头与商业中心。", event: "kaifeng-canal-1100", date: "1100-01-01" },
        { t: "据《东京梦华录》记载，汴河自西京洛口分水入京城，城内河道与蔡河、五丈河相通。", event: "kaifeng-canal-1100", date: "1100-01-01" },
        { t: "沿岸有仓场、邸店、酒楼与瓦子，形成因运而兴的市镇带。", event: "kaifeng-canal-1100", date: "1100-01-01" },
        { t: "张择端《清明上河图》所绘，正是汴河两岸码头与市镇的繁华景象。", event: "kaifeng-canal-1100", date: "1100-01-01" },
      ],
    },
  ],
};

export const ch2 = {
  id: "c2",
  title: { zh: "第二章 南宋江南运河", en: "Chapter 2: The Jiangnan Canal in the Southern Song" },
  music: "audio/music/gc-02.m4a",
  segments: [
    {
      id: "c2s1",
      atlasTime: "1138-01-01",
      lines: [
        { t: "绍兴八年，南宋正式以临安为行在，名义上仍以汴京为首都。", event: "linan-capital-1138", zoom: 6.0, lng: 119.8, lat: 30.8 },
        { t: "临安位于江南运河南端，经运河可北接镇江、扬州，转入长江与淮河。", event: "linan-capital-1138", date: "1138-01-01" },
        { t: "行在所需的粮米、布帛、木材与日用百货，多由江南运河输入。", event: "linan-capital-1138", date: "1138-01-01" },
        { t: "南宋在临安设转运司、仓场与河码头，城北湖墅、江涨桥一带因运河而兴。", event: "linan-capital-1138", date: "1138-01-01" },
      ],
    },
    {
      id: "c2s2",
      atlasTime: "1200-01-01",
      lines: [
        { t: "十二世纪，南宋临安依赖江南运河与浙东水系维持漕运。", event: "hangzhou-canal-1200", zoom: 6.4, lng: 120.0, lat: 30.5 },
        { t: "江南运河自杭州经嘉兴、苏州、无锡、常州、丹阳至镇江，连接钱塘江与长江。", event: "hangzhou-canal-1200", date: "1200-01-01", zoom: 6.8, lng: 120.0, lat: 31.1 },
        { t: "这条水道是南宋都城物资供应的生命线，也是江南市镇网络的主轴。", event: "hangzhou-canal-1200", date: "1200-01-01" },
        { t: "沿河船闸、堰坝与仓库相连，保障粮船与商船往来不绝。", event: "hangzhou-canal-1200", date: "1200-01-01" },
      ],
    },
    {
      id: "c2s3",
      atlasTime: "1200-01-01",
      preview: true,
      lines: [
        { t: "南宋临安城北的湖墅、江涨桥一带，位于江南运河入城段。", event: "hangzhou-hushu-market-1200", zoom: 8.2, lng: 120.14, lat: 30.3 },
        { t: "这里是粮船、商船停泊与转运的码头区，米市、鱼行、船行、货栈与仓场聚集。", event: "hangzhou-hushu-market-1200", date: "1200-01-01" },
        { t: "外来商旅在此卸货入城，城北河道与城内河网相连。", event: "hangzhou-hushu-market-1200", date: "1200-01-01" },
        { t: "湖墅市镇是运河沿线因运而兴的典型节点。", event: "hangzhou-hushu-market-1200", date: "1200-01-01" },
      ],
    },
  ],
};
