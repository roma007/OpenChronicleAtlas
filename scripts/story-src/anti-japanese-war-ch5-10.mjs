// 抗日战争纪录片级讲解 · 第五至第十章

export const ch5 = {
  id: "c5",
  title: { zh: "第五章 台儿庄与徐州会战", en: "Chapter 5: Taierzhuang and Xuzhou" },
  music: "audio/music/aj-05.m4a",
  segments: [
    {
      id: "c5s1",
      atlasTime: "1938-03-14",
      lines: [
        { t: "一九三八年三月，日军进攻山东临沂，张自忠率第59军增援，与庞炳勋第40军协同击退日军。", event: "kmt-59th-army-linyi-1938-03", bind: "japanese-linyi-1938-03", zoom: 7.5, lng: 118.3, lat: 35.1 },
        { t: "与此同时，川军第22集团军第41军王铭章部死守滕县，与日军第10师团激战。", event: "tengxian-battle-1938-03" },
        { t: "三月十七日，滕县陷落，王铭章殉国，但川军的抵抗为台儿庄会战争取了部署时间。", event: "tengxian-fall-1938-03", bind: "taierzhuang-1938-03" , toDate: "1938-04-07" },
        { t: "四月二十一日，临沂仍然失守。", event: "linyi-fall-1938-04" },
      ],
    },
    {
      id: "c5s2",
      atlasTime: "1938-03-16",
      preview: true,
      lines: [
        { t: "三月中旬，日军第10师团南下台儿庄，第五战区司令长官李宗仁指挥部队迎击。", event: "taierzhuang-1938-03", zoom: 8, lng: 117.7, lat: 34.6 },
        { t: "三月二十四日，日军进攻台儿庄，第2集团军孙连仲部坚守城池，与日军展开巷战。", event: "japanese-taierzhuang-1938-03", bind: "kmt-2nd-group-army-1938-03" },
        { t: "第52军关麟征等部在外围协同作战，重创日军。", event: "kmt-52nd-army-taierzhuang-1938-03", date: "1938-03-28" },
        { t: "四月七日，中国军队取得台儿庄大捷。", event: "taierzhuang-1938-03", date: "1938-04-07" },
      ],
    },
    {
      id: "c5s3",
      atlasTime: "1938-04-22",
      lines: [
        { t: "四月下旬，滇军第60军赶到徐州，投入禹王山战斗。", event: "yuwangshan-battle-1938-04", zoom: 8, lng: 117.9, lat: 34.5 },
        { t: "他们与日军第5、第10师团激战近一个月，伤亡惨重，但守住了阵地。", event: "yuwangshan-battle-1938-04", date: "1938-05-10" },
        { t: "五月十九日，日军南北夹击，徐州沦陷，中国第五战区部队逐次转移。", event: "xuzhou-fall-1938-05" },
      ],
    },
    {
      id: "c5s4",
      atlasTime: "1938-05-21",
      lines: [
        { t: "徐州失守后，日军沿陇海铁路西进，兰封会战打响。", event: "lanfeng-1938-05", zoom: 7.5, lng: 114.9, lat: 34.7 },
        { t: "中国军队未能围歼日军，开封告急，郑州受到威胁。", event: "lanfeng-1938-05", date: "1938-06-06", bind: ["kaifeng-1938", "huayuankou-breach-1938-06"] },
        { t: "六月九日，为阻止日军西进，国民政府下令在郑州花园口掘开黄河大堤。", event: "huayuankou-breach-1938-06" },
        { t: "洪水向南泛滥，迟滞了日军，也淹没了豫皖苏大片村庄，大量百姓流离失所。", event: "huayuankou-breach-1938-06", date: "1938-06-09" },
      ],
    },
  ],
};

export const ch6 = {
  id: "c6",
  title: { zh: "第六章 武汉会战与相持阶段", en: "Chapter 6: Wuhan and the Stalemate" },
  music: "audio/music/aj-06.m4a",
  segments: [
    {
      id: "c6s1",
      atlasTime: "1938-05-26",
      lines: [
        { t: "一九三八年五月，延安，毛泽东在抗日战争研究会发表《论持久战》讲演。", event: "on-protracted-war-1938-05", zoom: 7.5, lng: 109.5, lat: 36.6 },
        { t: "他批驳亡国论和速胜论，指出抗日战争将经历战略防御、战略相持、战略反攻三个阶段。", event: "on-protracted-war-1938-05", date: "1938-05-26" },
        { t: "兵民是胜利之本，战争的伟力之最深厚的根源存在于民众之中。", event: "on-protracted-war-1938-05", date: "1938-06-03" },
      ],
    },
    {
      id: "c6s2",
      atlasTime: "1938-06-12",
      lines: [
        { t: "一九三八年六月十二日，日军进攻安徽安庆，武汉会战开始。", event: "japanese-wuhan-1938-06", bind: ["wuhan-fall-1938-10"], zoom: 7, lng: 115.3, lat: 30.5 },
        { t: "日军沿长江南北分路推进，中国军队组织武汉会战，激战数月。", date: "1938-06-12" },
        { t: "九月到十月，第74军等部在江西德安万家岭包围日军第106师团，重创该部，取得万家岭大捷。", event: "wanjialing-1938-10", zoom: 7.5, lng: 115.7, lat: 29.3 },
      ],
    },
    {
      id: "c6s3",
      atlasTime: "1938-10-12",
      lines: [
        { t: "十月十二日，日军在广东大亚湾登陆，进攻广州。", event: "japanese-guangzhou-1938-10", zoom: 7.2, lng: 114.4, lat: 22.9 , toDate: "1938-10-21" },
        { t: "十月二十一日，广州失守，中国南方重要港口与对外通道被日军控制。", event: "guangzhou-fall-1938-10" , toDate: "1938-10-25" },
        { t: "十月二十五日，武汉失守，抗日战争逐步进入战略相持阶段。", event: "wuhan-fall-1938-10", zoom: 6.5, lng: 114.3, lat: 30.6 },
      ],
    },
    {
      id: "c6s4",
      atlasTime: "1938-09-29",
      lines: [
        { t: "一九三八年九月二十九日，中共扩大的六届六中全会在延安桥儿沟召开。", event: "sixth-plenum-1938-09", zoom: 7.5, lng: 109.5, lat: 36.6 },
        { t: "毛泽东作《论新阶段》报告，首次提出马克思主义中国化的命题。", event: "sixth-plenum-1938-09", date: "1938-10-15" },
        { t: "全会强调统一战线中的独立自主，决定撤销长江局，设立南方局和中原局。", event: "sixth-plenum-1938-09", date: "1938-11-06" },
      ],
    },
  ],
};

export const ch7 = {
  id: "c7",
  title: { zh: "第七章 正面战场：拉锯与苦战", en: "Chapter 7: Attrition on the Front Lines" },
  music: "audio/music/aj-07.m4a",
  segments: [
    {
      id: "c7s1",
      atlasTime: "1939-03-17",
      lines: [
        { t: "一九三九年三月，日军进攻江西南昌，中国第九战区部队抵抗，三月二十七日南昌沦陷。", event: "japanese-nanchang-1939-03", bind: "nanchang-fall-1939-03", zoom: 7.2, lng: 115.9, lat: 28.7 , toDate: "1939-03-27" },
        { t: "五月，日军第十一军进攻湖北随县、枣阳，随枣会战爆发。", event: "suizao-1939-05", bind: ["zaoyang-fall-1939-05"], zoom: 7.2, lng: 113.4, lat: 31.7 },
        { t: "中国第五战区部队依托地形逐次抵抗，至五月下旬恢复原阵地。", event: "suizao-1939-05", date: "1939-05-24" },
      ],
    },
    {
      id: "c7s2",
      atlasTime: "1939-09-14",
      lines: [
        { t: "九月十四日，日军向湖南新墙河一线发起进攻，第一次长沙会战开始。", event: "changsha-1939-09", zoom: 7.3, lng: 113.2, lat: 28.8 },
        { t: "第九战区部队逐次阻击，诱敌深入后侧击、反击，十月初迫使日军退回原阵地。", event: "changsha-1939-09", date: "1939-10-08" },
      ],
    },
    {
      id: "c7s3",
      atlasTime: "1939-11-15",
      lines: [
        { t: "一九三九年十一月十五日，日军在广西钦州湾登陆。", event: "qinzhou-bay-landing-1939-11", zoom: 7.2, lng: 108.6, lat: 22.2 , toDate: "1939-11-24" },
        { t: "十一月二十四日，南宁沦陷。", event: "nanning-fall-1939-11" , toDate: "1939-12-04" },
        { t: "十二月，中国军队调集兵力反攻，第5军等部在昆仑关与日军反复争夺。", event: "kunlun-1939-12", zoom: 7.5, lng: 108.3, lat: 23.1 },
        { t: "中国军队最终于一九四〇年一月收复昆仑关，击毙日军旅团长中村正雄。", event: "kunlun-1939-12", date: "1940-01-11" },
      ],
    },
    {
      id: "c7s4",
      atlasTime: "1940-05-01",
      lines: [
        { t: "一九四〇年五月，日军第十一军向枣阳、襄阳、宜昌进攻，枣宜会战爆发。", event: "zaoyi-1940-05", bind: ["xiangyang-fall-1940-06"], zoom: 7, lng: 111.8, lat: 31.2 },
        { t: "五月十六日，第33集团军总司令张自忠在宜城南瓜店被围，力战殉国。", event: "zhang-zizhong-died-1940-05" },
        { t: "六月十二日，宜昌沦陷，长江上游门户被日军控制，重庆受到更大威胁。", event: "yichang-fall-1940-06" },
      ],
    },
    {
      id: "c7s5",
      atlasTime: "1941-03-15",
      lines: [
        { t: "一九四一年三月，日军进攻江西上高，上高会战爆发。", event: "shanggao-1941-03", zoom: 7.5, lng: 115, lat: 28.3 },
        { t: "中国军队依托地形逐次抵抗，诱敌深入后包围反击，至四月上旬收复失地，取得上高会战胜利。", event: "shanggao-1941-03", date: "1941-04-09" },
        { t: "五月，日军集中兵力围攻山西南部中条山，中国守军补给困难、协同不足，遭受重大损失。", event: "zhongtiaoshan-1941-05", zoom: 7, lng: 111.7, lat: 35.2 },
        { t: "部分部队南渡黄河突围，这是抗战中期正面战场的一次严重失利。", event: "zhongtiaoshan-1941-05", date: "1941-06-15" },
      ],
    },
  ],
};

export const ch8 = {
  id: "c8",
  title: { zh: "第八章 华北敌后与百团大战", en: "Chapter 8: North China Guerrillas and the Hundred Regiments" },
  music: "audio/music/aj-08.m4a",
  segments: [
    {
      id: "c8s1",
      atlasTime: "1939-04-23",
      lines: [
        { t: "一九三九年四月，八路军第120师在河北河间齐会地区围歼日军吉田大队。", event: "qihui-1939-04", zoom: 7.5, lng: 116.1, lat: 38.4 },
        { t: "日军施放毒气，贺龙等二十余人中毒；白求恩率医疗队在前线连续工作六十九小时，实施手术一百一十五例。", event: "qihui-1939-04", date: "1939-04-25" },
        { t: "这是八路军在平原地区首次大量歼敌的范例。", event: "qihui-1939-04", date: "1939-04-25" },
        { t: "十一月，晋察冀军区部队在河北涞源黄土岭设伏，击毙日军旅团长阿部规秀中将。", event: "huangtuling-1939-11", zoom: 7.5, lng: 114.8, lat: 39.3 },
        { t: "阿部规秀是抗战期间被八路军击毙的日军最高级别将领之一。", event: "huangtuling-1939-11", date: "1939-11-07" },
      ],
    },
    {
      id: "c8s2",
      atlasTime: "1940-03-30",
      lines: [
        { t: "一九四〇年三月三十日，汪精卫在日本扶植下于南京成立伪国民政府。", event: "wang-puppet-government-1940-03", zoom: 7.5, lng: 118.8, lat: 32.06 },
        { t: "重庆国民政府发布讨伐令，宣布汪伪政权无效，并通缉汪精卫。", event: "wang-puppet-government-1940-03", date: "1940-03-30" },
      ],
    },
    {
      id: "c8s3",
      atlasTime: "1940-08-20",
      lines: [
        { t: "一九四〇年八月二十日，八路军在华北发动大规模交通破袭战，百团大战爆发。", event: "hundred-regiments-1940-08", zoom: 7.2, lng: 113.4, lat: 37.8 },
        { t: "第一阶段破袭正太铁路，娘子关、井陉煤矿等地都成为攻击目标。", event: "hundred-regiments-1940-08", date: "1940-09-10", bind: ["zhengtai-1940", "jingxing-coal-1937-10"] },
        { t: "九月，第二阶段扩大战果；十月，关家垴战斗在山西武乡打响。", event: "guanjianao-1940-10", zoom: 7.5, lng: 112.9, lat: 36.9 },
        { t: "到一九四一年一月，百团大战历时五个多月结束，八路军在华北给予日军沉重打击。", event: "hundred-regiments-1940-08", date: "1941-01-24", zoom: 7.2, lng: 113.4, lat: 37.8 },
      ],
    },
    {
      id: "c8s4",
      atlasTime: "1941-09-25",
      lines: [
        { t: "一九四一年九月，日军对晋察冀根据地大扫荡，狼牙山五壮士在河北易县掩护主力转移，弹尽后纵身跳崖。", event: "langyashan-1941-09", zoom: 7.8, lng: 115.2, lat: 39.2 },
        { t: "十一月，黄崖洞保卫战在山西黎城打响，八路军依托地形坚守。", event: "huangyadong-1941-11", zoom: 7.6, lng: 113.4, lat: 36.6 },
        { t: "黄崖洞是八路军兵工基地，保卫战持续多日，最终守住阵地。", event: "huangyadong-1941-11", date: "1941-11-10" },
      ],
    },
  ],
};

export const ch9 = {
  id: "c9",
  title: { zh: "第九章 新四军与华南敌后", en: "Chapter 9: The New Fourth Army and South China" },
  music: "audio/music/aj-09.m4a",
  segments: [
    {
      id: "c9s1",
      atlasTime: "1937-10-12",
      lines: [
        { t: "一九三七年十月十二日，国民政府军事委员会宣布，南方八省红军游击队改编为国民革命军陆军新编第四军。", event: "new-fourth-army-formed-1937-10", zoom: 7.2, lng: 114.3, lat: 30.6 },
        { t: "新四军军部在汉口组建，叶挺任军长，项英任副军长，在华中敌后展开游击战争。", event: "new-fourth-army-formed-1937-10", date: "1937-10-12" },
      ],
    },
    {
      id: "c9s2",
      atlasTime: "1940-10-04",
      lines: [
        { t: "一九四〇年十月，新四军苏北指挥部在江苏泰兴黄桥反击国民党军韩德勤部，取得黄桥战役胜利。", event: "huangqiao-1940-10", zoom: 7.8, lng: 120.2, lat: 32.2 },
        { t: "一九四一年一月，新四军军部及皖南部队在安徽泾县茂林遭国民党军围攻，损失惨重，史称皖南事变。", event: "wannan-incident-1941-01", zoom: 7.6, lng: 118.2, lat: 30.5 },
        { t: "一月二十日，中共中央军委在延安发布重建新四军军部命令，任命陈毅为代理军长，刘少奇为政治委员。", event: "new-fourth-army-rebuild-order-1941-01", zoom: 6.5, lng: 109.5, lat: 36.6 },
        { t: "一月二十五日，新四军在江苏盐城重建军部，全军整编为七个师又一个独立旅，共九万余人。", event: "new-fourth-army-rebuild-1941-01", zoom: 7.5, lng: 120.2, lat: 33.4 },
      ],
    },
    {
      id: "c9s3",
      atlasTime: "1938-12-05",
      lines: [
        { t: "一九三八年十二月五日，琼崖工农红军游击队在海南琼山云龙改编为抗日独立队，冯白驹任队长。", event: "qiongya-independent-1938-12", zoom: 7.2, lng: 110.3, lat: 19.7 },
        { t: "一九四〇年九月，广东人民抗日游击队第五大队在宝安、惠阳一带建立东江抗日根据地。", event: "dongjiang-base-1940-09", bind: "dongjiang-column-1943-12", zoom: 7.4, lng: 114.2, lat: 22.7 },
        { t: "一九四一年十二月二十五日，香港沦陷。", event: "hongkong-fall-1941-12", zoom: 7.6, lng: 114.15, lat: 22.3 },
        { t: "同月，广东人民抗日游击队营救何香凝、茅盾等文化界人士及爱国民主人士撤离香港。", event: "dongjiang-rescue-1941-12" },
        { t: "一九四二年二月，港九大队在香港西贡成立，活动于港九地区。", event: "gangjiu-brigade-1942-02" },
      ],
    },
    {
      id: "c9s4",
      atlasTime: "1943-12-02",
      lines: [
        { t: "一九四三年十二月二日，广东人民抗日游击队东江纵队在广东惠阳成立，曾生任司令员，尹林平任政治委员。", event: "dongjiang-column-1943-12", zoom: 7.4, lng: 114.4, lat: 22.8 },
        { t: "此后，东江纵队等华南抗日武装在敌后坚持斗争。", event: "dongjiang-column-1943-12", date: "1943-12-02" },
      ],
    },
  ],
};

export const ch10 = {
  id: "c10",
  title: { zh: "第十章 雪原密林：东北抗联", en: "Chapter 10: The Northeast Anti-Japanese United Army" },
  music: "audio/music/aj-10.m4a",
  segments: [
    {
      id: "c10s1",
      atlasTime: "1936-02-20",
      lines: [
        { t: "九一八以后，东北抗日武装从义勇军、反日游击队发展到东北人民革命军。", date: "1936-02-20", zoom: 6.8, lng: 127, lat: 45 },
        { t: "一九三六年二月二十日，杨靖宇、赵尚志、周保中等人发表宣言，将东北各抗日部队统一改编为东北抗日联军。", event: "united-army-founding-1936-02", zoom: 6.6, lng: 129.5, lat: 46.3 },
        { t: "到一九三七年秋，抗联编成十一个军，鼎盛时约三万人。", event: "united-army-founding-1936-02", date: "1936-02-20" },
        { t: "一九三六年七月，抗联第一路军在吉林金川河里成立，杨靖宇任总司令兼政委。", event: "first-route-army-1936-07", zoom: 7.2, lng: 126.4, lat: 42.6 },
        { t: "八月二日，赵一曼在珠河英勇就义，年仅三十一岁，留下遗书：母亲不用千言万语来教育你，就用实行来教育你。", event: "zhao-yiman-1936-08", zoom: 7.5, lng: 127.9, lat: 45.2 },
      ],
    },
    {
      id: "c10s2",
      atlasTime: "1938-10-20",
      lines: [
        { t: "一九三八年十月，东北抗联第五军妇女团冷云等八名女战士，在乌斯浑河边为掩护主力突围，弹尽后涉河殉国。", event: "eight-women-wusihun-1938-10", zoom: 7.2, lng: 129.6, lat: 45.7 },
        { t: "她们中年龄最大的冷云二十三岁，最小的王惠民只有十三岁。", date: "1938-10-20" },
        { t: "一九四〇年二月，杨靖宇在濛江被日伪军包围，孤身周旋五昼夜，身中数弹牺牲，年三十五岁。", event: "yang-jingyu-1940-02", zoom: 7.4, lng: 127, lat: 42.4 },
        { t: "日军剖开遗体，发现他的胃肠里只有草根、树皮和棉絮。", event: "yang-jingyu-1940-02", date: "1940-02-23" },
        { t: "一九四二年二月十二日，赵尚志在梧桐河被日特从背后开枪击伤，被俘后牺牲，年三十四岁。", event: "zhao-shangzhi-1942-02", zoom: 7.2, lng: 130.5, lat: 47.6 },
      ],
    },
    {
      id: "c10s3",
      atlasTime: "1942-08-01",
      lines: [
        { t: "一九四二年八月一日，东北抗日联军教导旅在苏联伯力北野营成立，周保中任旅长，李兆麟任政治委员。", event: "antl-training-brigade-1942-08", zoom: 6.5, lng: 135, lat: 48.5 },
        { t: "全旅一千余人，对外番号苏联远东方面军独立第八十八步兵旅，继续整训并派遣小分队回东北侦察作战。", event: "antl-training-brigade-1942-08", date: "1942-08-01" },
        { t: "从杨靖宇、赵尚志到无数无名战士，东北抗联在冰天雪地中坚持了十四年。", event: "antl-training-brigade-1942-08", date: "1942-08-01" },
      ],
    },
  ],
};
