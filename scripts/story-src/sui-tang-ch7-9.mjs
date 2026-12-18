// 隋唐 · 第 7—9 章（780—907）

export const ch7 = {
  id: "c7",
  title: { zh: "第八章 藩镇与中兴：两税法、河朔与泾原", en: "Chapter 8: Military Governors and Reform: Tax, Hebei and Jingyuan" },
  music: "audio/music/st-07.m4a",
  segments: [
    {
      id: "c7s1",
      atlasTime: "0780-01-01",
      lines: [
        { t: "建中元年，即公元七八零年，唐德宗在长安采纳杨炎建议，推行两税法。", event: "liangshuifa-780" },
        { t: "两税法按户等与田亩征税，分夏、秋两季缴纳，改变了以人丁为主的租庸调制。", event: "liangshuifa-780" },
        { t: "然而赋税改革并未消解地方割据，河朔三镇依然拥兵自重。", event: "heshuo-781" },
        { t: "魏博、成德、卢龙三镇节度使拥兵自重，到公元七八一年前后公开对抗中央，形成河朔藩镇割据局面。", event: "heshuo-781" },
      ],
    },
    {
      id: "c7s2",
      atlasTime: "0781-08-01",
      lines: [
        { t: "建中二年正月，即公元七八一年初，成德节度使李宝臣死，其子李惟岳求袭未获允许。", event: "zhutao-campaign-781", date: "0781-01-01" },
        { t: "李惟岳于是与魏博田悦、淄青李正己连兵拒命，朝廷决定出兵讨伐。", event: "zhutao-campaign-781", date: "0781-01-01" },
        { t: "朝廷诏令幽州留后朱滔出兵，朱滔自幽州南下，驻军莫州，与易州张孝忠合兵。", event: "zhutao-campaign-781", date: "0781-08-01" },
        { t: "十一月，朱滔在束鹿大破李惟岳军，并进围深州。", event: "zhutao-campaign-781", date: "0781-11-01" },
        { t: "次年朝廷割深州与康日知，朱滔求深州不得，遂起兵反抗，南下救援田悦至魏州。", event: "zhutao-campaign-781", date: "0782-01-01", bind: "heshuo-781" },
      ],
    },
    {
      id: "c7s3",
      atlasTime: "0783-10-01",
      lines: [
        { t: "建中四年，即公元七八三年，泾原镇士兵因赏赐不满，在长安哗变。", event: "jingyuan-783" },
        { t: "乱兵拥立朱泚为帝，唐德宗仓皇出逃奉天，唐朝中央权威再次受挫。", event: "jingyuan-783" },
        { t: "这场兵变并非边地偶发，而是中央与藩镇矛盾激化的结果。", event: "jingyuan-783" },
        { t: "此后唐朝虽得以延续，但中枢对地方的控制已难以恢复到盛世局面。", event: "jingyuan-783" },
      ],
    },
  ],
};

export const ch8 = {
  id: "c8",
  title: { zh: "第九章 吐蕃与归义军：河陇的百年得失", en: "Chapter 9: Tubo and the Guiyi Army: A Century in the Hexi–Longxi Corridor" },
  music: "audio/music/st-08.m4a",
  segments: [
    {
      id: "c8s1",
      atlasTime: "0763-10-01",
      lines: [
        { t: "广德元年，即公元七六三年十月，吐蕃军趁唐朝西北空虚，攻入长安。", event: "tubo-changan-763" },
        { t: "唐代宗出逃，吐蕃军占据长安十五日后退出。", event: "tubo-changan-763" },
        { t: "吐蕃的这次进攻，暴露了唐朝在西北防务上的空虚。", event: "tubo-changan-763" },
        { t: "长安失而复得，但河陇大片土地此后长期为吐蕃所据。", event: "tubo-changan-763" },
      ],
    },
    {
      id: "c8s2",
      atlasTime: "0821-01-01",
      lines: [
        { t: "长庆元年，即公元八二一年，唐朝与吐蕃互遣使者，在长安与吐蕃都城分别会盟。", event: "tangbo-821" },
        { t: "双方约定各守边界、互不侵扰，史称长庆会盟。", event: "tangbo-821" },
        { t: "会盟盟碑至今仍存于拉萨大昭寺前，成为唐蕃友好的历史见证。", event: "tangbo-821", bind: "wencheng-641" },
        { t: "长庆会盟以盟约形式确认了双方边界，在唐蕃关系史上具有重要意义。", event: "tangbo-821" },
      ],
    },
    {
      id: "c8s3",
      atlasTime: "0848-01-01",
      lines: [
        { t: "大中二年，即公元八四八年，沙州豪族张议潮趁吐蕃内乱起兵，收复敦煌，逐走吐蕃守将。", event: "guiyijun-848" },
        { t: "同年，他又东进收复瓜州，并遣使分十道绕行沙漠，向朝廷报捷。", event: "guiyijun-848" },
        { t: "大中四年，即公元八五零年，张议潮在收复沙、瓜二州后继续东进，收复伊州，也就是今天的哈密。", event: "yizhou-850" },
        { t: "归义军势力由此伸入西域东端，但西州是否同时收复，史料仍有争议，一说为回鹘所据。", event: "yizhou-850" },
        { t: "大中十二年，张议潮命侄张淮深率蕃、汉兵七千东征吐蕃，围攻三年。", event: "hexi-recovered-861", date: "0858-08-01" },
        { t: "咸通二年三月，即公元八六一年，张淮深克复凉州，河陇故地至此尽复。", event: "hexi-recovered-861" },
        { t: "张议潮表奏朝廷说，河陇陷没百余年，至是悉复故地。", event: "hexi-recovered-861" },
      ],
    },
  ],
};

export const ch9 = {
  id: "c9",
  title: { zh: "第十章 唐末崩解：宦官、民变与唐亡", en: "Chapter 10: The Late Tang: Eunuchs, Rebellions and the End" },
  music: "audio/music/st-09.m4a",
  segments: [
    {
      id: "c9s1",
      atlasTime: "0835-12-01",
      lines: [
        { t: "太和九年，即公元八三五年，唐文宗与李训、郑注在长安设计诛杀宦官，事泄失败。", event: "ganlu-835" },
        { t: "宦官大肆屠杀朝臣，史称甘露之变，此后完全控制朝政。", event: "ganlu-835" },
        { t: "会昌五年，即公元八四五年，唐武宗在道士赵归真等影响下推行灭佛政策。", event: "huichang-845" },
        { t: "朝廷拆毁大量寺院、勒令僧尼还俗，史称会昌灭佛。", event: "huichang-845" },
        { t: "这次灭佛与北魏太武帝、北周武帝灭佛并称，佛教受到沉重打击。", event: "huichang-845" },
      ],
    },
    {
      id: "c9s2",
      atlasTime: "0868-07-01",
      lines: [
        { t: "咸通四年，唐朝为援安南在徐泗募兵二千，分八百人南下戍守，约定三年一换。", event: "pangxun-868", date: "0863-01-01" },
        { t: "到咸通九年，即公元八六八年，戍卒已戍守六年，徐泗观察使崔彦曾却请再留一年，众人愤怒。", event: "pangxun-868" },
        { t: "七月，牙官许佶、赵可立等杀都将王仲甫，推粮料判官庞勋为首，劫库兵北还。", event: "pangxun-868" },
        { t: "他们一路北上，沿途扩至六七千人，成为唐末大规模民变的前奏。", event: "pangxun-868" },
        { t: "咸通九年十月，庞勋军先取宿州，又在十三日击败官军援兵。", event: "pangxun-xuzhou-868", date: "0868-10-10" },
        { t: "十七日，庞勋军进抵彭城，徐州城中军民响应，不到一个时辰便攻破城池。", event: "pangxun-xuzhou-868" },
        { t: "庞勋囚禁观察使崔彦曾，开府库募兵，旬日聚众五万。", event: "pangxun-xuzhou-868" },
        { t: "随后庞勋军攻濠、滁、和等州，围泗州，断江淮漕运。", event: "pangxun-xuzhou-868" },
      ],
    },
    {
      id: "c9s3",
      atlasTime: "0875-06-01",
      lines: [
        { t: "乾符二年，即公元八七五年，黄巢在山东起兵，响应王仙芝起义。", event: "huangchao-875" },
        { t: "此后黄巢军转战黄淮与江南，并在数年后挥师北上。", event: "huangchao-875" },
        { t: "广明元年，即公元八八零年，黄巢军攻入长安，唐僖宗逃往成都。", event: "huangchao-changan-880" },
        { t: "黄巢在长安称帝，国号大齐，但未能稳定控制关中。", event: "huangchao-changan-880" },
      ],
    },
    {
      id: "c9s4",
      atlasTime: "0907-04-01",
      preview: true,
      lines: [
        { t: "天祐四年，即公元九零七年，宣武节度使朱温在洛阳废唐哀帝，自立为帝，建立后梁。", event: "tang-fall-907" },
        { t: "唐朝至此灭亡，中国历史进入五代十国时期。", event: "tang-fall-907" },
        { t: "从五八一年杨坚建隋，到九零七年唐亡，隋唐两朝前后三百余年。", event: "tang-fall-907" },
        { t: "这个时代既有开皇、贞观与开元的强盛，也经历了安史之乱、藩镇割据和唐末民变。", event: "tang-fall-907" },
        { t: "隋唐留下的制度、道路与多民族交往经验，深刻影响了此后中国的历史走向。", event: "tang-fall-907" },
      ],
    },
  ],
};
