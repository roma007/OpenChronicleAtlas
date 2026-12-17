// 偏师：红七军团与红十军团

export const ch15 = {
  id: "c15",
  title: { zh: "附录 偏师：红七军团与红十军团", en: "Appendix: The 7th and 10th Army Corps" },
  music: "audio/music/lm-15.m4a",
  segments: [
    {
      id: "c15s1",
      atlasTime: "1934-07-06",
      lines: [
        { t: "在主力长征之前，还有一支偏师先出发了。", event: "red-7-departure-1934-07", date: "1934-07-06", zoom: 8.5, lng: 116.03, lat: 25.89 },
        { t: "一九三四年七月，红七军团从瑞金出发，组成北上抗日先遣队，向闽浙皖赣挺进。", event: "red-7-departure-1934-07", date: "1934-07-06", zoom: 6.2, lng: 116.5, lat: 27 },
        { t: "他们的任务，一是宣传抗日，二是把国民党军的注意力引向东南，为主力转移争取时间。", event: "red-7-advance-order-1934-07", date: "1934-07-06", zoom: 6.4, lng: 117, lat: 27.5 },
      ],
    },
    {
      id: "c15s2",
      atlasTime: "1934-07-21",
      lines: [
        { t: "七月二十一日，红七军团攻占福建大田县城。", event: "datian-1934-07" },
        { t: "八月七日，他们进攻福州，没有打下，反而暴露了先遣队兵力有限。", event: "fuzhou-1934-08" },
        { t: "八月十四日，攻克罗源；八月底，又打下浙江庆元。", event: "red-7-luoyuan-1934-08", date: "1934-08-14", bind: ["qingyuan-1934-08"], zoom: 7.4, lng: 119.3, lat: 27.05, toDate: "1934-08-28" },
        { t: "一支六千人的队伍，在闽浙边来回穿插。", date: "1934-08-28" },
        { t: "蒋介石仍然调兵追击，先遣队的处境更艰难了。", date: "1934-08-28", bind: ["qingyuan-1934-08"] },
      ],
    },
    {
      id: "c15s3",
      atlasTime: "1934-11-01",
      lines: [
        { t: "十月，红七军团在皖赣边被优势敌军包围，苦战突围。", event: "wangan-1934-10" },
        { t: "十月底十一月初，他们到达德兴重溪，与红十军会师。", event: "red-7-chongxi-1934-11" },
      ],
    },
    {
      id: "c15s4",
      atlasTime: "1934-11-18",
      lines: [
        { t: "十一月四日，中革军委电令红七军团与红十军合编为红十军团；十八日，在重溪完成整编。", event: "red-7-chongxi-1934-11", date: "1934-11-04", toDate: "1934-11-18", bind: ["red-10-established-1934-11"] },
        { t: "十二月，安徽太平谭家桥一战失利，红十军团第十九师师长寻淮洲牺牲。", event: "tanqiao-battle-1934-12" },
        { t: "第二年一月，红十军团在江西怀玉山被围，军政委员会主席方志敏被俘。", event: "huaiyushan-1935-01", zoom: 8.2, lng: 116.9, lat: 28.78 },
        { t: "八月，方志敏在南昌就义。", event: "fang-zhimin-executed-1935-08", date: "1935-08-06" },
        { t: "这支偏师几乎全军覆没，却牵制了国民党军一批兵力，把部分注意力引向东南方向。", event: "fang-zhimin-executed-1935-08", date: "1935-08-06" },
      ],
    },
  ],
};
