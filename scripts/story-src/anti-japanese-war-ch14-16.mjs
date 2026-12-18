// 抗日战争纪录片级讲解 · 第十四至第十六章

export const ch14 = {
  id: "c14",
  title: { zh: "第十四章 世界反法西斯战争中的中国", en: "Chapter 14: China in the World Anti-Fascist War" },
  music: "audio/music/aj-14.m4a",
  segments: [
    {
      id: "c14s1",
      atlasTime: "1940-06-20",
      lines: [
        { t: "一九四〇年六月，日本迫使法国封闭滇越铁路，中国又失去一条对外通道。", event: "yunnan-indochina-railway-blockade-1940-06", zoom: 5.8, lng: 104, lat: 21.5 },
        { t: "九月二十二日，日军进驻法属印度支那北部。", event: "indochina-entry-1940-09" , toDate: "1940-09-26" },
        { t: "一九四一年七月二十八日，日军又进驻法属印度支那南部，进一步封锁中国西南的出海通道。", event: "indochina-south-entry-1941-07" },
      ],
    },
    {
      id: "c14s2",
      atlasTime: "1941-12-07",
      lines: [
        { t: "一九四一年十二月七日，日本海军袭击美国夏威夷珍珠港，太平洋战争爆发。", event: "pearl-harbor-1941-12", zoom: 6.0, lng: -157.86, lat: 21.31 },
        { t: "次日，日军进入上海公共租界，解除英美等国驻军武装，上海孤岛时期结束。", event: "shanghai-concession-1941-12" },
        { t: "十二月九日，国民政府在重庆发布对日本、德国、意大利的宣战布告，并宣布废止中日间一切条约。", event: "china-declares-war-1941-12" },
        { t: "中国抗战由此更紧密地融入世界反法西斯同盟。", date: "1941-12-09", zoom: 4.2, lng: 120, lat: 26 },
      ],
    },
    {
      id: "c14s3",
      atlasTime: "1943-11-22",
      lines: [
        { t: "一九四三年十一月二十二日至二十六日，蒋介石、罗斯福、丘吉尔在埃及开罗举行会议。", event: "cairo-conference-1943-11", zoom: 6.0, lng: 31.24, lat: 30.04 },
        { t: "会议发表的宣言明确宣布，日本窃取于中国的东北、台湾、澎湖列岛等领土必须归还中国。", date: "1943-11-26", zoom: 4.8, lng: 118, lat: 30 },
      ],
    },
  ],
};

export const ch15 = {
  id: "c15",
  title: { zh: "第十五章 豫湘桂与敌后反攻", en: "Chapter 15: Operation Ichi-Go and the Counteroffensive" },
  music: "audio/music/aj-15.m4a",
  segments: [
    {
      id: "c15s1",
      atlasTime: "1944-04-17",
      lines: [
        { t: "一九四四年四月十七日，日军发动豫湘桂战役，首先在河南发起豫中会战。", event: "ichigo-offensive-1944-04", zoom: 6.8, lng: 113.3, lat: 34.5 },
        { t: "日军自中牟、邙山头渡过黄河，进攻郑州、许昌方向。", event: "japanese-yuzhong-1944-04" , toDate: "1944-04-23" },
        { t: "四月二十三日，日军占领郑州。", event: "zhengzhou-fall-1944-04" , toDate: "1944-05-01" },
        { t: "五月一日，许昌失守。", event: "xuchang-fall-1944-05" , toDate: "1944-05-09" },
        { t: "第15军军长武庭麟率部守卫洛阳十余日，弹尽援绝后突围。", event: "kmt-15th-army-luoyang-1944-05" },
        { t: "五月二十一日，第36集团军总司令李家钰在陕县掩护友军转移时殉国。", event: "kmt-36th-group-army-yuzhong-1944-05" },
        { t: "五月二十五日，洛阳沦陷，豫中会战结束。", event: "luoyang-fall-1944-05" },
      ],
    },
    {
      id: "c15s2",
      atlasTime: "1944-06-18",
      preview: true,
      lines: [
        { t: "一九四四年六月十八日，日军进攻长沙，长衡会战开始。", event: "japanese-changsha-1944-06", zoom: 7.0, lng: 112.7, lat: 27.5 , toDate: "1944-06-19" },
        { t: "中国第4军等部在长沙抵抗后突围，六月十九日长沙沦陷。", event: "changsha-fall-1944-06" , toDate: "1944-06-22" },
        { t: "六月二十二日，日军进攻衡阳，第10军军长方先觉率约一万七千人坚守衡阳。", event: "hengyang-1944-06" },
        { t: "衡阳守军苦战四十七天，伤亡惨重，弹尽援绝。", event: "kmt-10th-army-hengyang-1944-06" },
        { t: "八月八日，衡阳沦陷。", event: "hengyang-fall-1944-08" },
        { t: "此役迟滞了日军南进，是抗战后期著名的城市防御战。", date: "1944-08-08" },
      ],
    },
    {
      id: "c15s3",
      atlasTime: "1944-09-14",
      lines: [
        { t: "一九四四年九月十四日，日军攻占广西全州，湘桂门户洞开。", event: "quanzhou-fall-1944-09", zoom: 6.8, lng: 109.5, lat: 25.2 },
        { t: "十一月十日，桂林沦陷。", event: "guilin-fall-1944-11" , toDate: "1944-11-11" },
        { t: "次日，柳州沦陷。", event: "liuzhou-fall-1944-11" , toDate: "1944-11-24" },
        { t: "十一月二十四日，南宁失守，日军企图打通大陆交通线。", event: "nanning-fall-1944-11" , toDate: "1944-12-02" },
        { t: "十二月二日，日军攻占贵州独山，震动重庆。", event: "dushan-fall-1944-12" },
        { t: "十二月四日日军开始撤退，八日独山光复。", event: "dushan-recovered-1944-12", zoom: 7.3, lng: 107.55, lat: 25.83 },
        { t: "一九四五年五月，第4战区部队在桂北发起反攻，先后收复柳州、桂林。", event: "guilin-counteroffensive-1945-05" },
      ],
    },
    {
      id: "c15s4",
      atlasTime: "1943-10-24",
      lines: [
        { t: "一九四三年十月二十四日，八路军第129师第386旅第16团在团长王近山率领下，于山西洪洞韩略村伏击日军战地观战团。", event: "hanluecun-1943-10", zoom: 7.0, lng: 112, lat: 36.2 },
        { t: "此战歼灭少将旅团长以下军官一百二十余人，击毁汽车十三辆。", event: "hanluecun-1943-10", date: "1943-10-24" },
        { t: "一九四四年三月五日，新四军第一师在江苏淮安车桥地区歼灭日伪军，扩大苏中抗日根据地。", event: "cheqiao-1944-03" },
        { t: "十月，珠江纵队在广东中山五桂山成立。", event: "zhujiang-column-1944-10" },
        { t: "十一月，八路军南下支队从延安出发，挺进湘粤。", event: "southward-column-1944-11" , toDate: "1945-01-01" },
        { t: "一九四五年一月，韩江纵队在潮汕成立，东江纵队挺进粤北南雄。", event: "hanjiang-column-1945-01", bind: "dongjiang-yuebei-1945-01" },
        { t: "华南抗日武装在敌后不断发展，与华北、华中敌后战场遥相呼应。", date: "1945-01-15", zoom: 5.2, lng: 114, lat: 23.5 },
      ],
    },
    {
      id: "c15s5",
      atlasTime: "1944-05-21",
      lines: [
        { t: "一九四四年五月至一九四五年四月，中共扩大的六届七中全会在延安杨家岭召开，会期长达十一个月。", event: "seventh-plenum-1944-05", zoom: 8.0, lng: 109.49, lat: 36.6 },
        { t: "一九四五年四月二十三日，中共七大在延安杨家岭中央大礼堂开幕，出席正式代表五百四十七人，代表全党一百二十一万党员。", event: "seventh-congress-1945-04" },
        { t: "毛泽东在延安作《论联合政府》政治报告，大会确立毛泽东思想为党的指导思想。", event: "seventh-congress-1945-04" },
        { t: "六月十一日中共七大闭幕，六月十九日七届一中全会在延安举行，选举毛泽东为中央委员会主席。", event: "seventh-congress-first-plenum-1945-06" },
      ],
    },
    {
      id: "c15s6",
      atlasTime: "1945-04-09",
      lines: [
        { t: "一九四五年四月九日，日军自邵阳进攻湘西，企图破坏芷江空军基地，湘西会战爆发。", event: "shaoyang-1945", zoom: 6.8, lng: 110.5, lat: 27.0 },
        { t: "中国军队依托雪峰山地形顽强抵抗，在芷江外围与日军激战。", event: "xiangxi-1945-04" },
        { t: "四月二十七日，日军围攻武冈，中国守军坚守至援军赶到，日军撤退。", event: "wugang-battle-1945-04" },
        { t: "同期，第4战区部队在桂北反攻，先后收复柳州、桂林。", event: "guilin-counteroffensive-1945-05", date: "1945-05-01" },
        { t: "五月十一日，新6军近三万人自昆明空运芷江，担任湘西会战总预备队。", event: "new-6th-army-airlift-1945-05" },
        { t: "至六月，中国军队收复失地，湘西会战以日军败退结束。", event: "xiangxi-1945-04", date: "1945-06-07" },
      ],
    },
  ],
};

export const ch16 = {
  id: "c16",
  title: { zh: "第十六章 受降：十四年抗战胜利", en: "Chapter 16: Surrender and Victory" },
  music: "audio/music/aj-16.m4a",
  segments: [
    {
      id: "c16s1",
      atlasTime: "1945-08-06",
      lines: [
        { t: "一九四五年八月六日，美军在广岛投下原子弹，造成大量人员伤亡。", event: "hiroshima-1945-08", zoom: 4.8, lng: 139, lat: 25, toDate: "1945-08-07" },
        { t: "八月九日，美军又在长崎投下第二颗原子弹。", event: "nagasaki-1945-08" },
        { t: "同一天，苏联对日宣战，苏军从东、北、西三个方向进入中国东北和朝鲜北部，进攻关东军。", event: "soviet-declares-war-1945-08", bind: ["soviet-offensive-east-1945-08", "soviet-offensive-north-1945-08", "soviet-offensive-west-1945-08", "suifenhe-fall-1933-01", "manzhouli-fall-1932-12"], zoom: 5.0, lng: 127, lat: 47 },
        { t: "抗联教导旅抽调三百四十余名指战员担任向导和翻译，另派小分队伞降牡丹江、佳木斯等地，配合苏军作战。", event: "antl-august-storm-1945-08", zoom: 5.6, lng: 131.5, lat: 46.5 },
      ],
    },
    {
      id: "c16s2",
      atlasTime: "1945-08-09",
      lines: [
        { t: "一九四五年八月九日，毛泽东在延安发表《对日寇的最后一战》，号召中国人民的一切抗日力量举行全国规模的反攻。", event: "last-battle-1945-08", zoom: 7.5, lng: 109.49, lat: 36.6 },
        { t: "八月十日至十一日，朱德以延安总部名义连续发布七道反攻命令。", event: "great-counteroffensive-1945-08", zoom: 7.5, lng: 109.49, lat: 36.6 },
        { t: "各解放区部队随即展开全面反攻，至九月二日共解放县以上城市一百五十座。", date: "1945-09-02", zoom: 4.8, lng: 113.5, lat: 34.5 },
      ],
    },
    {
      id: "c16s3",
      atlasTime: "1945-08-15",
      preview: true,
      lines: [
        { t: "一九四五年八月十五日，日本天皇裕仁通过广播发布《终战诏书》，宣布接受《波茨坦公告》，日本宣布无条件投降。", event: "japan-surrender-1945-08", zoom: 7.5, lng: 139.69, lat: 35.68 },
        { t: "消息传来，中国各地举行庆祝活动，十四年抗战取得胜利。", date: "1945-08-15", zoom: 4.8, lng: 110, lat: 32 },
        { t: "九月二日，日本政府代表在东京湾美国密苏里号战列舰上签署投降书。", event: "instrument-surrender-1945-09", zoom: 7.5, lng: 139.75, lat: 35.3 },
        { t: "九月九日，中国战区受降仪式在南京中央军校大礼堂举行，何应钦代表中国战区接受冈村宁次投降。", event: "china-theater-surrender-1945-09", zoom: 7.2, lng: 118.78, lat: 32.06 },
      ],
    },
    {
      id: "c16s4",
      atlasTime: "1945-09-11",
      lines: [
        { t: "九月十一日，中国军队在上海接受日军投降。", event: "shanghai-surrender-1945-09", zoom: 7.0, lng: 121.47, lat: 31.23 },
        { t: "九月十六日，广州受降仪式在中山纪念堂举行。", event: "guangzhou-surrender-1945-09" },
        { t: "九月十八日，武汉受降仪式在汉口举行。", event: "wuhan-surrender-1945-09" },
        { t: "十月十日，北平受降仪式举行。", event: "beiping-surrender-1945-10" },
        { t: "十月二十五日，中国战区台湾省受降仪式在台北举行，台湾及澎湖列岛回归中国。", event: "taiwan-retrocession-1945-10" },
      ],
    },
    {
      id: "c16s5",
      atlasTime: "1945-08-28",
      lines: [
        { t: "抗战胜利后，蒋介石三次电邀毛泽东赴重庆谈判。", date: "1945-08-23", zoom: 6.0, lng: 108.5, lat: 31.5 },
        { t: "一九四五年八月二十八日，毛泽东、周恩来、王若飞飞抵重庆，谈判持续四十三天。", event: "mao-chongqing-talks-1945-08", date: "1945-08-28", toDate: "1945-08-30", zoom: 6.2, lng: 108, lat: 31.2 },
        { t: "中共提出避免内战、实现民主团结的方针，在解放区政权和军队问题上作出一定让步。", date: "1945-09-15" },
      ],
    },
    {
      id: "c16s6",
      atlasTime: "1945-10-10",
      lines: [
        { t: "一九四五年十月十日，经过四十三天谈判，国共双方代表在重庆签署《政府与中共代表会谈纪要》，通称《双十协定》。", event: "double-tenth-agreement-1945-10", zoom: 7.2, lng: 106.55, lat: 29.56 },
        { t: "纪要确定建国基本方针，确认避免内战、实现政治民主化等原则。", date: "1945-10-10" },
        { t: "十月十一日，毛泽东返回延安，周恩来、王若飞留渝继续谈判。", event: "mao-returns-yanan-1945-10" },
        { t: "从一九三一年九一八事变到一九四五年日本投降，十四年抗战，中国军民伤亡三千五百万人以上，终于赢得近代以来反抗外敌入侵的第一次完全胜利。", date: "1945-10-11", zoom: 4.5, lng: 108, lat: 34 },
      ],
    },
  ],
};
