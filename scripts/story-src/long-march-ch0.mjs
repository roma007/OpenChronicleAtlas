// 序章：陕北的落脚点（长征的终点，在三年前埋下种子）

export const ch0 = {
  id: "c0",
  title: { zh: "序章 陕北：长征的落脚点", en: "Prologue: The Destination" },
  music: "audio/music/lm-00.m4a",
  segments: [
    {
      id: "c0s1",
      atlasTime: "1933-10-12",
      lines: [
        { t: "到一九三六年十月红军三大主力会师时，长征落脚陕北的种子已经埋了三年。", date: "1933-10-12" },
        { t: "一九三三年十月，国民党军合围陕西照金，薛家寨失守。", event: "zhaojin-1933-10" },
        { t: "红军向包家寨、南梁转移，恢复红二十六军，组成红四十二师，把根据地建在南梁。", event: "baojiazhai-1933-11", bind: ["nanliang-base-1933-11"], zoom: 7.5, lng: 108.28, lat: 35.85 },
        { t: "一九三四年二月，国民党军万余人合击南梁。", event: "kmt-first-encirclement-1934-02", zoom: 8, lng: 108.56, lat: 36.55 },
        { t: "红四十二师转到外线，在三道川、西华池连打胜仗，顶回了对南梁的第一次“围剿”。", event: "xihuachi-1934-04", bind: ["sandaochuan-1934-03"], zoom: 8, lng: 108.1, lat: 35.96 },
      ],
    },
    {
      id: "c0s2",
      atlasTime: "1934-07-08",
      lines: [
        { t: "一九三四年夏天，陕北苏区也遭到“围剿”。", event: "kmt-shaanbei-first-encirclement-1934-05", date: "1934-07-08", bind: "shaanbei-first-encirclement-1934-07", zoom: 7.5, lng: 110.25, lat: 37.95 },
        { t: "一九三五年一月，陕北省苏维埃政府和红二十七军成立。", event: "shaanbei-soviet-1935-01" },
        { t: "二月，周家硷会议把陕甘边和陕北两块苏区统一起来。", event: "zhoujiachan-1935-02", zoom: 7.8, lng: 110.0, lat: 37.1 },
        { t: "五月，西北军委前敌总指挥部成立，刘志丹任总指挥。", event: "xibei-command-1935-05", date: "1935-05-01" },
        { t: "红军连克安定、安塞、靖边、延长、延川、保安六座县城，两块苏区连成一片。", event: "six-counties-1935-06", date: "1935-05-10", bind: ["anding-1935-05", "ansai-1935-05", "jingbian-1935-05", "yanchang-1935-05", "yanchuan-1935-06", "baoan-1935-06"], zoom: 8, lng: 109.3, lat: 37.05, toDate: "1935-06-30" },
      ],
    },
    {
      id: "c0s3",
      atlasTime: "1935-11-06",
      lines: [
        { t: "中央红军到陕北后，纠正了这里的错误肃反，救出刘志丹等一批干部。", event: "xiangbizibay-1935-11", date: "1935-11-06", zoom: 7.8, lng: 109.8, lat: 36.8 },
        { t: "陕北，从此成了长征的落脚点，也成了中国革命新的出发点。", date: "1935-11-07" },
      ],
    },
  ],
};
