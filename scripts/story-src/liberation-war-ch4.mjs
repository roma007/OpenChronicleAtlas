// 解放战争 · 第五章 战略决战：济南与辽沈（1948.9—11）

export const ch4 = {
  id: 'c4',
  title: {
    zh: '第五章 战略决战：济南与辽沈（1948.9—11）',
    en: 'Chapter 5: The Decisive Campaigns: Jinan and Liaoshen (Sep–Nov 1948)',
  },
  music: 'audio/music/lw-04.m4a',
  segments: [
    {
      id: 'c4s1',
      lines: [
        { t: '一九四八年九月十二日，东北野战军按照「关门打狗」的方针在北宁线锦州外围发起攻势，先后攻克义县、兴城、绥中等地，切断国民党军退路。', event: 'liaoshen-campaign-1948-09-12' },
        { t: '九月十六日，华东野战军对山东济南发起攻坚，经过八昼夜激战，于二十四日攻克济南，全歼守敌十万四千余人。', event: 'jinan-campaign-1948-09-16', bind: ['jinan-approach-1948-09-15'] },
        { t: '十月十日，东北野战军一部在锦州西南塔山地区阻击国民党军东进兵团，坚守阵地六昼夜。', event: 'tashan-battle-1948-10-10' },
        { t: '十月十四日，东北野战军对锦州发起总攻，经过三十一小时激战，于十五日攻克锦州，全歼守敌，封闭了东北国民党军退往关内的通道。', event: 'jinzhou-liberation-1948-10-15', date: '1948-10-14', toDate: '1948-10-15' },
        { t: '锦州失守后，长春守军第六十军军长曾泽生率部起义，其余部队投诚，十月十九日长春和平解放。', event: 'changchun-liberation-1948-10-19' },
      ],
    },
    {
      id: 'c4s2',
      lines: [
        { t: '十月二十四日，东北野战军第十纵队等部在黑山、大虎山地区顽强阻击国民党军廖耀湘兵团，黑山阻击战就此展开。', event: 'heishan-battle-1948-10-24', bind: ['liaoxi-battle-1948-10-28'] },
        { t: '十月二十六日至二十八日，东北野战军主力将廖耀湘兵团合围于黑山、大虎山以东地区，经两日激战全歼该敌，俘廖耀湘。', event: 'liaoxi-battle-1948-10-28' },
        { t: '十一月二日，东北野战军解放沈阳，同日解放营口，辽沈战役胜利结束，东北全境解放。', event: 'shenyang-liberation-1948-11-02' },
        { t: '辽沈战役历时五十余天，共歼灭国民党军四十七万余人，东北成为全国解放战争的巩固后方。', event: 'shenyang-liberation-1948-11-02', bind: ['liaoshen-campaign-1948-09-12'] },
      ],
    },
    {
      id: 'c4s3',
      lines: [
        { t: '辽沈战役结束后，东北野战军主力从锦州、营口、沈阳等地陆续南下，于十一月二十三日经山海关进入关内。', event: 'fourth-army-enters-pass-1948-11-23', bind: ['jinzhou-liberation-1948-10-15', 'shenyang-liberation-1948-11-02'] },
        { t: '入关部队与华北军区部队会合，准备发起平津战役，首先切断北平、天津、张家口、塘沽之间的联系。', event: 'pingjin-campaign-1948-11-29', bind: ['tianjin-liberation-1949-01-15', 'zhangjiakou-encirclement-1948-11-29'] },
        { t: '平津战役采取「围而不打」「隔而不围」的方针，先把国民党军分割包围在北平、天津、张家口、新保安、塘沽五点。', event: 'pingjin-campaign-1948-11-29', bind: ['xinbaoan-battle-1948-12-22'] },
        { t: '东北野战军入关改变了华北兵力对比，使国民党军南撤或西逃的退路被切断。', event: 'pingjin-campaign-1948-11-29' },
      ],
    },
  ],
};
