// 抗日战争纪录片级讲解 · 序章至第四章

export const ch0 = {
  id: "c0",
  title: { zh: "序章 九一八：十四年的起点", en: "Prologue: September 18, 1931" },
  music: "audio/music/aj-00.m4a",
  segments: [
    {
      id: "c0s1",
      atlasTime: "1931-09-18",
      preview: true,
      lines: [
        { t: "一九三一年九月十八日夜，辽宁沈阳北郊，柳条湖一声爆炸，南满铁路的路轨被炸断。", event: "mukden-incident-1931-09", zoom: 8, lng: 123.45, lat: 41.8 },
        { t: "炸毁路轨的不是别人，正是日本关东军自己。", date: "1931-09-18" },
        { t: "他们反诬中国军队所为，随即进攻东北军北大营和沈阳城。", event: "mukden-incident-1931-09", date: "1931-09-18" },
        { t: "九月十九日，长春陷落，不到半年，东北大部分地区落入日军之手。", event: "changchun-fall-1931-09", zoom: 7.5, lng: 124.5, lat: 43 },
      ],
    },
    {
      id: "c0s2",
      atlasTime: "1931-11-04",
      lines: [
        { t: "一九三一年十一月，黑龙江泰来江桥，代理省主席马占山率省防军打响了武装抗日的一枪。", event: "jiangqiao-battle-1931-11", zoom: 7.4, lng: 124.8, lat: 46.4 },
        { t: "十一月四日，日军以飞机、装甲车掩护四千余人进攻，江桥抗战爆发。", event: "jiangqiao-battle-1931-11", date: "1931-11-04" , toDate: "1931-11-18" },
        { t: "守军苦战十余日，中方战报称毙伤日伪军万余人。", date: "1931-11-18" },
        { t: "十一月十九日，齐齐哈尔沦陷。", event: "qiqihar-fall-1931-11" },
        { t: "一九三二年一月，李杜、冯占海率部在哈尔滨抵抗日伪军进攻。", event: "harbin-defense-1932-01", zoom: 7.0, lng: 125.4, lat: 46.1 },
        { t: "二月，哈尔滨仍然失守。", event: "harbin-fall-1932-02", zoom: 7.0, lng: 125.4, lat: 46.1 },
      ],
    },
    {
      id: "c0s3",
      atlasTime: "1932-01-28",
      lines: [
        { t: "一九三二年一月二十八日，日军借口保护侨民，进攻上海闸北。", event: "jan28-incident-1932-01", zoom: 8.5, lng: 121.47, lat: 31.24 },
        { t: "第十九路军在蒋光鼐、蔡廷锴指挥下奋起抵抗，淞沪一带激战至三月。", event: "jan28-incident-1932-01", date: "1932-01-28" },
        { t: "五月五日，中日签订《淞沪停战协定》，上海被划为非武装区。", event: "shanghai-ceasefire-1932-05" },
      ],
    },
    {
      id: "c0s4",
      atlasTime: "1932-03-01",
      lines: [
        { t: "一九三二年三月一日，日本扶植末代皇帝溥仪，在长春成立伪满洲国。", event: "manchukuo-1932-03", zoom: 7.5, lng: 125.3, lat: 43.9 },
        { t: "中国政府与国际联盟都没有承认这个政权。", date: "1932-03-01" },
        { t: "同年九月十六日，辽宁抚顺平顶山，日军以报复义勇军为由，屠杀村民约三千人。", event: "pingdingshan-massacre-1932-09", zoom: 8, lng: 123.9, lat: 41.85 },
        { t: "房屋被焚毁，这是东北沦陷后最早的屠杀惨案之一。", date: "1932-09-16" },
      ],
    },
  ],
};

export const ch1 = {
  id: "c1",
  title: { zh: "第一章 长城烽火与华北危局", en: "Chapter 1: The Great Wall and North China" },
  music: "audio/music/aj-01.m4a",
  segments: [
    {
      id: "c1s1",
      atlasTime: "1933-01-01",
      lines: [
        { t: "一九三三年一月一日，日军进攻山海关，东北军何柱国部奋起抵抗。", event: "shanhaiguan-battle-1933-01", zoom: 8, lng: 119.75, lat: 40 },
        { t: "一月三日，被称为天下第一关的榆关失守。", date: "1933-01-03" },
        { t: "这是九一八之后中国军队在华北的首次有组织抵抗。", date: "1933-01-03" },
        { t: "二月，日军三路进攻热河，守军指挥不一，防线迅速崩溃。", event: "japanese-jehol-1933-02", zoom: 7, lng: 118.5, lat: 41.5 , toDate: "1933-03-04" },
        { t: "三月四日，承德失守，热河全省沦陷，日军兵锋直指长城各口。", event: "chengde-fall-1933-03" },
      ],
    },
    {
      id: "c1s2",
      atlasTime: "1933-03-05",
      lines: [
        { t: "一九三三年三月，长城抗战爆发。", event: "great-wall-campaign-1933-03", zoom: 7.5, lng: 117.3, lat: 40.4 },
        { t: "喜峰口，第二十九军宋哲元部驰援，赵登禹率部夜袭日军营地，以大刀近战重创敌军。", event: "xifengkou-battle-1933-03" },
        { t: "冷口方向，第32军等部也在苦战，但中国军队终究装备不支，被迫后撤。", event: "lengkou-battle-1933-03" },
        { t: "古北口，东北军与中央军第17军轮番增援，在南天门一线反复争夺。", event: "gubeikou-battle-1933-03" },
        { t: "五月三十一日，《塘沽协定》签订，冀东被划为非武装区。", event: "tanggu-truce-1933-05" },
      ],
    },
    {
      id: "c1s3",
      atlasTime: "1933-05-26",
      lines: [
        { t: "长城抗战失利之后，一九三三年五月二十六日，冯玉祥、吉鸿昌、方振武在张家口成立察哈尔民众抗日同盟军。", event: "chahar-allied-army-1933-05", zoom: 7.5, lng: 114.9, lat: 40.8 },
        { t: "七月，同盟军北路前敌总司令方振武、总指挥吉鸿昌率部围攻多伦。", event: "duolun-recapture-1933-07" },
        { t: "经过数日激战，七月十二日收复多伦，这是九一八以后中国军队首次收复失地。", event: "duolun-recapture-1933-07", date: "1933-07-12" },
        { t: "但同盟军随后遭到日伪军夹击，被迫解散。", date: "1933-08-15", zoom: 6.8, lng: 115.5, lat: 41.5 },
      ],
    },
    {
      id: "c1s4",
      atlasTime: "1935-08-01",
      lines: [
        { t: "一九三五年夏，华北形势急转直下。", date: "1935-08-01", bind: "hemei-agreement-1935-06", zoom: 6.2, lng: 116.3, lat: 39.5 },
        { t: "八月一日，中共驻共产国际代表团在莫斯科起草《八一宣言》，呼吁停止内战、一致抗日。", event: "aug1-declaration-1935-08" },
        { t: "十二月九日，北平数千名学生走上街头，反对华北自治，要求停止内战、一致对外。", event: "december-ninth-1935-12" },
        { t: "同月，中共中央在瓦窑堡召开会议，确定建立最广泛的抗日民族统一战线。", event: "wayaobao-conference-1935-12" },
      ],
    },
    {
      id: "c1s5",
      atlasTime: "1936-11-15",
      lines: [
        { t: "一九三六年十一月，日军策动伪蒙军进攻绥远。", event: "honggeertu-battle-1936-11", zoom: 6.8, lng: 111.8, lat: 41.2 },
        { t: "十一月十五日，红格尔图战斗打响，傅作义部击退伪蒙军。", event: "honggeertu-battle-1936-11", date: "1936-11-15" },
        { t: "十一月二十三日夜，傅作义部奇袭百灵庙，次日攻克，取得百灵庙大捷。", event: "bailingmiao-victory-1936-11" },
        { t: "十二月十二日，张学良、杨虎城在西安扣留蒋介石，要求停止内战、一致抗日。", event: "xian-incident-1936-12", zoom: 6.5, lng: 109.5, lat: 35.5 },
        { t: "十七日，周恩来飞抵西安，力主政治解决，为第二次国共合作创造了条件。", event: "zhou-xian-mediation-1936-12" },
      ],
    },
  ],
};

export const ch2 = {
  id: "c2",
  title: { zh: "第二章 卢沟桥到淞沪", en: "Chapter 2: From Lugouqiao to Shanghai" },
  music: "audio/music/aj-02.m4a",
  segments: [
    {
      id: "c2s1",
      atlasTime: "1937-07-07",
      preview: true,
      lines: [
        { t: "一九三七年七月七日夜，北平西南的卢沟桥，日军以一名士兵失踪为借口，要求进入宛平城搜查。", event: "lugouqiao-incident-1937-07", zoom: 8.5, lng: 116.22, lat: 39.85 },
        { t: "遭拒后，日军向宛平城和卢沟桥发动进攻。", date: "1937-07-07" },
        { t: "第二十九军奋起抵抗，全民族抗战由此爆发。", event: "kmt-29th-army-1937-07" },
        { t: "七月十五日，中共代表在庐山向蒋介石提交《中共中央为公布国共合作宣言》。", event: "ccp-declaration-lushan-1937-07", zoom: 6.5, lng: 115.5, lat: 30.5 },
        { t: "七月十七日，蒋介石在庐山发表谈话：地无分南北，年无分老幼，皆有守土抗战之责任。", event: "lushan-statement-1937-07" },
      ],
    },
    {
      id: "c2s2",
      atlasTime: "1937-07-28",
      lines: [
        { t: "七月二十八日，日军总攻北平南苑，第二十九军副军长佟麟阁、师长赵登禹殉国。", event: "nanyuan-battle-1937-07", zoom: 7.8, lng: 116.4, lat: 39.8 },
        { t: "次日，第二十九军撤离北平，北平沦陷。", event: "beiping-fall-1937-07" , toDate: "1937-07-30" },
        { t: "七月三十日，日军进攻天津，第三十八师抵抗后撤离，天津沦陷。", event: "tianjin-fall-1937-07" },
        { t: "日军控制海河与天津港，华北的门户被打开了。", date: "1937-07-30" },
      ],
    },
    {
      id: "c2s3",
      atlasTime: "1937-08-13",
      preview: true,
      lines: [
        { t: "一九三七年八月十三日，日军进攻上海，淞沪会战爆发。", event: "battle-shanghai-1937-08", zoom: 8.2, lng: 121.47, lat: 31.23 },
        { t: "中国军队先后投入数十万兵力，在上海市区及周边与日军反复争夺。", event: "battle-shanghai-1937-08", date: "1937-08-13" },
        { t: "八月十四日，中国空军在杭州笕桥上空迎战日机，取得首次空战胜利。", event: "kmt-jianqiao-1937-08", zoom: 7, lng: 120.7, lat: 30.9 },
        { t: "八月二十三日，日军在吴淞口登陆，罗店成为反复争夺的血肉磨坊，第18军在此苦战。", event: "kmt-18th-army-luodian-1937-08", bind: ["wusong-landing-1937-08"], zoom: 8.2, lng: 121.45, lat: 31.3 },
        { t: "日军凭借海空优势步步紧逼，中国军队伤亡惨重，仍在苏州河以北死守。", date: "1937-09-15" },
      ],
    },
    {
      id: "c2s4",
      atlasTime: "1937-10-26",
      lines: [
        { t: "十月二十六日，大场失守，苏州河以北防线瓦解，中国军队主力西撤。", event: "sihang-warehouse-1937-10", zoom: 8.6, lng: 121.47, lat: 31.24 },
        { t: "为向九国公约会议显示抗战决心，第88师留下一个加强营，由谢晋元、杨瑞符率领，进驻四行仓库。", event: "sihang-warehouse-1937-10", date: "1937-10-26" },
        { t: "对外宣称八百人，史称八百壮士，他们激战四昼夜，打退日军十余次进攻。", date: "1937-10-27" },
        { t: "十月三十一日凌晨，孤军奉命撤入公共租界。", event: "sihang-withdraw-concession-1937-10", zoom: 8.5, lng: 121.45, lat: 31.23 },
        { t: "十一月五日，日军在杭州湾北岸金山卫登陆，威胁中国军队侧后。", event: "jinshanwei-landing-1937-11", zoom: 7.5, lng: 121.35, lat: 31.1 , toDate: "1937-11-12" },
        { t: "十一月十二日，上海沦陷。", event: "shanghai-fall-1937-11" },
      ],
    },
    {
      id: "c2s5",
      atlasTime: "1937-11-20",
      lines: [
        { t: "淞沪会战打了三个月，中国军队付出巨大代价，却打破了日军三个月灭亡中国的妄图。", date: "1937-11-15", bind: ["battle-shanghai-1937-08", "japanese-shanghai-1937-08"], zoom: 6.5, lng: 118, lat: 31 },
        { t: "十一月二十日，国民政府发表宣言，迁都重庆。", event: "capital-moved-chongqing-1937-11", zoom: 5.0, lng: 111, lat: 31 },
        { t: "自八月起，沿海六百余家工厂、大批设备与技术工人陆续内迁，成为大后方工业的根基。", event: "factory-relocation-1937-08", date: "1937-11-20" },
      ],
    },
  ],
};

export const ch3 = {
  id: "c3",
  title: { zh: "第三章 平型关与太原会战", en: "Chapter 3: Pingxingguan and Taiyuan" },
  music: "audio/music/aj-03.m4a",
  segments: [
    {
      id: "c3s1",
      atlasTime: "1937-08-22",
      lines: [
        { t: "一九三七年八月，陕北洛川冯家村，中共中央召开政治局扩大会议。", event: "luochuan-conference-1937-08", zoom: 7.5, lng: 109.4, lat: 35.7 },
        { t: "会议通过《抗日救国十大纲领》，确定红军改编后以独立自主的山地游击战为战略方针。", event: "luochuan-conference-1937-08", date: "1937-08-25" },
        { t: "八月二十五日，八路军成立，朱德任总指挥，彭德怀任副总指挥，下辖第115、第120、第129师。", event: "eighth-route-army-formed-1937-08" , toDate: "1937-09-22" },
        { t: "九月二十二日，国民党中央通讯社发表《中共中央为公布国共合作宣言》，第二次国共合作正式形成。", event: "united-front-formed-1937-09" },
      ],
    },
    {
      id: "c3s2",
      atlasTime: "1937-09-13",
      lines: [
        { t: "九月十三日，日军占领大同，直扑平型关。", event: "datong-1937", zoom: 7.5, lng: 113.6, lat: 39.6 },
        { t: "九月二十五日，八路军第115师在灵丘平型关东北的乔沟设伏，伏击日军第5师团一部及辎重部队。", event: "pingxingguan-1937-09", zoom: 8, lng: 113.9, lat: 39.35 },
        { t: "枪声响起，日军汽车、马车被击毁，八路军取得全面抗战初期主动出击的重要胜利。", date: "1937-09-25" },
        { t: "此战打破了日军不可战胜的神话，也提高了八路军在华北的声威。", date: "1937-09-25" },
      ],
    },
    {
      id: "c3s3",
      atlasTime: "1937-10-13",
      lines: [
        { t: "十月十三日，日军沿同蒲铁路南下进攻忻口，忻口会战爆发。", event: "xinkou-1937-10", zoom: 7.5, lng: 112.6, lat: 38.4 },
        { t: "第二战区部队依托阵地顽强抵抗，双方在忻口一线激战。", event: "kmt-14th-group-army-1937-10" , toDate: "1937-10-18" },
        { t: "八路军配合正面战场：雁门关伏击日军运输队，一度切断大同到忻口的补给线。", event: "yanmenguan-1937-10" },
        { t: "十月十九日夜，第129师第769团夜袭代县阳明堡机场，毁伤飞机二十四架。", event: "yangmingbao-1937-10" },
        { t: "十月二十六日，娘子关失守，忻口守军侧后受威胁。", event: "niangziguan-fall-1937-10" , toDate: "1937-11-08" },
        { t: "十一月二日，忻口守军撤退；十一月八日，太原失守。", event: "japanese-taiyuan-1937-11", date: "1937-11-08" },
      ],
    },
    {
      id: "c3s4",
      atlasTime: "1937-11-07",
      lines: [
        { t: "十一月七日，晋察冀军区在河北阜平成立，聂荣臻任司令员兼政治委员。", event: "jinchaji-1937-11", zoom: 6.8, lng: 113.8, lat: 38 },
        { t: "这是华北第一个敌后抗日根据地，后来扩展到三十余县。", date: "1937-11-08" },
        { t: "太原失守后，华北以国民党为主体的正规战争基本结束。", event: "japanese-taiyuan-1937-11", zoom: 7.2, lng: 112.55, lat: 37.87 },
        { t: "十一月十一日，八路军总部在山西和顺石拐镇开会，决定三大主力分兵敌后。", event: "shiguan-conference-1937-11" },
      ],
    },
  ],
};

export const ch4 = {
  id: "c4",
  title: { zh: "第四章 南京浩劫", en: "Chapter 4: The Nanjing Catastrophe" },
  music: "audio/music/aj-04.m4a",
  segments: [
    {
      id: "c4s1",
      atlasTime: "1937-12-13",
      lines: [
        { t: "一九三七年十一月，日军逼近南京。", event: "nanjing-safety-zone-1937-12", date: "1937-11-22", zoom: 8, lng: 118.8, lat: 32.06 },
        { t: "同月，南京安全区国际委员会成立，拉贝、魏特琳等外籍人士划设安全区，收容难民，并记录日军暴行。", event: "nanjing-safety-zone-1937-12" },
        { t: "十二月十三日，日军攻占南京，中国守军突围，部分官兵滞留城内。", event: "nanjing-fall-1937-12" },
        { t: "此后数周，日军对放下武器的中国军人和无辜平民实施大规模屠杀、强奸、纵火与抢劫。", event: "nanjing-massacre-1937-12" },
        { t: "这就是南京大屠杀，远东国际军事法庭认定伤亡规模巨大，具体数字存在不同统计口径。", date: "1937-12-14" },
        { t: "十二月二十二日，日军在南京设立有明确时间记录的最早慰安所，利济巷的妇女遭受蹂躏。", event: "nanjing-comfort-station-1937-12" },
      ],
    },
    {
      id: "c4s2",
      atlasTime: "1938-01-16",
      lines: [
        { t: "一九三八年一月十六日，日本近卫内阁发表声明，不以国民政府为对手，企图以军事压力和政治诱降迫使中国屈服。", event: "konoe-statement-1938-01", zoom: 7.0, lng: 139.69, lat: 35.68 },
        { t: "二月十八日，日军飞机开始长期轰炸重庆。", event: "chongqing-bombing-1938-02", zoom: 7, lng: 106.55, lat: 29.56 },
        { t: "山城从此在防空洞与警报声中生活了五年多。", date: "1938-02-18" },
      ],
    },
  ],
};
