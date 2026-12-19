// 解放战争 · 第六章 淮海战役（1948.11—1949.1）

export const ch5 = {
  id: 'c5',
  title: {
    zh: '第六章 淮海战役（1948.11—1949.1）',
    en: 'Chapter 6: The Huaihai Campaign (Nov 1948–Jan 1949)',
  },
  music: 'audio/music/lw-05.m4a',
  segments: [
    {
      id: 'c5s1',
      lines: [
        { t: '一九四八年十月二十二日，中原野战军解放郑州，随后挥师东进，与华东野战军会合于淮海前线。', event: 'zhengzhou-liberation-1948-10-22' },
        { t: '十一月六日，华东野战军和中原野战军在以徐州为中心的广大地区发起淮海战役，国民党军先后集结八十万人应战。', event: 'huaihai-campaign-1948-11-06' },
        { t: '战役第一阶段，华东野战军主力围追堵截黄百韬兵团，将其包围在碾庄地区。', event: 'huaihai-campaign-1948-11-06' },
        { t: '十一月二十二日，华东野战军全歼黄百韬兵团，击毙黄百韬，完成淮海战役第一阶段。', event: 'nianzhuang-battle-1948-11-22' },
      ],
    },
    {
      id: 'c5s2',
      preview: true,
      lines: [
        { t: '淮海战役第二阶段，中原野战军在华东野战军一部配合下，将国民党军第十二兵团包围在安徽濉溪双堆集地区。', event: 'shuangduiji-battle-1948-12-15', bind: ['huaihai-campaign-1948-11-06'] },
        { t: '经二十余日激战，中原野战军于十二月十五日全歼黄维兵团，生俘兵团司令黄维。', event: 'shuangduiji-battle-1948-12-15' },
        { t: '华东野战军同时在南线阻击李延年、刘汝明两兵团北援，保证了双堆集围歼战的胜利。', event: 'shuangduiji-battle-1948-12-15' },
        { t: '至此，淮海战役第二阶段结束，国民党军在徐蚌战场的主力陷入被动。', event: 'shuangduiji-battle-1948-12-15' },
      ],
    },
    {
      id: 'c5s3',
      lines: [
        { t: '一九四九年一月六日，华东野战军对包围在河南永城陈官庄地区的杜聿明集团发起总攻。', event: 'chenguantun-battle-1949-01-10', date: '1949-01-06', toDate: '1949-01-10' },
        { t: '至一月十日，全歼该敌，生俘杜聿明，击毙邱清泉，淮海战役胜利结束。', event: 'chenguantun-battle-1949-01-10' },
        { t: '淮海战役历时六十六天，共歼灭国民党军五十五万余人，基本解放了长江以北的华东、中原地区。', event: 'chenguantun-battle-1949-01-10', bind: ['huaihai-campaign-1948-11-06'] },
        { t: '战役的胜利使国民党统治中心直接暴露在人民解放军面前。', event: 'chenguantun-battle-1949-01-10' },
      ],
    },
  ],
};
