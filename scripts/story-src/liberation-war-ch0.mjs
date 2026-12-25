// 解放战争 · 第一章 抗战胜利与重庆谈判（1945.8—12）

export const ch0 = {
  id: 'c0',
  title: {
    zh: '第一章 抗战胜利与重庆谈判（1945.8—12）',
    en: 'Chapter 1: Victory over Japan and the Chongqing Negotiations (Aug–Dec 1945)',
  },
  music: 'audio/music/lw-00.m4a',
  segments: [
    {
      id: 'c0s1',
      lines: [
        { t: '一九四五年八月九日凌晨，苏联红军从满洲里、绥芬河等方向进入中国东北，向日本关东军发起进攻。', event: 'soviet-army-enters-dongbei-1945-08-09', bind: ['soviet-army-east-1945-08-09'] },
        { t: '八月十五日，日本天皇广播《终战诏书》，宣布无条件投降，中国人民历时十四年的抗日战争取得胜利。', event: 'japan-announces-surrender-1945-08-15' },
        { t: '八月二十日前后，苏联红军进占长春、吉林，随后进入沈阳，伪满洲国随之瓦解。', event: 'soviet-army-changchun-1945-08-20', bind: ['soviet-army-shenyang-1945-08-21'] },
        { t: '八月二十一日，湖南芷江，侵华日军代表今井武夫飞抵中国陆军总司令部洽降，中国战区受降由此拉开序幕。', event: 'zhijiang-surrender-1945-08-21' },
        { t: '九月二日，日本政府在东京湾美国军舰密苏里号上签署投降书，第二次世界大战宣告结束。', event: 'japan-signs-surrender-1945-09-02' },
        { t: '九月九日，南京，中国战区日军投降签字仪式举行，冈村宁次在投降书上签字。', event: 'nanjing-surrender-1945-09-09' },
      ],
    },
    {
      id: 'c0s2',
      preview: true,
      lines: [
        { t: '八月十一日，蒋介石命令第十八集团军原地驻防待命，中共延安总部同日命令部队向敌伪占领区受降，受降之争迅速激化。', event: 'surrender-order-controversy-1945-08-11' },
        { t: '八月十四日、二十日、二十三日，蒋介石三次致电毛泽东，邀请其赴重庆谈判。', event: 'kmt-three-telegrams-1945-08-14' },
        { t: '八月二十三日，中共中央在延安召开政治局扩大会议，讨论国共关系与蒋介石的邀请。', event: 'ccp-politburo-meeting-1945-08-23' },
        { t: '八月二十五日，中共中央发表《对目前时局的宣言》，提出和平、民主、团结三大口号。', event: 'ccp-declaration-1945-08-25' },
        { t: '八月二十六日，中共中央政治局正式决定毛泽东赴重庆谈判，力争和平，同时准备自卫。', event: 'ccp-politburo-decide-chongqing-1945-08-26' },
        { t: '八月二十八日，毛泽东、周恩来、王若飞在美国大使赫尔利、国民政府代表张治中陪同下飞抵重庆，同蒋介石谈判。', event: 'chongqing-talks-1945-08-28' },
        { t: '九月三日，中共方面提出谈判方案；次日双方开始正式磋商，在军队整编、解放区政权和受降等问题上分歧严重。', event: 'ccp-chongqing-proposal-1945-09-03', bind: ['kmt-chongqing-guidelines-1945-09-04'] },
        { t: '九月十九日，中共主动提出南方八个地区部队分步北撤的方案，国民党仍拒绝承认解放区政权，谈判一度停顿。', event: 'ccp-chongqing-concession-1945-09-19' },
        { t: '谈判持续四十三天，十月十日，双方签署《政府与中共代表会谈纪要》，也就是双十协定，确认和平建国的基本方针。', event: 'shuangshi-agreement-1945-10-10' },
        { t: '协定墨迹未干，国民党军已经沿平汉、津浦等铁路向解放区推进，内战阴影迅速逼近。', event: 'kmt-advance-pinghan-1945-10-10', bind: ['shuangshi-agreement-1945-10-10'] },
      ],
    },
    {
      id: 'c0s3',
      lines: [
        { t: '一九四五年九月十日，晋冀鲁豫军区部队在长治周边发起上党战役，围攻侵入上党地区的阎锡山部。', event: 'shangdang-campaign-1945-09-10' },
        { t: '战役先取屯留、潞城、长子等外围城镇，随后在老爷山、磨盘垴地区围歼援军，至十月十二日共歼敌三万五千余人。', event: 'shangdang-campaign-1945-09-10', bind: ['shangdang-outer-cities-battle-1945-09-10', 'shangdang-laoyeling-reinforcement-battle-1945-10-02'] },
        { t: '上党战役巩固了晋冀鲁豫解放区，也增强了中共在重庆谈判中的地位。', event: 'shangdang-campaign-1945-09-10', bind: ['chongqing-talks-1945-08-28'] },
        { t: '九月十四日，曾克林与苏军代表飞抵延安通报东北实情，中共中央加快调兵进入东北。', event: 'zengkelin-yanan-report-1945-09-14' },
        { t: '九月十八日，彭真、陈云等中共东北局负责人到达沈阳，中共中央加快调兵进入东北。', event: 'ccp-northeast-bureau-shenyang-1945-09-18' },
        { t: '九月十九日，中共中央正式确定「向北发展，向南防御」的战略方针，力争控制热河、察哈尔和东北。', event: 'northward-development-southward-defense-1945-09-19' },
        { t: '十月十二日，熊式辉等飞抵长春接收东北，因苏方拒绝国民党军登陆、中共部队已进入东北而受挫，十一月中旬东北行营迁往山海关。', event: 'kmt-northeast-reception-failure-1945-10-12' },
        { t: '十月十三日，蒋介石密电各战区「努力进剿」，国民党军沿平汉、平绥、津浦等铁路推进，与解放区部队冲突扩大。', event: 'kmt-oct13-anti-ccp-telegram-1945-10-13' },
        { t: '十月中旬起，晋察冀、晋绥部队向平绥路出击，占领集宁、卓资山，但围攻归绥、包头未克，至十二月上旬结束。', event: 'pingzhui-campaign-1945-10-18' },
        { t: '十月二十四日，国民党军第十一战区部队沿平汉铁路北上，晋冀鲁豫军区部队在邯郸以南展开邯郸战役。', event: 'handan-campaign-1945-10-24' },
        { t: '十月三十日，国民党军新八军军长高树勋率部起义；战至十一月二日，第四十军等部被歼，国民党军沿平汉路北进的计划受挫。', event: 'handan-campaign-1945-10-24' },
        { t: '十一月十五日起，国民党军第13、第52军由山海关沿辽西走廊推进，至二十六日占领锦州。', event: 'kmt-capture-jinzhou-1945-11-15' },
      ],
    },
    {
      id: 'c0s4',
      lines: [
        { t: '一九四五年十二月一日，昆明学生和教师在西南联合大学等地集会，反对内战、要求民主，遭到国民党军警镇压，四名师生遇害，一二·一运动由此兴起。', event: 'kunming-dec1-1945-12-01' },
        { t: '国统区的学生运动和民主运动此起彼伏，成为反对内战的重要力量。', event: 'kunming-dec1-1945-12-01' },
        { t: '十二月十五日，美国总统杜鲁门发表对华政策声明，要求国共停火、召开各党派会议，并派马歇尔为特使赴华调停。', event: 'truman-china-policy-statement-1945-12-15' },
        { t: '十二月二十日，马歇尔抵达上海，随后赴南京、重庆调停国共冲突。', event: 'marshall-mission-1945-12-20', bind: ['nanjing-surrender-1945-09-09', 'chongqing-talks-1945-08-28'] },
        { t: '十二月二十六日，美英苏三国外长莫斯科会议发表公报，重申中国统一民主与停止内部冲突之必要，宣布不干涉中国内政。', event: 'moscow-foreign-ministers-1945-12-26' },
        { t: '十二月二十八日，中共中央指示建立巩固的东北根据地，提出「让开大路，占领两厢」，在东满、北满、西满建立根据地。', event: 'ccp-establish-northeast-base-1945-12-28' },
        { t: '十二月三十日，蒋经国代表蒋介石访苏与斯大林会谈，未获满意承诺。', event: 'chiang-ching-kuo-moscow-1945-12-30' },
        { t: '马歇尔调停持续一年多，一九四七年一月离华，未能阻止全面内战爆发。', event: 'marshall-mission-1945-12-20', date: '1947-01-07' },
      ],
    },
  ],
};
