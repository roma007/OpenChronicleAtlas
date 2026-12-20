// 解放战争 · 第三章 重点进攻与陕北转战（1947）

export const ch2 = {
  id: 'c2',
  title: {
    zh: '第三章 重点进攻与陕北转战（1947）',
    en: 'Chapter 3: The Key Offensives and the Northern Shaanxi Campaign (1947)',
  },
  music: 'audio/music/lw-02.m4a',
  segments: [
    {
      id: 'c2s1',
      lines: [
        { t: '一九四七年三月十三日，国民党军胡宗南部二十余万人从洛川、宜川一线向陕北发动重点进攻，延安保卫战打响。', event: 'kmt-yanan-offensive-1947-03-13', bind: ['yanan-defence-1947-03-13'] },
        { t: '西北野战兵团在延安以南节节抗击，掩护中共中央机关和群众转移。', event: 'yanan-defence-1947-03-13' },
        { t: '三月十九日，中共中央主动撤离延安，毛泽东等开始转战陕北，国民党军随后进入延安城。', event: 'ccp-leave-yanan-1947-03-19', bind: ['kmt-yanan-offensive-1947-03-13'] },
        { t: '国民党军占领延安，并未能消灭中共中央和西北野战兵团，反而背上了沉重包袱。', event: 'ccp-leave-yanan-1947-03-19' },
      ],
    },
    {
      id: 'c2s2',
      lines: [
        { t: '三月二十五日，西北野战兵团在延安东北青化砭地区设伏，全歼国民党军第三十一旅，取得撤出延安后的第一个胜利。', event: 'qinghuabian-1947-03-25' },
        { t: '四月十四日，西北野战兵团在子长县羊马河地区再次设伏，全歼国民党军第一三五旅。', event: 'yangmaju-1947-04-14' },
        { t: '五月四日，西北野战兵团攻克延安东北的蟠龙补给基地，缴获大批粮食和军用物资。', event: 'panlong-1947-05-04' },
        { t: '三战三捷稳定了陕北战局，西北野战兵团由防御逐步转入反攻。', event: 'panlong-1947-05-04' },
      ],
    },
    {
      id: 'c2s3',
      preview: true,
      lines: [
        { t: '一九四七年二月二十日至二十三日，华东野战军在山东莱芜地区包围并全歼国民党军李仙洲集团五万六千余人。', event: 'laiwu-campaign-1947-02-20', bind: ['laiwu-approach-1947-02-10'] },
        { t: '三月，国民党军集中重兵对山东解放区发动重点进攻，企图把华东野战军压在沂蒙山区决战。', event: 'kmt-shandong-offensive-1947-03-15' },
        { t: '五月一日，内蒙古自治政府在王爷庙成立，乌兰夫任主席，成为最早成立的省级民族自治区。', event: 'inner-mongolia-autonomous-1947-05-01' },
        { t: '五月十三日至十六日，华东野战军在蒙阴孟良崮地区全歼国民党军整编第七十四师，击毙师长张灵甫。', event: 'menglianggu-1947-05-13', bind: ['menglianggu-approach-1947-05-12'] },
        { t: '五月二十日，南京等地学生举行反饥饿、反内战、反迫害游行，五二〇运动席卷国统区。', event: 'may-20-movement-1947-05-20' },
      ],
    },
    {
      id: 'c2s4',
      lines: [
        { t: '一九四七年六月三十日夜，刘伯承、邓小平率晋冀鲁豫野战军主力在山东阳谷一带强渡黄河，发起鲁西南战役。', event: 'luyuxi-campaign-1947-06-30' },
        { t: '经郓城、定陶、羊山集等战斗，至七月二十八日共歼敌六万余人，打开了中原门户。', event: 'yangshanjii-1947-07-28', bind: ['luyuxi-campaign-1947-06-30', 'dingtao-campaign-1946-09-03'] },
        { t: '八月七日，刘邓大军分三路南下，越过陇海铁路和黄泛区，开始千里跃进大别山。', event: 'liudeng-dabieshan-1947-08-07' },
        { t: '八月二十二日，陈赓、谢富治率部南渡黄河，挺进豫西，与刘邓大军、华东野战军形成三路大军经略中原的态势。', event: 'chenxie-yuxi-1947-08-22', bind: ['liudeng-dabieshan-1947-08-07', 'shatuji-campaign-1947-09-07', 'shatuji-approach-1947-09-05'] },
        { t: '八月二十三日，刘邓大军先头部队在汝河强行突破国民党军堵击，继续向大别山挺进。', event: 'cross-ruhe-1947-08-23' },
      ],
    },
    {
      id: 'c2s5',
      lines: [
        { t: '七月十七日，中共中央工作委员会在河北平山西柏坡召开全国土地会议，讨论解放区土地改革。', event: 'national-land-conference-1947-07-17' },
        { t: '七月二十一日，中共中央在陕北靖边小河村召开扩大会议，部署战略进攻，决定陈谢兵团挺进豫西。', event: 'xiaohe-meeting-1947-07-21' },
        { t: '会议还研究了土地改革、整党和统一战线等政策，为转入战略进攻作准备。', event: 'xiaohe-meeting-1947-07-21' },
        { t: '八月二十日，西北野战军在米脂沙家店全歼国民党军整编第三十六师，结束了国民党军对陕北的重点进攻。', event: 'shajiadian-1947-08-20' },
        { t: '西北战场由防御转入反攻，中共中央转战陕北的局面逐步好转。', event: 'shajiadian-1947-08-20' },
      ],
    },
  ],
};
