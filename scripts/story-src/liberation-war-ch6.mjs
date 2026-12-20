// 解放战争 · 第七章 平津战役与华北解放（1948.11—1949.4）

export const ch6 = {
  id: 'c6',
  title: {
    zh: '第七章 平津战役与华北解放（1948.11—1949.4）',
    en: 'Chapter 7: The Pingjin Campaign and the Liberation of North China (Nov 1948–Apr 1949)',
  },
  music: 'audio/music/lw-06.m4a',
  segments: [
    {
      id: 'c6s1',
      lines: [
        { t: '一九四八年十一月二十九日，华北军区第三兵团向张家口外围国民党军发起进攻，平津战役由此开始。', event: 'zhangjiakou-encirclement-1948-11-29', bind: ['zhangjiakou-approach-1948-11-25'] },
        { t: '华北军区部队采取围而不打、隔而不围的做法，把国民党军分割包围在张家口、新保安、北平、天津等孤立据点。', event: 'zhangjiakou-encirclement-1948-11-29', bind: ['pingjin-campaign-1948-11-29', 'tianjin-liberation-1949-01-15'] },
        { t: '十二月二十二日，华北军区第二兵团攻克新保安，全歼国民党军第三十五军，切断北平守军西逃通道。', event: 'xinbaoan-battle-1948-12-22' },
        { t: '十二月二十四日，华北军区部队解放张家口，歼灭国民党军五万余人，察哈尔全境解放。', event: 'zhangjiakou-liberation-1948-12-24' },
      ],
    },
    {
      id: 'c6s2',
      lines: [
        { t: '一九四九年一月十四日，东北野战军对天津发起总攻，经过二十九小时激战，于十五日攻克天津，全歼守敌十三万余人。', event: 'tianjin-liberation-1949-01-15', date: '1949-01-14', toDate: '1949-01-15' },
        { t: '天津解放后，北平国民党守军陷入绝境，傅作义接受和平改编条件，双方签署关于和平解决北平问题的协议。', event: 'beiping-peaceful-liberation-1949-01-31' },
        { t: '一月三十一日，人民解放军进驻北平，平津战役胜利结束，北平这座文化古都免遭战火。', event: 'beiping-peaceful-liberation-1949-01-31' },
        { t: '平津战役共歼灭和改编国民党军五十二万余人，华北大部分地区获得解放。', event: 'beiping-peaceful-liberation-1949-01-31', bind: ['pingjin-campaign-1948-11-29'] },
      ],
    },
    {
      id: 'c6s3',
      lines: [
        { t: '早在一九四八年十月五日，华北军区第一兵团等部就对山西太原发起进攻，逐步扫清外围据点。', event: 'taiyuan-campaign-1948-10-05' },
        { t: '为配合平津战役，围城部队暂缓攻城，随后继续围困并展开政治攻势。', event: 'taiyuan-campaign-1948-10-05', bind: ['pingjin-campaign-1948-11-29'] },
        { t: '一九四九年四月二十日，人民解放军对太原发起总攻，二十四日攻克太原，全歼守敌十三万余人，山西全境解放。', event: 'taiyuan-liberation-1949-04-24', date: '1949-04-20', toDate: '1949-04-24' },
        { t: '华北各解放区连成一片，为全国规模的渡江作战和向西北、西南进军提供了稳固后方。', event: 'taiyuan-liberation-1949-04-24' },
      ],
    },
  ],
};
