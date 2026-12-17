// 长征纪录片级讲解 · 第四、五章

export const ch4 = {
  id: "c4",
  title: { zh: "第四章 四渡赤水：运动战的巅峰", en: "Chapter 4: Four Crossings of the Chishui" },
  music: "audio/music/lm-04.m4a",
  segments: [
    {
      id: "c4s1",
      atlasTime: "1935-01-28",
      lines: [
        { t: "四十万敌军，围三万红军。", date: "1935-01-28", zoom: 7.5, lng: 106, lat: 28.27 },
        { t: "红军要在他们中间，走出一个来回。", date: "1935-01-28" },
        { t: "一九三五年一月二十八日，贵州土城青杠坡。", event: "tucheng-1935-01" },
        { t: "红军盯上了尾追的川军郭勋祺部。", date: "1935-01-28" },
        { t: "战前判断当面川军约两个旅、四个团、五千人，打起来才发现是六个团、一万多人。", event: "kmt-chuan-tucheng-1935-01" },
      ],
    },
    {
      id: "c4s1b",
      atlasTime: "1935-01-28",
      lines: [
        { t: "川军一度逼近军委指挥部，朱德、刘伯承亲上前线，干部团拼死反击，才稳住阵地。", event: "tucheng-1935-01" },
        { t: "这一仗没有打赢。", date: "1935-01-28" },
        { t: "当天晚上，中革军委决定：放弃在泸州上游北渡长江，改从土城、元厚西渡赤水。", date: "1935-01-28" },
      ],
    },
    {
      id: "c4s2",
      atlasTime: "1935-01-29",
      routeAnimation: { entityId: "central-red-army", startDate: "1935-01-29", endDate: "1935-02-05" },
      lines: [
        { t: "一月二十九日拂晓，红军从浑溪口、蔡家沱、沙沱、川祖庙等渡口西渡赤水河。", event: "yidu-chishui-1935-01", bind: ["ferry-tucheng-hunxikou-1935", "ferry-tucheng-caijiatuo-1935", "ferry-yuanhou-1935"] },
        { t: "这是第一次渡赤水。", event: "yidu-chishui-1935-01", date: "1935-01-29", bind: ["zhaxi-meeting-1935-02", "kmt-sichuan-gulin-blockade-1935-03", "kmt-central-west-pursuit-1935-03"] },
        { t: "红军进入四川古蔺、叙永，随后转进云南扎西。", event: "zhaxi-meeting-1935-02", date: "1935-02-05" },
        { t: "蒋介石以为红军要北渡长江，急令各路大军向川南合围。", date: "1935-02-05", bind: ["kmt-central-west-pursuit-1935-03", "kmt-sichuan-gulin-blockade-1935-03"], zoom: 7.6, lng: 105.55, lat: 28.25 },
      ],
    },
    {
      id: "c4s3",
      atlasTime: "1935-02-05",
      lines: [
        { t: "一九三五年二月，云南威信。", event: "zhaxi-meeting-1935-02" },
        { t: "中央政治局在水田寨、大河滩、扎西镇连续开会，统称扎西会议。", date: "1935-02-05" },
        { t: "二月五日，在川滇黔交界一个叫鸡鸣三省的地方，中央政治局常委会决定由张闻天代替博古负总责；会议还明确，毛泽东在军事指挥上帮助周恩来。", event: "jiming-sansheng-1935-02", date: "1935-02-05" },
        { t: "二月八日，扎西会议通过《遵义会议决议》。", event: "zhaxi-meeting-1935-02", date: "1935-02-08" },
        { t: "决议在总结第五次反“围剿”失败的教训时，还专门讲到福建事变。", date: "1935-02-08" },
        { t: "后来党史在总结这段教训时说：没有抓住福建事变的机会，在军事上同十九路军直接配合，是失去了一个宝贵的机会。", event: "zhaxi-meeting-1935-02", date: "1935-02-08" },
        { t: "同时，红军整编部队，缩编机关，轻装前进。", date: "1935-02-10" },
        { t: "扎西会议还决定：回师东进，再渡赤水，打回遵义去。", date: "1935-02-11", bind: "zunyi-1935-01", zoom: 7.2, lng: 105.85, lat: 28 },
      ],
    },
    {
      id: "c4s4",
      atlasTime: "1935-02-18",
      routeAnimation: { entityId: "central-red-army", startDate: "1935-02-18", endDate: "1935-02-21" },
      lines: [
        { t: "一九三五年二月十八日到二十一日，红军从太平渡、二郎滩、九溪口、淋滩东渡赤水。", event: "erdu-chishui-1935-02", bind: ["ferry-taipingdu-1935", "ferry-jiuxikou-1935", "ferry-laoguatuo-1935", "ferry-erlangtan-1935", "ferry-lintan-1935"] },
        { t: "这是第二次渡赤水。", date: "1935-02-19" },
        { t: "敌人以为红军还在川南，红军却已经杀回黔北。", date: "1935-02-19" },
        { t: "这一次回师，是要打回遵义，把敌人从川南调回来。", date: "1935-02-19" },
        { t: "二月二十四日，红军攻占桐梓，直逼娄山关。", event: "tongzi-1935-02", date: "1935-02-24" },
      ],
    },
    {
      id: "c4s5",
      atlasTime: "1935-02-25",
      lines: [
        { t: "一九三五年二月二十五日，娄山关。", event: "loushanguan-1935-02" },
        { t: "红三军团在彭德怀、杨尚昆指挥下主攻娄山关，红一军团一部配合。", event: "loushanguan-1935-02" },
        { t: "黔军四个团据险死守。", event: "kmt-guizhou-loushanguan-1935-02" },
        { t: "红军反复冲锋，二十六日占领关口。", date: "1935-02-25" },
        { t: "毛泽东写下《忆秦娥·娄山关》：“雄关漫道真如铁，而今迈步从头越。”", date: "1935-02-26" },
      ],
    },
    {
      id: "c4s6b",
      atlasTime: "1935-02-27",
      lines: [
        { t: "拿下娄山关，红军乘胜向遵义追击。", event: "zunyi-campaign-1935-02", date: "1935-02-27" },
        { t: "遵义城下，红三军团参谋长邓萍靠前指挥，被冷枪击中，牺牲时二十七岁。", event: "deng-ping-1935-02" },
      ],
    },
    {
      id: "c4s6",
      atlasTime: "1935-02-27",
      lines: [
        { t: "二月二十七日夜到二十八日晨，红军重占遵义，又在城南红花岗、老鸦山一带，迎击吴奇伟纵队的反扑，阵地反复易手。", event: "honghuagang-1935-02" },
        { t: "这一仗，红军击溃吴奇伟两个师，追到乌江边。", event: "kmt-wuqiwei-counterattack-1935-02", date: "1935-02-28" },
        { t: "遵义战役是长征以来最大的一次胜利，红军士气大振。", date: "1935-02-28" },
      ],
    },
    {
      id: "c4s7",
      atlasTime: "1935-03-02",
      lines: [
        { t: "一九三五年三月二日，蒋介石由汉口飞抵重庆。", event: "kmt-chongqing-command-1935-03" },
        { t: "他电令川黔各军由他统一指挥，编成第二路军，龙云任总司令，薛岳任前敌总指挥。", event: "kmt-chongqing-command-1935-03", date: "1935-03-03" },
        { t: "国民党军改取堡垒主义，在遵义、鸭溪、白腊坎、长干山、枫香坝、茅台一线筑碉封锁，想把红军困死在黔北。", event: "kmt-yaxi-bailakan-blockade-1935-03", date: "1935-03-05", toDate: "1935-03-05" },
      ],
    },
    {
      id: "c4s7b",
      atlasTime: "1935-03-03",
      lines: [
        { t: "四川王刘湘一边派郭勋祺追击，一边留着自己的家底。", event: "kmt-chuan-command-1935-03", date: "1935-03-05", bind: ["kmt-chuan-tucheng-1935-01"], zoom: 7.5, lng: 105.6, lat: 28.5 },
        { t: "国民党军几十万人，各有各的算盘。", date: "1935-03-05" },
      ],
    },
    {
      id: "c4s8",
      atlasTime: "1935-03-10",
      lines: [
        { t: "三月十日，遵义苟坝。", event: "gouba-meeting-1935-03" },
        { t: "此前，中革军委刚成立前敌司令部，朱德任司令员，毛泽东任政委。", date: "1935-03-10", bind: ["qianli-command-yaxi-1935-03"], zoom: 8, lng: 106.6664, lat: 27.5825 },
        { t: "中央政治局召开扩大会议，讨论要不要进攻打鼓新场。", date: "1935-03-10" },
        { t: "多数人主张打。", event: "gouba-meeting-1935-03" },
        { t: "毛泽东认为，打鼓新场周围有国民党军八个师，打进去就出不来。", date: "1935-03-10" },
        { t: "会上一度表决撤销毛泽东的政委职务。", date: "1935-03-11" },
        { t: "当天夜里，他提着马灯去找周恩来、朱德，说服他们暂缓进攻。", date: "1935-03-11" },
        { t: "第二天，会议重新讨论，决定放弃打鼓新场。", date: "1935-03-12" },
        { t: "随后成立毛泽东、周恩来、王稼祥三人军事小组。", date: "1935-03-12" },
      ],
    },
    {
      id: "c4s9",
      atlasTime: "1935-03-11",
      lines: [
        { t: "三月十一日，川军三个旅进占遵义，红军在遵义西南的机动空间被压缩。", event: "kmt-sichuan-occupy-zunyi-1935-03", date: "1935-03-11", bind: ["zunyi-1935-01"], zoom: 8, lng: 106.92, lat: 27.72 },
        { t: "国民党中央军周浑元纵队退到鲁班场，构筑工事，坚守不出。", event: "kmt-lubanchang-defense-1935-03", date: "1935-03-11" },
        { t: "红军放弃打鼓新场，把目标转向鲁班场的周浑元纵队。", date: "1935-03-12" },
        { t: "三月十五日，红军向鲁班场发起进攻。", event: "lubanchang-1935-03", date: "1935-03-15" },
        { t: "敌人碉堡密集，火力猛烈，激战一天，未能攻克。", date: "1935-03-15" },
        { t: "红军伤亡四百八十余人，歼敌四百余人。", date: "1935-03-16" },
        { t: "这一仗没打好，却逼出了下一步：三渡赤水。", date: "1935-03-16" },
      ],
    },
    {
      id: "c4s10",
      atlasTime: "1935-03-16",
      routeAnimation: { entityId: "central-red-army", startDate: "1935-03-16", endDate: "1935-03-18" },
      lines: [
        { t: "一九三五年三月十六日到十七日，红军在茅台的中渡口、下渡口、银滩，第三次西渡赤水。", event: "sandu-chishui-1935-03", bind: "ferry-maotai-1935", zoom: 9 },
        { t: "三渡是故意做大动作，好把国民党军主力引向川南。", date: "1935-03-16" },
        { t: "这一次，红军大张旗鼓：架浮桥、点灯火、白天渡河，让敌人看见。", date: "1935-03-16" },
        { t: "蒋介石果然判断红军又要北渡长江，令周浑元、吴奇伟主力向古蔺追击，川军潘文华部在叙永、古蔺防堵，滇军孙渡纵队在毕节截击。", event: "kmt-central-west-pursuit-1935-03", date: "1935-03-17", bind: "kmt-sichuan-gulin-blockade-1935-03", zoom: 8, lng: 105.55, lat: 27.95 },
        { t: "川军郭勋祺部也由茅台西渡，尾追红军。", event: "kmt-guo-xunqi-west-pursuit-1935-03" },
      ],
    },
    {
      id: "c4s11",
      atlasTime: "1935-03-19",
      lines: [
        { t: "红军进入古蔺、叙永地区，却不再北上。", event: "zhenlongshan-1935-03" },
        { t: "三月十九日，红一军团以一个团伪装主力，奔袭镇龙山、明科岭，击溃川军魏楷部廖九甫团，续进大村、铁厂、两河口，佯攻古蔺。", event: "zhenlongshan-1935-03", bind: "kmt-central-west-pursuit-1935-03" },
        { t: "国民党军各路都被吸引到川南。", date: "1935-03-19" },
        { t: "蒋介石在日记里一连几天追问：红军到底要往哪里去？", date: "1935-03-19" },
        { t: "红军主力却在古蔺附近的山沟里隐蔽集结，等待东渡的时机。", date: "1935-03-20" },
      ],
    },
    {
      id: "c4s12",
      atlasTime: "1935-03-21",
      routeAnimation: { entityId: "central-red-army", startDate: "1935-03-21", endDate: "1935-03-22" },
      lines: [
        { t: "一九三五年三月二十一日到二十二日，红军从二郎滩、太平渡、九溪口、淋滩，第四次渡过赤水。", event: "sidu-chishui-1935-03", zoom: 8 },
        { t: "四渡是趁敌人西调，突然掉头南下，把追兵甩在赤水河两岸。", date: "1935-03-22" },
        { t: "四渡赤水，红军在川黔滇边境来回穿插，把几十万国民党军拖得晕头转向。", date: "1935-03-22" },
        { t: "等到敌人明白过来，红军已经直逼乌江。", date: "1935-03-24", bind: ["south-wujiang-1935-03", "kmt-fake-telegram-move-1935-03"], zoom: 7.5, lng: 106.3, lat: 27.65 },
      ],
    },
    {
      id: "c4s13",
      atlasTime: "1935-03-26",
      lines: [
        { t: "一九三五年三月二十六日凌晨一时，朱德决定：主力改经长干山与枫香坝之间南下。", event: "changgan-fengxiang-attempt-1935-03" },
        { t: "但国民党军已经在那一线筑好碉堡。", event: "changgan-fengxiang-attempt-1935-03" },
        { t: "红军当天与周浑元部激战，行动受阻。", date: "1935-03-26" },
        { t: "二十七日清晨，朱德紧急电令：改由鸭溪、白腊坎之间，向西南转移。", date: "1935-03-27" },
      ],
    },
    {
      id: "c4s14",
      atlasTime: "1935-03-28",
      lines: [
        { t: "鸭溪、白腊坎之间，是国民党军“遵仁封锁线”上遵义到仁怀两段防线的交接处。", event: "kmt-yaxi-bailakan-blockade-1935-03", date: "1935-03-27", toDate: "1935-03-27" },
        { t: "三月二十七日，红一军团首先在这里撕开缺口，进至鸭溪底坝。", event: "yaxi-bailakan-breakthrough-1935-03", date: "1935-03-27" },
        { t: "随后，红军从缺口南下，经鸭溪、安底进至沙土。", event: "yaxi-bailakan-breakthrough-1935-03", date: "1935-03-28" },
        { t: "二十九日，党中央和中革军委进驻沙土，在胡家大院设渡江指挥所。", date: "1935-03-29" },
      ],
    },
    {
      id: "c4s15",
      atlasTime: "1935-03-30",
      lines: [
        { t: "三月三十日，红军在沙土开会。", event: "shatu-meeting-fake-telegram-1935-03" },
        { t: "情报显示，周浑元、吴奇伟主力正南下，先头已到泮水。", event: "kmt-fake-telegram-move-1935-03", date: "1935-03-30" },
        { t: "军委二局局长曾希圣提出：冒充蒋介石的电报，把这两路敌人调开。", event: "shatu-meeting-fake-telegram-1935-03" },
        { t: "毛泽东、周恩来、王稼祥、朱德采纳了这个建议。", date: "1935-03-30" },
        { t: "假电命令周浑元、吴奇伟西开泮水、打鼓新场方向。", event: "kmt-fake-telegram-move-1935-03", date: "1935-03-30" },
        { t: "敌人果然照办，三十一日进到打鼓新场。", event: "kmt-fake-telegram-move-1935-03", date: "1935-03-31" },
        { t: "红军赢得了渡江的时间。", date: "1935-03-31" },
        { t: "这几天，蒋介石在贵阳督战，部署东西南北四线，却不知道红军已经从缝隙里穿了出去。", event: "kmt-guiyang-command-1935-03", date: "1935-03-31" },
        { t: "下一个目标，是南渡乌江，再图金沙江。", date: "1935-03-31" },
      ],
    },
  ],
};

export const ch5 = {
  id: "c5",
  title: { zh: "第五章 南渡乌江到金沙江：跳出包围圈", en: "Chapter 5: Out of the Ring" },
  music: "audio/music/lm-05.m4a",
  segments: [
    {
      id: "c5s1",
      atlasTime: "1935-03-29",
      lines: [
        { t: "乌江以北是追兵，以南是空虚的贵阳。", date: "1935-03-29", zoom: 8, lng: 106.58, lat: 27.27 },
        { t: "红军要做的，是让蒋介石替他们调开自己的部队。", date: "1935-03-29" },
        { t: "一九三五年三月二十九日，红一军团先遣部队赶到贵州金沙县后山乌江边。", event: "wujiang-bridgehead-1935-03" },
        { t: "当夜，红三团袭击江口、大塘、梯子岩三个渡口，击溃守军，工兵连夜架起浮桥。", event: "wujiang-bridgehead-1935-03" },
        { t: "三月三十一日凌晨，朱德发出渡江部署：红一军团、军委纵队、红三军团从早晨到下午，分批过江。", event: "south-wujiang-1935-03" },
        { t: "四月一日中午，红五军团渡江完毕。", event: "south-wujiang-1935-03", date: "1935-04-01" },
        { t: "中央红军主力全部进入息烽，把国民党军主力甩在乌江以北。", date: "1935-04-01" },
      ],
    },
    {
      id: "c5s2",
      atlasTime: "1935-03-31",
      lines: [
        { t: "从三月三十日起，红五军团担起了渡江的最后掩护。", event: "wujiang-rear-guard-1935-03" },
        { t: "军委电令他们在苦茶园构筑工事，节节抗击，最后扼守大南头、狗场、沙土。", event: "wujiang-rear-guard-1935-03" },
        { t: "三十一日，军团部在苦茶园与周浑元部别动队遭遇。", event: "kmt-kuchayuan-1935-03", date: "1935-03-31", bind: ["wujiang-rear-guard-1935-03"], zoom: 8, lng: 106.43, lat: 27.4 },
        { t: "他们边打边撤，一直守到四月一日主力全部过江。", date: "1935-04-01", bind: ["wujiang-rear-guard-1935-03"] },
      ],
    },
    {
      id: "c5s3",
      atlasTime: "1935-04-02",
      routeAnimation: { entityId: "central-red-army", startDate: "1935-04-02", endDate: "1935-04-09" },
      lines: [
        { t: "过了乌江，红军直逼贵阳。", event: "guiyang-feint-1935-04" },
        { t: "四月二日，红军以一部佯攻息烽，主力进至扎佐、狗场，前锋逼近贵阳。", date: "1935-04-02" },
        { t: "蒋介石正在贵阳，城里只有四个团。", event: "kmt-yunnan-relief-guiyang-1935-04", date: "1935-04-02" },
        { t: "他急调滇军孙渡纵队星夜驰援。", date: "1935-04-02" },
        { t: "滇军一出云南，红军西进的道路就空了。", date: "1935-04-05" },
      ],
    },
    {
      id: "c5s4",
      atlasTime: "1935-04-05",
      lines: [
        { t: "中央红军主力南渡乌江时，红九军团奉命留在北岸，伪装主力、牵制敌人，没能跟上大队。", event: "laomukong-1935-04" },
        { t: "四月五日，他们在贵州金沙老木孔，被黔军五个团追上。", event: "kmt-laomukong-1935-04", date: "1935-04-05", bind: ["laomukong-1935-04"], zoom: 8, lng: 106.54, lat: 27.49 },
        { t: "军团长罗炳辉、政委何长工集中兵力，伏击敌军指挥部，反败为胜，然后单独西进。", event: "laomukong-1935-04", date: "1935-04-05", bind: ["kmt-laomukong-1935-04"], zoom: 8, lng: 106.54, lat: 27.49 },
      ],
    },
    {
      id: "c5s5",
      atlasTime: "1935-04-16",
      lines: [
        { t: "四月九日，趁敌军向贵阳以东集中，红一、三、五军团和军委纵队从贵阳到龙里之间约三十华里宽的地段穿过，向西南的云南方向急进。", event: "longli-feint-1935-04", date: "1935-04-09", bind: "guiyang-feint-1935-04", zoom: 9, lng: 106.79, lat: 26.55 },
        { t: "部队每天走约六十公里，把几十万国民党军甩在黔东山区。", event: "longli-feint-1935-04", date: "1935-04-09", zoom: 9, lng: 106.79, lat: 26.55 },
        { t: "蒋介石聚歼红军于黔东的计划，又宣告破灭。", date: "1935-04-09" },
        { t: "一九三五年四月，红军进入贵州西南。", event: "beipanjiang-1935-04" },
        { t: "四月十六日，红军抢渡北盘江，进至黔西南的贞丰、兴仁一带。", event: "beipanjiang-1935-04" },
        { t: "这里是少数民族聚居区，山高路险，国民党军追兵被远远甩在后面。", event: "beipanjiang-1935-04", date: "1935-04-18", zoom: 8, lng: 105.6, lat: 25.45 },
      ],
    },
    {
      id: "c5s6",
      atlasTime: "1935-04-27",
      lines: [
        { t: "四月二十七日，红军逼近昆明。", event: "kunming-feint-1935-04" },
        { t: "昆明城内空虚，龙云急调各地民团守城，又令滇军回援。", event: "kunming-feint-1935-04" },
        { t: "红军要的就是这个效果：把滇军调回，金沙江就空了。", date: "1935-04-28", bind: ["jinsha-1935-05"], zoom: 7.4, lng: 102.65, lat: 25.9 },
      ],
    },
    {
      id: "c5s7",
      atlasTime: "1935-04-28",
      routeAnimation: { entityId: "central-red-army", startDate: "1935-04-28", endDate: "1935-04-30" },
      lines: [
        { t: "四月二十八日，云南寻甸鲁口哨。", event: "lukoushao-1935-04" },
        { t: "中共中央、中革军委开会，决定立即北渡金沙江。", date: "1935-04-28" },
        { t: "四月二十九日，中革军委发出《关于野战军速渡金沙江转入川西建立苏区的指示》。", event: "lukoushao-1935-04" },
        { t: "红一军团抢龙街渡，红三军团抢洪门渡，军委纵队直奔皎平渡。", event: "ferry-jiaopingdu-1935-05", date: "1935-05-03", bind: ["ferry-longjie-1935-05", "ferry-hongmendu-1935-05"], zoom: 7.7, lng: 102.35, lat: 25.95 },
        { t: "三路并进，只要一路成功，全军就能过江。", date: "1935-05-03" },
      ],
    },
    {
      id: "c5s7c",
      atlasTime: "1935-04-29",
      lines: [
        { t: "四月三十日，军委纵队进驻柯渡丹桂村，部署皎平渡。", event: "kedu-1935-04" },
        { t: "五月一日，红一军团先头攻占禄劝；二日，又攻占武定、元谋，随后向龙街渡急进。", event: "lujuan-occupy-1935-05", date: "1935-05-01", bind: ["wuding-occupy-1935-05", "yuanmou-occupy-1935-05"], zoom: 8, lng: 102.2, lat: 25.7, toDate: "1935-05-02" },
      ],
    },
    {
      id: "c5s7b",
      atlasTime: "1935-05-02",
      lines: [
        { t: "五月二日，红九军团攻克会泽，把追兵引向滇东。", event: "huize-1935-05", zoom: 7.9, lng: 103.05, lat: 26.35 },
      ],
    },
    {
      id: "c5s8",
      atlasTime: "1935-05-03",
      routeAnimation: { entityId: "central-red-army", startDate: "1935-05-03", endDate: "1935-05-09" },
      lines: [
        { t: "一九三五年五月三日，云南禄劝皎平渡。", event: "jinsha-1935-05", zoom: 9 },
        { t: "红军找到六条木船、三十七名船工，昼夜不停摆渡。", event: "ferry-jiaopingdu-1935-05" },
        { t: "与此同时，红一军团在龙街渡架桥未成，留下少量部队继续佯渡。", event: "ferry-longjie-1935-05", date: "1935-05-03", bind: ["ferry-jiaopingdu-1935-05"], zoom: 7.4, lng: 102.38, lat: 26.22 },
        { t: "红三军团在洪门渡只渡过红十三团，主力也转向皎平渡。", event: "ferry-hongmendu-1935-05", date: "1935-05-04", bind: ["ferry-jiaopingdu-1935-05"] },
        { t: "五月四日，刘伯承在皎平渡设立渡江指挥部，统一调度渡口和船只。", event: "jiaopingdu-command-1935-05", date: "1935-05-04" },
        { t: "红五军团在石板河阻击追兵，守住渡口；红九军团从树桔渡过江。", event: "shibanhe-defense-1935-05", date: "1935-05-04", zoom: 7.8, lng: 102.7, lat: 26.2 },
        { t: "到五月九日，中央红军三万多人全部渡过金沙江。", event: "jinsha-campaign-1935-05", date: "1935-05-09" },
        { t: "等追兵赶到，江边只剩下凿沉的木船和丢弃的器材。", date: "1935-05-09" },
        { t: "前面是大渡河。", date: "1935-05-09", zoom: 6.5, lng: 102.4, lat: 28.9 },
        { t: "七十二年前，太平天国将领石达开的队伍就在大渡河边全军覆没。", date: "1935-05-09" },
      ],
    },
  ],
};
