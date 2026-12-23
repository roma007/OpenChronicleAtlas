# 数据来源与许可

## 项目自有内容

本项目原创的事件、路线、专题文本、索引、标签与手绘示意面/线/点，
版权归 © 2026 roma007（史迹时空 OpenChronicle Atlas）所有，**保留所有权利**。

- 许可标识：`LicenseRef-Atlas-Proprietary-1.0`
- 许可全文：[`LICENSE-DATA.md`](LICENSE-DATA.md)
- 商业授权：<https://www.openapp.asia/>
- 变更时间线：2026-12-04 之前发布的版本按 CC BY 4.0 提供；此后版本按上述专有许可提供。
  第三方内容不适用本许可，见下方各节。

## 第三方疆域数据

本仓库的「时代疆域遮罩」数据中，隋唐、宋元、三国三个专题的疆域面来自 **Seshat Cliopatria**，按 CC BY 4.0 许可使用。

- 数据集：Cliopatria — A geospatial database of world-wide political entities from 3400 BCE to 2024 CE
- 仓库：https://github.com/Seshat-Global-History-Databank/cliopatria
- 论文：Bennett, J. S., Mutch, E., & Chalstrey, E. (2025). Cliopatria. *Scientific Data*.
- 许可：CC BY 4.0 — https://creativecommons.org/licenses/by/4.0/
- 引用建议：Seshat Cliopatria, Seshat: Global History Databank, licensed under CC BY 4.0.

## 本项目所做的修改

1. 按各专题时间范围筛选 Cliopatria 的政权记录；
2. 将政权名称映射到本项目的实体（如 Cao Wei → 曹魏、Great Jin → 金）；
3. 对起止年份做少量衔接调整，避免同一时期政权面重叠；
4. 增加中文/英文短标识与标识落点；
5. 保留原始 Polygon / MultiPolygon 几何，未做投影变换。

## 精度说明

Cliopatria 的边界来自历史地图的数字化与人工校订，属于**学术估算**，不是精确国界。其精度高于本项目此前的手绘示意面，但仍不应作为边界测量或领土主张的依据。

## 郑和下西洋专题

郑和专题的疆域面同样来自 **Seshat Cliopatria**（CC BY 4.0），通过 Seshat API 按政权记录 ID 获取，生成脚本为 `scripts/build-zheng-he-territories.py`。

- 采用政权：明、占城、真腊、暹罗、满者伯夷、苏门答剌、锡兰、毗奢耶那伽罗、巴赫曼尼、榜葛剌、拉苏里、马穆鲁克；
- 时间：按专题范围 1405-07-11 → 1433-07-22 裁剪，明、占城、满者伯夷、马穆鲁克按 Cliopatria 的分段记录切换；
- 补绘：Cliopatria 未收录满剌加、古里（马拉巴尔诸港）、忽鲁谟斯、溜山、佐法儿、东非城邦与古吉拉特，这些面由本项目按史料大致范围手绘，`extensions.precision` 标记为 `schematic`；
- 注记：东番（台湾）为示意标注面，`opacity: 0`，只描边不填充，不表示明朝行政疆域；说明文字为“明朝东南海防范围，未设府县”；
- 海防线：郑和专题另有“明朝海防线”示意线，分大陆海岸与台澎两段，综合明初沿海卫所、巡检司、水寨与明中后期台澎海防；`extensions.precision = "schematic"`，`extensions.static = true`。该实体标记 `extensions.legend = false`，只作为地图背景防线显示，不列入航线图例，也不代表某一年份的精确布防；
- 精度：Cliopatria 面为学术估算，手绘面与海防线仅表示大致范围，均不是精确国界。

## 五代十国专题

五代十国专题的疆域底面来自 **Seshat Cliopatria**（CC BY 4.0）。源数据对多数小政权只给单一切片
（如南唐 960—969、马楚 926—959），无法表现中途得失，本项目以其面做并/差推导细切片，
并补三处源数据未覆盖的区域：

- **福州（威武军）**：947 年入吴越，用阿里云 DataV / 高德现代「福州市 + 宁德市」行政边界 ∩ 闽面近似，标 `precision: schematic`；
- **秦凤四州（秦、凤、成、阶）**：957 年入后周，用现代天水市、成县、徽县、两当、武都、康县、凤县边界 ∩ 后蜀面近似；
- **泉漳（清源军）**：945—978 年由留从效、陈洪进据守，用现代泉州市、漳州市、莆田市、厦门市边界 ∩ 闽面近似；
- **武平**：952—963 年据湖南的地方政权，直接复用马楚湖南面，非独立测绘图；
- **唐（893—907）**：直接复用 Cliopatria `Tang Dynasty` 900—910 切片（与隋唐专题同源），并按吴越、杨吴面扣除其实际控制区，避免同期重叠。
- **据地/立国分离（2026-11-27）**：新增 `extensions.polityStatus`。立国面（`state`）用实线，藩镇据地（`regime`）用虚线且填充减半，部族羁縻（`tribal`）用点线浅填充。吴越 893—906、楚 896—906、闽 893—908、前蜀 893—906、南汉 905—916、荆南 907—923、杨吴 893—901 的据地面，以及岐（893—923）、晋（河东，893—923）、燕（895—906 刘仁恭、907—910 刘守光）、定难军、朔方军、归义军、静海军（905—939）、播州（杨氏）均按此规则显示。
- **唐面重新切片（2026-11-27）**：唐面按楚（896）、南汉（905）两个据地起点切成四段，每段减去同期所有非唐面，只保留唐廷直接控制区；`extensions.clipNote` 记录扣减数量。
- **新增 17 个政权/部族面（2026-11-27）**：岐、晋（河东）、燕、定难军、朔方军、归义军、甘州回鹘、吐蕃诸部、静海军、交趾、南诏、大长和、大天兴、大义宁、大理、播州（杨氏）、牂牁诸部。除南诏—大理五面跨期借用 Cliopatria `Kingdom of Dali` 960—969 面外，其余均用阿里云 DataV.GeoAtlas 现代省/市/县界与唐面做交、差推导，标 `precision: schematic`。
  这些面只表达大致范围，不是五代十国州界；南诏—大理五面与 9—10 世纪实际疆界有出入，已逐面写入 `extensions.note`。
- **海南岛**：Cliopatria 南汉切片未含海南，按现代海南省主岛并入南汉面，标 `schematic`。

上述近似面只表达大致范围，不是五代州界，不得作为边界测量或领土主张依据。

## 抗日战争专题

### 民国省界（ENP-China，CC0 1.0）

抗日战争专题的 1931 / 1937 / 1938 / 1939—1944 / 1945 五帧省界面来自
**ENP-China「Provinces in Republican China (boundaries)」**（Christian Henriot，
Virtual Shanghai / ERC grant 788476），按 **CC0 1.0 Universal** 提供。

- 数据集：https://www.virtualshanghai.net/Data/Tables?ID=198
- 生成脚本：`scripts/import-roc-provinces-enp.py`
- 源图层：`Prov_1928_1945` 与 `Prov_1945_1946` 两套面
- 修改：Web Mercator 反算 WGS84、RDP 抽稀 0.008°、分五帧、补 `regionId`、短名、标识点、日期范围、来源与精度标记；台湾 1931—1944 帧按 1945 层补绘并标「日占时期，中国领土」
- 精度：源数据为学术整理的民国省界，仍非现代测绘边界；界面只描边不填充
- 范围：中华民国名义省区，不表示伪满洲国、汪伪政权或抗日根据地的实际控制线

### 抗日根据地示意面（本项目手绘）

- 文件：`territories/base-areas.geojson`，生成脚本 `scripts/build-anti-japanese-war-base-areas.py`
- 共 19 个示意面：陕甘宁、晋察冀、晋绥、晋冀鲁豫、山东、苏南、皖南、苏中、苏北、淮南、鄂豫边、浙东、东江、琼崖、珠江、韩江，以及东北抗联南满、吉东、北满游击区
- 性质：抗战根据地没有可再分发的精确边界矢量数据，全部按县治坐标与史料所载范围手绘凸包，
  标 `precision: schematic`、`extensions.kind: base-area`；只表示大势，不代表实际控制线，不得作为边界测量依据
- 时态：每面带 `startDate` / `endDate`，按讲解地图时钟显隐（如皖南 1938-01—1941-01，抗联游击区 1936-02—1942-08）

### 日军占领区（沦陷区）示意面（本项目手绘）

- 文件：`territories/japanese-occupied.geojson`，生成脚本 `scripts/build-anti-japanese-war-occupied-areas.py`
- 共 22 个分时分区分期示意面：东北 3 段（1931.9—1932.2.4 辽吉与齐克沿线；1932.2.5—1933.3.3 辽宁/吉林/黑龙江；1933.3.4—1945.8.15 东北四省），以及华北（1937/1938 两期铁路线）、上海、淞沪宁杭—皖南、皖中、厦门、广州、武汉及平汉南端—岳阳—武九线、海南、南昌、汕头、桂南、宁波、宜昌、福州、香港、豫中、湘南、桂柳—黔南等分区，各按实际沦陷时间显隐
- 方法（2026-12-18 再次修订）：东北 1932-02-05 起直接采用民国省界（1937 省界：辽宁、吉林、黑龙江，1933-03 起加热河），与底图省界一致并包含海拉尔、满洲里；其余区域按历史占领区大势绘制面状区域（华北平原与山东、山西同蒲正太沿线、长三角与皖中、武汉及鄂中湘北赣北、广州周边、潮汕、厦门、海南沿海、桂南、豫中、湘南、桂柳—黔南等），不用细条走廊，也不整片涂黑根据地；根据地遮罩绘制在上层。
- 性质：标 `precision: schematic`、`extensions.kind: occupied-area`、`dashed: true`；仅表示沦陷区大势，不代表实际控制线、租界或抗日根据地范围
- 显示：随地图「时代疆域遮罩」开关与讲解地图时钟显隐；1945-08-15 日本宣布投降后隐藏

> 2026-11-22（M257）之前的版本曾使用江山时序（jiangshan-map）`region` 图层（GPL-3.0）；
> 该图层已不再使用，历史版本中的许可仍按 GPL-3.0。当前 `roc-provinces.geojson` 按 **CC0 1.0** 提供。
> 本仓库代码按 MIT；项目自有数据按 `LicenseRef-Atlas-Proprietary-1.0`（All Rights Reserved，见
> [`LICENSE-DATA.md`](LICENSE-DATA.md)）；其余第三方数据按各自许可。

### 县治标注点位

- 县/地点标注点优先使用 **GeoNames**（https://www.geonames.org/，CC BY 4.0）的中国 populated places 坐标，按县名与 60km 邻域匹配；共 142 个县采用 GeoNames 点；
- 29 个县使用本项目事件中“县治同名地点”的坐标（如清苑县→保定、临榆县→山海关）；
- 其余 17 个县仍用事件坐标平均点，仅为示意；
- 所有县治点位登记在 `county-seats.json`，`scripts/build-region-data.py` 构建时优先应用；
- 点位只用于地图标注，不表示精确县治位置或县界。

引用建议：GeoNames geographical database, https://www.geonames.org/, licensed under CC BY 4.0.

### 地区索引

- `regions.json`、`region-index.json` 由本项目根据事件地名、省界点面判断与路线采样生成；
- 县级归属只在有把握时挂接，其余标为「地点」，不虚构县界；
- 民国县级地界没有可自由再分发的公开矢量数据，本项目**不绘制县界**。

## 其他疆域面


- 隋唐专题的「安史叛军控制区」为本项目手绘示意面，不属于 Cliopatria。
- 郑和专题的满剌加、古里、忽鲁谟斯、溜山、佐法儿、东非城邦、古吉拉特为本项目手绘示意面，不属于 Cliopatria。

## 明清专题

明清专题的疆域面来自 **World Empires** 的年度快照，其底层数据为 Seshat Cliopatria（CC BY 4.0），底图使用 Natural Earth（public domain）。

- 快照年份：1400、1500、1600、1700、1800、1900
- 修改：筛选 Ming / Qing 面，映射到本项目实体，补充时段、标识与说明
- 精度：学术估算，非精确国界

## 京杭大运河专题

京杭大运河的航道几何分两类：

1. **现存运河段**（会通河、通惠河、南运河、中运河、里运河、江南运河等）：
   取自 **OpenStreetMap** 的 `waterway=canal` 关系
   [1112801（京杭大运河）](https://www.openstreetmap.org/relation/1112801)，
   仅保留 `main_stream` 成员，按关系顺序拼接，用 Douglas-Peucker 0.02° 简化，
   再按本项目原有航段起止点截取。数据 © OpenStreetMap contributors，**ODbL 1.0**。
   下载日期：2026-11-23。
2. **隋唐通济渠、永济渠、汴河及 1855 年黄河改道影响段**：
   无开放授权的历史水系矢量数据，仍按《隋书》《中国运河志》等记载的沿线城镇连线，
   为 `precision: schematic` 示意折线，不是实测河道。

ODbL 只适用于上述 OSM 派生几何；事件文本（项目自有）按 [`LICENSE-DATA.md`](LICENSE-DATA.md) 的专有许可提供，不再按 CC-BY-4.0。

## 封面图

专题封面由项目负责人提供（豆包 AI 生成），由原始 2047×1152 统一缩放为 1600×900 JPEG。

- 封面为**示意插画**，不是历史照片或古代画作，人物、服饰、器物与场景不对应具体史实；
- 图中右下角保留生成工具「豆包 AI 生成」水印；
- 封面只叠加标题与年代两项文字，由客户端按 `coverText` 字段渲染，不写入图片；
- 抗日战争（`1.0.88`）、明清（`1.0.88`）封面已更换为新版 AI 插画，仍为示意；
- 此前使用的公有领域画作/老照片封面已于 `1.0.81` 停用，来源记录保留在 git 历史与 CHANGELOG（`1.0.77`—`1.0.80`）。

## 人工智能生成内容（AIGC）

本项目不是生成式人工智能服务：应用不提供 AI 对话、AI 绘图、AI 摘要等由用户触发的生成功能。
但专题封面属于人工智能生成合成内容，按《人工智能生成合成内容标识办法》（2025-09-01 施行）
与 GB 45438-2025 做显式与隐式标识。

- **显式标识**：图片右下角保留生成工具水印「豆包 AI 生成」；Web 与移动端的专题卡片另加
  「AI 生成示意图」角标；关于页与移动端「关于」写明封面为 AI 生成示意插画。
- **隐式标识**：11 张封面的 JPEG 文件元数据写入 XMP `TC260:AIGC`，字段包括
  `Label=1`、`ContentProducer=豆包（字节跳动）`、`ProduceID`、`ContentPropagator=史迹时空`
  与 `PropagateID`；登记表见 [`ai-content.json`](ai-content.json)。
- **生成时间**：9 张为 2026-11-16，抗日战争与明清两张为 2026-11-17。
- **文本说明**：专题文本由项目整理，部分由 AI 辅助起草，经人工校订；仍为示意初稿，
  待史料页码级校订，不作为权威历史记录。
- **维护**：新增或替换 AI 封面后运行 `pnpm apply:aigc` 写入标识并重命名，
  提交前 `pnpm validate:data` 会校验水印声明、尺寸、文件名与 XMP 字段。

详细口径、商店提审话术与用户协议条款草案见
[`docs/guides/ai-content-labeling.md`](../../docs/guides/ai-content-labeling.md)。

## 语音讲解（AI 语音）

长征专题首版讲解音频由 Microsoft Edge TTS 的 `zh-CN-YunjianNeural`（云健）生成，
不是真人录音；这是演示音，正式商用需换 Azure TTS（同一批声音，有商用授权）
或已授权真人配音。

- 文本：由项目根据 `data/atlases/long-march/events/events.json` 的既有事件正文改写，未新增史实；
- 显式标识：播放器显示「AI 语音」；
- 隐式标识：m4a 元数据 `comment` 写入 `TC260:AIGC`；
- 正式发布前：替换为可商用 TTS 或已授权真人配音，并在本文件登记工具、授权与生成日期。

抗日战争专题首版讲解音频（17 章 / 72 段 / 约 38 分钟）同样由 Edge TTS `zh-CN-YunjianNeural` 生成：

- 文本：由 `scripts/story-src/anti-japanese-war-ch*.mjs` 分章源文件生成，事实逐项对照
  `data/atlases/anti-japanese-war/events/events.json` 既有事件，并补充 7 条有来源事件
  （南苑战斗、独山光复、苏军东/北/西三线进攻、八路军收复张家口、新四军收复淮阴），
  经 `scripts/build-anti-japanese-war-story.mjs` 写入
  `data/atlases/anti-japanese-war/stories/anti-japanese-war.json`；
- 音频：`data/atlases/anti-japanese-war/audio/<段id>-yunjian.m4a`（与长征专题同规格：
  `loudnorm=I=-19:TP=-1:LRA=11`、44.1kHz 单声道 AAC 96kbps），
  句级时间戳 `<段id>-yunjian.timing.json`；生成日期 2026-12-18；
- 显式标识：播放器显示「AI 语音」；隐式标识：m4a `comment` 写入 `TC260:AIGC`。

徐霞客游记专题首版讲解音频（8 章 / 26 段 / 130 句 / 3205 字 / 约 13.1 分钟；2026-12-18）同由 Edge TTS `zh-CN-YunjianNeural` 生成：

- 文本：由 `scripts/story-src/xu-xiake-ch0-3.mjs`、`xu-xiake-ch4-7.mjs` 生成，对照
  `data/atlases/xu-xiake/events/events.json` 全部 23 条既有事件（未新增或改写事件），
  经 `scripts/build-xu-xiake-story.mjs` 写入 `data/atlases/xu-xiake/stories/xu-xiake.json`；
- 音频：`data/atlases/xu-xiake/audio/<段id>-yunjian.m4a`（与长征专题同规格：
  `loudnorm=I=-19:TP=-1:LRA=11`、44.1kHz 单声道 AAC 96kbps），句级时间戳 `<段id>-yunjian.timing.json`；
- 配乐：`data/atlases/xu-xiake/audio/music/xx-00.m4a` … `xx-07.m4a`（`scripts/promo/docu/score.py` 原创合成，AAC 64kbps，
  时长＝各章旁白 + 2s，D/C/E/G 小调轮换）；
- 显式标识：播放器显示「AI 语音」；隐式标识：m4a `comment` 写入 `TC260:AIGC`。

玄奘西行专题首版讲解音频（10 章 / 39 段 / 186 句 / 4729 字 / 约 19.2 分钟；2026-12-18）同由 Edge TTS `zh-CN-YunjianNeural` 生成：

- 文本：由 `scripts/story-src/xuanzang-ch0-4.mjs`、`xuanzang-ch5-9.mjs` 生成，对照
  `data/atlases/xuanzang/events/events.json` 全部 80 条既有事件，
  经 `scripts/build-xuanzang-story.mjs` 写入 `data/atlases/xuanzang/stories/xuanzang.json`；
- 音频：`data/atlases/xuanzang/audio/<段id>-yunjian.m4a`（与长征专题同规格：
  `loudnorm=I=-19:TP=-1:LRA=11`、44.1kHz 单声道 AAC 96kbps），句级时间戳 `<段id>-yunjian.timing.json`；
- 配乐：`data/atlases/xuanzang/audio/music/xz-00.m4a` … `xz-09.m4a`（`scripts/promo/docu/score.py` 原创合成，AAC 64kbps）；
- 显式标识：播放器显示「AI 语音」；隐式标识：m4a `comment` 写入 `TC260:AIGC`。

京杭大运河专题首版讲解音频（7 章 / 34 段 / 148 句 / 4025 字 / 约 16.8 分钟；2026-12-18）同由 Edge TTS `zh-CN-YunjianNeural` 生成：

- 文本：由 `scripts/story-src/grand-canal-ch0-2.mjs`、`grand-canal-ch3-6.mjs` 生成，对照
  `data/atlases/grand-canal/events/events.json` 全部 48 条既有事件，
  经 `scripts/build-grand-canal-story.mjs` 写入 `data/atlases/grand-canal/stories/grand-canal.json`；
- 音频：`data/atlases/grand-canal/audio/<段id>-yunjian.m4a`（与长征专题同规格：
  `loudnorm=I=-19:TP=-1:LRA=11`、44.1kHz 单声道 AAC 96kbps），句级时间戳 `<段id>-yunjian.timing.json`；
- 配乐：`data/atlases/grand-canal/audio/music/gc-00.m4a` … `gc-06.m4a`（`scripts/promo/docu/score.py` 原创合成，AAC 64kbps）；
- 显式标识：播放器显示「AI 语音」；隐式标识：m4a `comment` 写入 `TC260:AIGC`。

郑和下西洋专题首版讲解音频（7 章 / 35 段 / 139 句 / 4463 字 / 约 18.0 分钟；2026-12-18）同由 Edge TTS `zh-CN-YunjianNeural` 生成：

- 文本：由 `scripts/story-src/zheng-he-ch0-2.mjs`、`zheng-he-ch3-6.mjs` 生成，对照
  `data/atlases/zheng-he/events/events.json` 全部 131 条既有事件，
  经 `scripts/build-zheng-he-story.mjs` 写入 `data/atlases/zheng-he/stories/zheng-he.json`；
- 音频：`data/atlases/zheng-he/audio/<段id>-yunjian.m4a`（与长征专题同规格：
  `loudnorm=I=-19:TP=-1:LRA=11`、44.1kHz 单声道 AAC 96kbps），句级时间戳 `<段id>-yunjian.timing.json`；
- 配乐：`data/atlases/zheng-he/audio/music/zh-00.m4a` … `zh-06.m4a`（`scripts/promo/docu/score.py` 原创合成，AAC 64kbps）；
- 显式标识：播放器显示「AI 语音」；隐式标识：m4a `comment` 写入 `TC260:AIGC`。

三国专题首版讲解音频（14 章 / 56 段 / 240 句 / 10228 字 / 约 41.4 分钟；2026-12-18）同由 Edge TTS `zh-CN-YunjianNeural` 生成：

- 文本：由 `scripts/story-src/three-kingdoms-ch0-4.mjs`、`three-kingdoms-ch5-9.mjs`、`three-kingdoms-ch10-13.mjs` 生成，对照
  `data/atlases/three-kingdoms/events/events.json` 全部 106 条既有事件，
  经 `scripts/build-three-kingdoms-story.mjs` 写入 `data/atlases/three-kingdoms/stories/three-kingdoms.json`；
- 音频：`data/atlases/three-kingdoms/audio/<段id>-yunjian.m4a`（与长征专题同规格：
  `loudnorm=I=-19:TP=-1:LRA=11`、44.1kHz 单声道 AAC 96kbps），句级时间戳 `<段id>-yunjian.timing.json`；
- 配乐：`data/atlases/three-kingdoms/audio/music/sg-00.m4a` … `sg-13.m4a`（`scripts/promo/docu/score.py` 原创合成，AAC 64kbps）；
- 显式标识：播放器显示「AI 语音」；隐式标识：m4a `comment` 写入 `TC260:AIGC`。

战国专题首版讲解音频（13 章 / 48 段 / 209 句 / 6148 字 / 约 25.8 分钟；2026-12-18）同由 Edge TTS `zh-CN-YunjianNeural` 生成：

- 文本：由 `scripts/story-src/warring-states-ch0-4.mjs`、`warring-states-ch5-8.mjs`、`warring-states-ch9-12.mjs` 生成，对照
  `data/atlases/warring-states/events/events.json` 全部 79 条既有事件（未新增或改写事件），
  经 `scripts/build-warring-states-story.mjs` 写入 `data/atlases/warring-states/stories/warring-states.json`；
- 音频：`data/atlases/warring-states/audio/<段id>-yunjian.m4a`（与长征专题同规格：
  `loudnorm=I=-19:TP=-1:LRA=11`、44.1kHz 单声道 AAC 96kbps），句级时间戳 `<段id>-yunjian.timing.json`；
- 配乐：`data/atlases/warring-states/audio/music/ws-00.m4a` … `ws-12.m4a`（`scripts/promo/docu/score.py` 原创合成，AAC 64kbps，
  时长＝各章旁白 + 2s，D/C/E/G 小调轮换）；
- 显式标识：播放器显示「AI 语音」；隐式标识：m4a `comment` 写入 `TC260:AIGC`。

隋唐专题首版讲解音频（10 章 / 34 段 / 152 句 / 4523 字 / 约 18.7 分钟；2026-12-18）同由 Edge TTS `zh-CN-YunjianNeural` 生成：

- 文本：由 `scripts/story-src/sui-tang-ch0-2.mjs`、`sui-tang-ch3-6.mjs`、`sui-tang-ch7-9.mjs` 生成，对照
  `data/atlases/sui-tang/events/events.json` 全部 49 条事件（含本批新增 12 条并附来源），
  经 `scripts/build-sui-tang-story.mjs` 写入 `data/atlases/sui-tang/stories/sui-tang.json`；
- 音频：`data/atlases/sui-tang/audio/<段id>-yunjian.m4a`（与长征专题同规格：
  `loudnorm=I=-19:TP=-1:LRA=11`、44.1kHz 单声道 AAC 96kbps），句级时间戳 `<段id>-yunjian.timing.json`；
- 配乐：`data/atlases/sui-tang/audio/music/st-00.m4a` … `st-09.m4a`（`scripts/promo/docu/score.py` 原创合成，AAC 64kbps，
  时长＝各章旁白 + 2s，D/C/E/G 小调轮换）；
- 显式标识：播放器显示「AI 语音」；隐式标识：m4a `comment` 写入 `TC260:AIGC`。

宋元专题首版讲解音频（12 章 / 42 段 / 183 句 / 5137 字 / 约 21.1 分钟；2026-12-18）同由 Edge TTS `zh-CN-YunjianNeural` 生成：

- 文本：由 `scripts/story-src/song-yuan-ch0-3.mjs`、`song-yuan-ch4-7.mjs`、`song-yuan-ch8-11.mjs` 生成，对照
  `data/atlases/song-yuan/events/events.json` 全部 57 条事件（含本批新增 11 条并附来源），
  经 `scripts/build-song-yuan-story.mjs` 写入 `data/atlases/song-yuan/stories/song-yuan.json`；
- 音频：`data/atlases/song-yuan/audio/<段id>-yunjian.m4a`（与长征专题同规格：
  `loudnorm=I=-19:TP=-1:LRA=11`、44.1kHz 单声道 AAC 96kbps），句级时间戳 `<段id>-yunjian.timing.json`；
- 配乐：`data/atlases/song-yuan/audio/music/sy-00.m4a` … `sy-11.m4a`（`scripts/promo/docu/score.py` 原创合成，AAC 64kbps，
  时长＝各章旁白 + 2s，D/C/E/G 小调轮换）；
- 显式标识：播放器显示「AI 语音」；隐式标识：m4a `comment` 写入 `TC260:AIGC`。

明清专题首版讲解音频（15 章 / 58 段 / 286 句 / 7962 字 / 约 32.5 分钟；2026-12-19）同由 Edge TTS `zh-CN-YunjianNeural` 生成：

- 文本：由 `scripts/story-src/ming-qing-ch0-1.mjs`、`ming-qing-ch2-3.mjs`、`ming-qing-ch4-5.mjs`、`ming-qing-ch6-7.mjs`、`ming-qing-ch8-9.mjs`、`ming-qing-ch10-11.mjs`、`ming-qing-ch12-13.mjs`、`ming-qing-ch14.mjs` 生成，对照
  `data/atlases/ming-qing/events/events.json` 全部 154 条既有事件（1368 明建立至 1912 清帝退位，未新增或改写事件、路线、疆域面），
  经 `scripts/build-ming-qing-story.mjs` 写入 `data/atlases/ming-qing/stories/ming-qing.json`；
- 音频：`data/atlases/ming-qing/audio/<段id>-yunjian.m4a`（与长征专题同规格：
  `loudnorm=I=-19:TP=-1:LRA=11`、44.1kHz 单声道 AAC 96kbps），句级时间戳 `<段id>-yunjian.timing.json`；
- 配乐：`data/atlases/ming-qing/audio/music/mq-00.m4a` … `mq-14.m4a`（`scripts/promo/docu/score.py` 原创合成，AAC 64kbps 立体声，
  时长＝各章旁白 + 2s，D/C/E/G 小调轮换）；
- 显式标识：播放器显示「AI 语音」；隐式标识：m4a `comment` 写入 `TC260:AIGC`。

五代十国专题首版讲解音频（14 章 / 50 段 / 195 句 / 4597 字 / 约 19.2 分钟；2026-12-19）同由 Edge TTS `zh-CN-YunjianNeural` 生成：

- 文本：由 `scripts/story-src/wu-dai-shi-guo-ch0-4.mjs`、`wu-dai-shi-guo-ch5-9.mjs`、`wu-dai-shi-guo-ch10-13.mjs` 生成，对照
  `data/atlases/wu-dai-shi-guo/events/events.json` 全部 97 条既有事件（893 钱镠镇海至 979 高梁河之战，未新增或改写事件、路线、疆域面），
  经 `scripts/build-wu-dai-shi-guo-story.mjs` 写入 `data/atlases/wu-dai-shi-guo/stories/wu-dai-shi-guo.json`；
- 音频：`data/atlases/wu-dai-shi-guo/audio/<段id>-yunjian.m4a`（与长征专题同规格：
  `loudnorm=I=-19:TP=-1:LRA=11`、44.1kHz 单声道 AAC 96kbps），句级时间戳 `<段id>-yunjian.timing.json`；
- 配乐：`data/atlases/wu-dai-shi-guo/audio/music/wd-00.m4a` … `wd-13.m4a`（`scripts/promo/docu/score.py` 原创合成，AAC 64kbps 立体声，
  时长＝各章旁白 + 2s，D/C/E/G 小调轮换）；
- 显式标识：播放器显示「AI 语音」；隐式标识：m4a `comment` 写入 `TC260:AIGC`。

唐宋八大家专题首版讲解音频（13 章 / 48 段 / 336 句 / 9780 字 / 约 38.3 分钟；2026-12-19）同由 Edge TTS `zh-CN-YunjianNeural` 生成：

- 文本：由 `scripts/story-src/tang-song-badajia-ch0.mjs` 至 `tang-song-badajia-ch12.mjs` 生成，对照
  `data/atlases/tang-song-badajia/events/events.json` 全部 449 条既有事件（768 韩愈生至 1112 苏辙卒，未新增或改写事件、路线），
  经 `scripts/build-tang-song-badajia-story.mjs` 写入 `data/atlases/tang-song-badajia/stories/tang-song-badajia.json`；
- 音频：`data/atlases/tang-song-badajia/audio/<段id>-yunjian.m4a`（与长征专题同规格：
  `loudnorm=I=-19:TP=-1:LRA=11`、44.1kHz 单声道 AAC 96kbps），句级时间戳 `<段id>-yunjian.timing.json`；
- 配乐：`data/atlases/tang-song-badajia/audio/music/tsb-00.m4a` … `tsb-12.m4a`（`scripts/promo/docu/score.py` 原创合成，AAC 64kbps 立体声，
  时长＝各章旁白 + 2s，D/C/E/G 小调轮换）；
- 显式标识：播放器显示「AI 语音」；隐式标识：m4a `comment` 写入 `TC260:AIGC`。

解放战争专题讲解音频（26 章 / 88 段 / 827 句 / 57814 字 / 216.8 分钟；专题时间范围 1945-08-09 至 1951-12-31，副标题「1945—1951」；2026-12-19 首版，2026-12-21 至 12-22 多次补正重录 `c0s2`、`c0s3`、`c0s4`、`c1s1`、`c1s2`、`c1s3`、`c1s4`、`c1s5`、`c1s6`、`c2s1`、`c2s2`、`c2s4`、`c2s6`、`c2s7`、`c3s1`、`c3s2`、`c3s3`、`c4s1`，并新增 `c10s1`、`c10s2`、`c10s3`、`c11s1`、`c11s2`、`c11s3`、`c12s1`、`c12s2`、`c12s3`、`c13s1`、`c13s2`、`c13s3`、`c14s1`、`c14s2`、`c14s3`、`c15s1`、`c15s2`、`c15s3`、`c16s1`、`c16s2`、`c16s3`、`c17s1`、`c17s2`、`c17s3`、`c18s1`、`c18s2`、`c18s3`、`c19s1`、`c19s2`、`c19s3`、`c20s1`、`c20s2`、`c20s3`、`c21s1`、`c21s2`、`c21s3`、`c22s1`、`c22s2`、`c22s3`、`c23s1`、`c23s2`、`c23s3`、`c24s1`、`c24s2`、`c24s3`、`c25s1`、`c25s2`、`c25s3`）同由 Edge TTS `zh-CN-YunjianNeural` 生成：

- 文本：由 `scripts/story-src/liberation-war-ch0.mjs` 至 `liberation-war-ch25.mjs` 生成，对照
  `data/atlases/liberation-war/events/events.json` 全部 495 条事件（每条 3—5 条来源；2026-12-22 起据汪朝光《中国近代通史》第十卷按书分节补全，P1 重庆谈判已补三电邀请、8/23 与 8/26 政治局会议、9/3 中共方案、9/4 正式磋商、9/19 南撤方案；P2 边打边谈已补受降之争、曾克林通报东北、向北发展向南防御、10/13 密电、平绥战役、杜鲁门声明、莫斯科三国外长会议；P3 停战与政协已补最高三人会议、政协五项决议闭幕、2/25 整军方案；P4 政治协商进程之顿挫已补和平民主新阶段指示、国民党军事整编会议、六届二中全会、改组政府案、宪草让步、3/18 方针调整、拒提名单与国大延期、国防部组织法；P5 东北局势的演进已补收复东北办法纲要、东北局到沈阳、接收东北受挫、山海关—锦州作战、建立东北根据地、蒋经国访苏、苏军撤离、长春与齐齐哈尔易手、国民党军占长春永吉德惠、东北停战；P6 军事调处的失败已补军调部成立、三人会议五项规定、6/24 草签三文件、7 月南京会谈破裂；P7 国共双方的军事动员已补白崇禧秘密备战会议、国民党三步作战方案、中央军委 5/29 战备指示、李宗仁 6/1 备战函、陈诚 6/13 作战会报、中共中央 6/19 指示、毛泽东 8/6 纸老虎谈话；P8 国民党的全面军事进攻已补汉口协议、中原突围指示、胶济路、淮南淮北、徐州第二号命令、陈赓晋南、大同集宁、陇海战役、承德赤峰多伦、鲁南、两淮失守、华东统一指挥、奔袭张北—张家口、巨野、豫北、再攻苏中、第一次涟水保卫战、蒋介石八区重点电、再攻涟水与盐城阜宁、宿北战役；P9 国共关系的最终破裂已补司徒雷登任驻华大使、五人小组建议与组成、杜鲁门致蒋介石亲笔信与对华军火禁运、马歇尔赴上海、蒋介石八点办法、中共中央 10/18 声明、周恩来返南京、制宪国大开幕、周恩来 11/19 返延安、枣园会议、杜鲁门 12/18 声明、蒋介石元旦文告、马歇尔离华、国民党重开谈判方案、中共中央拒绝和平攻势、军调部解散、二月政治局会议、中共不承认单独外交协定声明、限令中共代表撤离与董必武离南京；P11 怨声四起之接收与复员已补接收机构、伪币收换、敌伪产业处理、还都、对日宽大与战犯审判、伪军收编与汉奸审判 21 事件；P12 此起彼伏的学潮已补收复区甄审与反甄审、一二·一惨案责任处理、《雅尔塔密约》公布与 1946 年反苏运动、沈崇案与美军审判、1947 年五月反饥饿反内战与五二〇、《维持社会秩序临时办法》、追加膳费、蒋李电报、上海三报停刊、毛泽东第二条战线评论等 18 事件，并修订一二·一、沈崇事件、北平抗暴游行、五二〇运动 4 条既有事件；P13 中间势力的活跃与分化已补民盟临时全国代表大会、三民主义同志联合会、青年党十大与退盟、民建/民进/民促/九三学社成立、民盟调整盟内党派办法、李敷仁事件、《秦风工商日报》停刊、李公朴与闻一多遇刺、李闻案善后、民社党成立、民盟开除民社党、民盟一届二中全会、杜斌丞遇害、民盟被宣布非法与总部解散、民革成立、民盟一届三中全会香港等 21 事件，并修订制宪国大事件；P14 国民党一党制宪之纷争已补国大延期与如期召开、民盟拒绝参加、宪法草案提交与 1946 年宪法通过、增额立委监委参政员、国民党六届三中全会、五院组织法、《共同施政纲领》、国民政府与行政院改组、1947 年宪法施行与紧急治罪条例、1948 年行宪国大、临时条款、蒋介石与李宗仁当选正副总统等 16 事件；P15 地方与边疆问题已补云南龙云下台与省政府改组、新疆三区革命、张治中赴疆与和平条款、新疆省联合政府成立与破裂、台湾光复、陈仪主政、二二八事件及善后等 18 事件；P16 经济恢复重建之困难已补最高经济委员会、中纺公司、六届二中全会批官僚资本、资源委员会改隶行政院、开放外汇市场与抛售黄金、法币贬至 3350、修正进出口贸易办法、黄金风潮、经济紧急措施、宋子文辞职、三中全会惩治金潮案动议、黄金风潮案判决、金圆券改革、上海抢购风潮、放弃限价、银元券发行等 17 事件；P17 胜利后的弱势外交已补联合国成立、六届二中全会外交决议、中美商约谈判/签字/交换批准书、中法新约、中葡换文、香港受降、广州湾交还、河内受降、海防事件、外蒙古公投与承认、中暹/中菲条约、印度独立、韩国承认、东京审判开庭与宣判、对日赔偿说帖、蒋介石访菲访韩等 23 事件；P18 国共军事攻守之易位已补四平攻坚战、陈诚主政东北、5/4 刘邓出中原电、华野外线分兵与济宁会合、7/23 直出大别山电、榆林战役、9/1 第二年战略方针、10/8 全面反攻电等 8 事件与 3 路线；P19 国民党实行“戡乱动员”已补六届三中全会反共提案、6/30 中常会与中政会联席会议、7/4 全国总动员案、孙科 7/7 谈话、7/18 动员戡乱完成宪政实施纲要、8/20 戡乱建国动员方案、9/5 后方共产党处置办法、董显光 10/1 谈话、11/1 劳资纠纷处理办法、12/6 学生自治会规则、12/9 国防军事实施办法、上海特刑庭、特刑庭两条例、8/17 行政院命令、11/4 紧急治罪条例施行全国等 15 事件（全部 routeEvent:false，路线维持 163）；P20 国民党统治之衰颓已补三青团与国民党党团矛盾、党政革新运动与六届三中全会党务革新方案、党团合并决策与中央党团统一组织委员会、六届四中全会及党团联席会议、党员重新登记与 1948/11 登记停滞、10 亿美元贷款要求、魏德迈使华、贝祖诒技术代表团、5.7 亿与 4.63 亿美元援华法案、美援运用委员会、中美经济援助协定等 14 事件（全部 routeEvent:false，路线维持 163）；P21 「训政」终结与「行宪」开场已补青民两党名额协商、修正选举罢免法、蒋决定选举如期举行、国大代表与立委选举、国大代表名额争执、中全会推蒋为总统候选人、施政报告与质询、修宪争执、副总统退选风波、就职与总统府成立、五院正副院长产生、翁文灏内阁与施政报告等 14 事件（全部 routeEvent:false，路线维持 163）；P22 一败涂地的币制改革已补经济管制与法币崩溃、1948 上半年财政危机、王云五方案与莫干山决策、监理会与经济管制委员会、蒋经国上海督导、打击上海资本家、取缔囤积居奇补充要点、收兑截止与延期、扬子公司案、法币收兑截止、金银存兑与挤兑、首批黄金运台、1949/2/25 财政金融改革案、金圆券成废纸等 14 事件（全部 routeEvent:false，路线维持 163）；P23 国共内战与土地改革已补二五减租令、1946 修正《土地法》、《绥靖区施政纲领》与收复区土地处理、土地改革协会与 1948 年方案、立法院农地改革法案搁置、土改“左”倾偏向、1948 年春纠“左”、新区减租减息、1949/6 土改统计等 10 事件，并修订扩充五四指示、全国土地会议、土地法大纲、十二月会议 4 既有事件（全部 routeEvent:false，路线维持 163）；P24 中共力量的全面崛起已补改称人民解放军、政策和策略是党的生命、城市工作左倾错误、洛阳电报城市政策、短期军事管理、山东组织与支前动员、淮海 543 万民工支前、整党与新式整军、1948 年初形势总结、华北解放区、华北人民政府、九月会议等 12 事件，并修订扩充小河会议、解放军宣言、十二月会议、到达西柏坡 4 既有事件（全部 routeEvent:false，路线维持 163）；P25 决战前的国共两军争夺已补蒋介石 10/3 作战会报、国民党围攻大别山与 15 个整编师、华北剿总、刘邓分兵、东北改称东北人民解放军（74 万）、国民党 1948 作战计划大纲、公主屯、蒋介石飞沈阳与卫立煌任职、国民党 5—6 月改组剿总、总体战与配合方案、延清战役、第二次榆林与元大滩、胶济路西段、洛阳、四平与吉林撤退、潍县、再克洛阳、中原局与中原军区 5/9 调整、兖州、襄樊等 20 事件，并修订扩充清风店、石家庄、运城、临汾、晋中、宜川、西府、收复延安、东北冬季攻势、确山会师、蒋介石 4/9 国大报告、东南野战军、粟裕 4/18 直陈、城南庄会议、5/5 暂不渡江电等 16 既有事件（新增 23 段路线，163→186；其中晋中战役增补 kmt-forces 与国民党军防御路线）；P26 豫东战役与济南战役已补1948 年年中军力对比与“过关”判断、粟裕先打开封后歼援敌决策、开封战役、撤离开封与睢杞围歼区寿年兵团、帝丘店战斗与重创黄百韬兵团、7/13 毛泽东电报；8/4 国民党济南会战计划、8/10—9/2 攻济打援决策链、济南国民党防御部署与王耀武撤退建议被拒、空运经过等 8 事件，并修订扩充豫东战役、睢杞战役、济南战役、曲阜会议、济南开进、济南外围/商埠/外城/内城、徐州援军、吴化文起义、王耀武被俘等 14 既有事件（新增 6 段路线，186→192；公开战役统计与来源同步补书章）；此前 2026-12-21 至 12-22 重点进攻、青化砭、枣林沟会议、蒋介石巡视延安、内线反攻、奇袭威远堡、神泉堡宣言、陈诚元旦文告、冬季攻势、子养电、东南野战军组建/暂不渡江、济南战役全过程与吴化文起义等事件已补官方网络来源/档案与访问日期；2026-12-20 回滚未经实证补全后恢复基线，其余逐条页码级核对待续），
  经 `scripts/build-liberation-war-story.mjs` 写入 `data/atlases/liberation-war/stories/liberation-war.json`；
- 音频：`data/atlases/liberation-war/audio/<段id>-yunjian.m4a`（与长征专题同规格：
  `loudnorm=I=-19:TP=-1:LRA=11`、44.1kHz 单声道 AAC 96kbps），句级时间戳 `<段id>-yunjian.timing.json`；
- 配乐：`data/atlases/liberation-war/audio/music/lw-00.m4a` … `lw-25.m4a`（`scripts/promo/docu/score.py` 原创合成，AAC 64kbps 立体声，
  时长＝各章旁白 + 2s，D/C/E/G 小调轮换）；
- 2026-12-20 第二轮再审视：重绘解放区遮罩阶段三/四（补陕北、江淮、西安、长沙、南昌、福州），仍为示意面；重录 `c3s2`、`c9s2` 并重建 `lw-03`、`lw-09`。
- 2026-12-21 重点进攻史实补正：据共产党员网、党史学习教育官网、中国军网等官方公开来源修订 1947-03-13 陕北重点进攻事件，重录 `c2s1` 并重建 `lw-02`（227.4s）。
- 2026-12-21 青化砭伏击部署与安塞佯动补正：新增 `ansai-feint-1947-03-21` 与双方安塞路线，重录 `c2s2` 并重建 `lw-02`（249.5s）。
- 2026-12-21 枣林沟会议与三委分工补正：新增 `zaolinguo-meeting-1947-03-29` 与 `ccp-central` 中央工委东进路线，重录 `c2s1` 并重建 `lw-02`（287.2s）。
- 2026-12-21 蒋介石巡视延安实证补入：据国史馆日记原本与胡宗南照片典藏新增 `chiang-yanan-visit-1947-08-07`，重录 `c2s4` 并重建 `lw-02`（298.5s）。
- 2026-12-21 内线反攻补全：新增胶东保卫战、清风店战役、运城战役、东北秋季攻势 4 事件与 6 条路线，重录 `c3s1`、`c3s2` 并重建 `lw-03`（256.2s）。
- 2026-12-21 奇袭威远堡补入：新增奔袭与威远堡战役 2 事件、2 条路线，重录 `c3s1` 并重建 `lw-03`（282.8s）。
- 2026-12-21 神泉堡宣言细化 / 陈诚元旦文告与东北冬季攻势补入：细化神泉堡事件与来源，新增冬季攻势与陈诚元旦文告 2 事件、1 条路线，重录 `c3s1`、`c3s2` 并重建 `lw-03`（318.8s）。
- 2026-12-22 子养电与东南野战军决策补入：新增确山会师、华野临颍整军、子养电、东南野战军电令 4 事件，重录 `c3s2` 并重建 `lw-03`（383.2s）。
- 2026-12-22 子养电后续补全：新增东南野战军正式组建、4/18 二次直陈、4/30 城南庄会议、5/5 暂不渡江电 4 事件，重录 `c3s2`、`c3s3` 并重建 `lw-03`（459.5s）。
- 2026-12-22 济南战役全过程与吴化文起义补全：新增 11 事件、4 式路线（修改西/东集团与防御线、新增援军/守备区路线），重录 `c4s1`（5→16句）并重建 `lw-04`（337.2s，D 小调）。
- 2026-12-22 按书分节补全 P1（重庆谈判）：据《中国近代通史》第十卷第一章第一节新增 6 事件（三电邀请、8/23 与 8/26 政治局会议、9/3 中共方案、9/4 正式磋商、9/19 南撤方案），重录 `c0s2`（5→9句）并重建 `lw-00`（239.7s，D 小调）。
- 2026-12-22 按书分节补全 P2（边打边谈）：据同书第一章第二节新增 7 事件与 2 路线（受降之争、曾克林通报东北、向北发展向南防御、10/13 密电、平绥战役、杜鲁门声明、莫斯科三国外长会议），重录 `c0s2`、`c0s3`、`c0s4`（c0s2 9→10句、c0s3 5→9句、c0s4 4→6句）并重建 `lw-00`（316.1s，D 小调）。
- 2026-12-22 按书分节补全 P3（停战与政协）：据同书第一章第三节新增 3 事件（最高三人会议、政协五项决议闭幕、2/25 整军方案），重录 `c1s1`（4→7句）并重建 `lw-01`（240.4s，C 小调）。
- 2026-12-22 按书分节补全 P4（政治协商进程之顿挫）：据同书第一章第四节新增 8 事件（和平民主新阶段指示、国民党军事整编会议、六届二中全会、改组政府案、宪草让步、3/18 方针调整、拒提名单与国大延期、国防部组织法），重录 `c1s1`（7→9句）、`c1s2`（4→9句）并重建 `lw-01`（317.9s，C 小调）。
- 2026-12-22 按书分节补全 P5（东北局势的演进）：据同书第一章第五节新增 10 事件与 3 路线，重录 `c0s3`（9→12句）、`c0s4`（6→8句）、`c1s2`（9→13句）并重建 `lw-00`（368.0s，D 小调）、`lw-01`（351.9s，C 小调）。
- 2026-12-22 按书分节补全 P6（军事调处的失败）：据同书第二章第一节新增 4 事件（军调部成立、三人会议五项规定、6/24 草签三文件、7 月南京会谈破裂），重录 `c1s1`（9→10句）、`c1s2`（13→15句）、`c1s3`（4→5句）并重建 `lw-01`（402.4s，C 小调）。
- 2026-12-22 按书分节补全 P7（国共双方的军事动员）：据同书第二章第二节新增 7 事件（白崇禧秘密备战会议、国民党三步作战方案、中央军委 5/29 战备指示、李宗仁 6/1 备战函、陈诚 6/13 作战会报、中共中央 6/19 指示、毛泽东 8/6 纸老虎谈话），重录 `c1s1`（10→12句）、`c1s2`（15→19句）、`c1s3`（5→6句）并重建 `lw-01`（493.5s，C 小调）。
- 2026-12-22 按书分节补全 P8（国民党的全面军事进攻）：据同书第二章第三节新增 21 事件与 21 路线，重录 `c1s3`（9→13句）、`c1s4`（5→13句）、`c1s5`（3→9句）并重建 `lw-01`（726.0s，C 小调）。
- 2026-12-22 按书分节补全 P9（国共关系的最终破裂）：据同书第二章第四节新增 20 事件（路线维持 130 段），重录 `c1s3`（13→14句）、`c1s4`（13→16句）、`c1s5`（9→17句）、新增 `c1s6`（8句）并重建 `lw-01`（978.2s，C 小调）。
- 2026-12-22 按书分节补全 P10（国民党的重点军事进攻）：据同书第二章第五节新增 17 事件与 30 路线、修订 5 事件，新增并重录 `c2s6`（12句）、`c2s7`（6句）并重建 `lw-02`（545.0s，C 小调）。
- 2026-12-22 按书分节补全 P11（怨声四起之接收与复员）：据同书第三章第一节新增 21 事件（全部 `routeEvent:false`，路线维持 160），新建第十一章 `liberation-war-ch10.mjs` 与 `c10s1`—`c10s3`（11+11+13 句），新建配乐 `lw-10`（427.6s，C 小调），故事扩至 11 章 / 43 段 / 326 句 / 16123 字 / 3700.7 秒；专题 `timeRange` 放宽至 1951-12-31。
- 2026-12-22 按书分节补全 P12（此起彼伏的学潮）：据同书第三章第二节新增 18 事件（全部 `routeEvent:false`，路线维持 160）、修订 4 条既有学潮事件，新建第十二章 `liberation-war-ch11.mjs` 与 `c11s1`—`c11s3`（12+11+17 句），新建配乐 `lw-11`（549.5s，E 小调），故事扩至 12 章 / 46 段 / 366 句 / 18623 字 / 4248.2 秒（约 70.8 分钟）；5 段试听音频保持不变。
- 2026-12-22 按书分节补全 P13（中间势力的活跃与分化）：据同书第三章第三节并补充民盟、民建、民进、民革、九三学社及李闻案等资料，新增 21 事件（全部 `routeEvent:false`，路线维持 160）、修订制宪国大事件，新建第十三章 `liberation-war-ch12.mjs` 与 `c12s1`—`c12s3`（14+12+11 句），新建配乐 `lw-12`（494.3s，G 小调），故事扩至 13 章 / 49 段 / 403 句 / 20783 字 / 4740.5 秒（约 79.0 分钟）；5 段试听音频保持不变。
- 2026-12-22 按书分节补全 P14（国民党一党制宪之纷争）：据同书第三章第四节并补充《申报》《中华民国史》及 1948 年行宪国大资料，新增 16 事件（全部 `routeEvent:false`，路线维持 160），新建第十四章 `liberation-war-ch13.mjs` 与 `c13s1`—`c13s3`（13+13+9 句），新建配乐 `lw-13`（477.2s，D 小调），故事扩至 14 章 / 52 段 / 438 句 / 22917 字 / 5215.7 秒（约 86.9 分钟）；5 段试听音频保持不变。
- 2026-12-22 按书分节补全 P15（地方与边疆问题）：据同书第三章第五节并补充云南、新疆、台湾地方档案与研究，新增 18 事件（全部 `routeEvent:false`，路线维持 160），新建第十五章 `liberation-war-ch14.mjs` 与 `c14s1`—`c14s3`（6+14+13 句），新建配乐 `lw-14`（496.7s，C 小调），故事扩至 15 章 / 55 段 / 471 句 / 25112 字 / 5710.4 秒（约 95.2 分钟）；5 段试听音频保持不变；本书本节未及西藏，留待后续补入。
- 2026-12-22 按书分节补全 P16（经济恢复重建之困难）：据同书第三章第六节并补充社科院近代史所汪朝光、石涛、吴景平、杨天石等研究与当时报刊、档案，新增 17 事件（全部 `routeEvent:false`，路线维持 160），新建第十六章 `liberation-war-ch15.mjs` 与 `c15s1`—`c15s3`（11+13+11 句），新建配乐 `lw-15`（575.2s，E 小调），故事扩至 16 章 / 58 段 / 506 句 / 27690 字 / 6283.6 秒（约 104.7 分钟）；5 段试听音频保持不变。
- 2026-12-22 按书分节补全 P17（胜利后的弱势外交）：据同书第三章第七节并补充外交部、联合国、社科院近代史所、FRUS、条约数据库、国史馆档案与当时报刊，新增 23 事件（全部 `routeEvent:false`，路线维持 160），新建第十七章 `liberation-war-ch16.mjs` 与 `c16s1`—`c16s3`（10+9+11 句），新建配乐 `lw-16`（559.7s，G 小调），故事扩至 17 章 / 61 段 / 536 句 / 30182 字 / 6841.3 秒（约 114.0 分钟）；5 段试听音频保持不变。
- 2026-12-22 按书分节补全 P18（国共军事攻守之易位）：据同书第四章第一节并补充四战四平、榆林沙家店、毛泽东军事文集、小河会议、华野外线出击与沙土集等研究及当时报刊，新增 8 事件与 3 路线（路线 160→163；其余 5 事件 routeEvent:false），新建第十八章 `liberation-war-ch17.mjs` 与 `c17s1`—`c17s3`（10+12+9 句），新建配乐 `lw-17`（578.4s，D 小调），故事扩至 18 章 / 64 段 / 567 句 / 32742 字 / 7417.7 秒（约 123.6 分钟）；5 段试听音频保持不变。
- 2026-12-22 按书分节补全 P19（国民党实行“戡乱动员”）：据同书第四章第二节并补充汪朝光戡乱动员研究、国家人权记忆库、中国台湾网、维基文库、复旦大学上海红色文化资源网、上海档案信息网、北京市委党史研究室、天津大学、民盟广西区委、九三学社江苏省委、《人民日报》1947 年社论与报道等，新增 15 事件（388→403；全部 routeEvent:false，路线维持 163），新建第十九章 `liberation-war-ch18.mjs` 与 `c18s1`—`c18s3`（11+16+13 句），新建配乐 `lw-18`（702.8s，C 小调），故事扩至 19 章 / 67 段 / 607 句 / 35907 字 / 8118.5 秒（约 135.3 分钟）；5 段试听音频保持不变。
- 2026-12-22 按书分节补全 P20（国民党统治之衰颓）：据同书第四章第三节并补充徐秀丽、贾维、王奇生、社科院近代史所党政革新运动研究、中国第二历史档案馆、国史馆档案、美国 FRUS 1947/1948、Truman 特别咨文、社科院美国所《中美关系史》、刘大禹魏德迈研究、PCCU 论文等，新增 14 事件（403→417；全部 routeEvent:false，路线维持 163），新建第二十章 `liberation-war-ch19.mjs` 与 `c19s1`—`c19s3`（12+6+13 句），新建配乐 `lw-19`（643.8s，E 小调），故事扩至 20 章 / 70 段 / 638 句 / 38806 字 / 8760.3 秒（约 146.0 分钟）；5 段试听音频保持不变。
- 2026-12-22 按书分节补全 P21（“训政”终结与“行宪”开场）：据同书第四章第四节并补充汪朝光行宪研究、国立台湾图书馆民国近代史资料、中华民国总统府、二史馆《南京国民政府》《总统府》、《中华民国史》第十二卷、FRUS 1948、翁文灏研究等，新增 14 事件（417→431；全部 routeEvent:false，路线维持 163），新建第二十一章 `liberation-war-ch20.mjs` 与 `c20s1`—`c20s3`（8+14+7 句），新建配乐 `lw-20`（598.7s，D 小调），故事扩至 21 章 / 73 段 / 667 句 / 41457 字 / 9357.0 秒（约 155.9 分钟）；5 段试听音频保持不变。
- 2026-12-22 按书分节补全 P22（一败涂地的币制改革）：据同书第四章第五节并补充石涛、吴景平、杨天石、汪朝光金圆券研究、二史馆黄金运台档案、北京日报·CCTV 国家记忆、南京民间抗日战争博物馆、国史网等，新增 14 事件（431→445；全部 routeEvent:false，路线维持 163），新建第二十二章 `liberation-war-ch21.mjs` 与 `c21s1`—`c21s3`（8+13+10 句），新建配乐 `lw-21`（676.4s，C 小调），故事扩至 22 章 / 76 段 / 698 句 / 44513 字 / 10031.4 秒（约 167.2 分钟）；5 段试听音频保持不变。
- 2026-12-22 按书分节补全 P23（国共内战与土地改革）：据同书第四章第六节并补充《中华民国史》、台北市《土地法》原文、《绥靖区行政法令汇编》、土地改革纪念馆、人民网吕臻、晋绥基金会、毛泽东两文、中央党史和文献研究院冷溶等，新增 10 事件（445→455；全部 routeEvent:false，路线维持 163），修订扩充 4 条既有土地改革事件，新建第二十三章 `liberation-war-ch22.mjs` 与 `c22s1`—`c22s3`（10+10+10 句），新建配乐 `lw-22`（771.4s，G 小调），故事扩至 23 章 / 79 段 / 728 句 / 47960 字 / 10800.8 秒（约 180.0 分钟）；5 段试听音频保持不变。
- 2026-12-22 按书分节补全 P24（中共力量的全面崛起）：据同书第四章第七节并补充人民网吕臻、求是网《关于情况的通报》、党史和文献研究院、军事博物馆、人民网理论、山东地情档案、人民网/中国军网淮海支前、《邓小平文选》、《中共中央文件选集》第十七册等，新增 12 事件（455→467；全部 routeEvent:false，路线维持 163），修订扩充 4 条既有事件，新建第二十四章 `liberation-war-ch23.mjs` 与 `c23s1`—`c23s3`（9+9+8 句），新建配乐 `lw-23`（699.0s，E 小调），故事扩至 24 章 / 82 段 / 754 句 / 51138 字 / 11497.8 秒（约 191.6 分钟）；5 段试听音频保持不变。
- 2026-12-22 按书分节补全 P25（决战前的国共两军争夺）：据同书第五章第一节并补充延安党史网、人民网、中国军网、国防部网、湖北党史网、山东地情档案、辽宁省志、吉林省志、沈阳市档案馆、人民日报历史版、申报/中央日报剪报、《中华民国史》第十二卷、《中华民国史大事记》、《国防部作战会报纪录》、汪朝光文等，新增 20 事件（467→487；路线 163→186，其中晋中战役增补 kmt-forces 与国民党军防御路线），修订扩充 16 条既有事件，新建第二十五章 `liberation-war-ch24.mjs` 与 `c24s1`—`c24s3`（11+14+16 句），新建配乐 `lw-24`（719.5s，D 小调），故事扩至 25 章 / 85 段 / 795 句 / 54294 字 / 12215.3 秒（约 203.6 分钟）；5 段试听音频保持不变。
- 2026-12-23 按书分节补全 P26（豫东战役与济南战役）：据同书第五章第二节并补充人民网黄瑶、中国军网薛闫兴、山东省发改委、中央党史和文献研究院杜桂剑、山东地情档案《六、济南战役》/《争取国民党军高级将领起义》、中国军网《济南战役》《鏖战泉城》、孙彤《济南战役始末》、曲阜法院、唐亮回忆、求是网、文史精华、人民日报 1948-10-11 等，新增 8 事件（487→495；路线 186→192，含第三野战军 3 段、国民党军 3 段），修订扩充 14 条既有事件，新建第二十六章 `liberation-war-ch25.mjs` 与 `c25s1`—`c25s3`（12+12+8 句），新建配乐 `lw-25`（794.8s，G 小调），故事扩至 26 章 / 88 段 / 827 句 / 57814 字 / 13008.1 秒（约 216.8 分钟）；5 段试听音频保持不变。
- 遮罩：`data/atlases/liberation-war/territories/liberated-areas.geojson`（5 期解放区范围示意面，本项目据 1945—1949 年大势手绘，`precision: schematic`，非实际控制线；无外国占领区遮罩）。
- 封面：`data/atlases/liberation-war/assets/cover-00d2dbe9.jpg`（1600×900，项目自绘程序化地图版式，非第三方图库；已含 `TC260:AIGC` 隐式标识）；
- 显式标识：播放器显示「AI 语音」；隐式标识：m4a `comment` 写入 `TC260:AIGC`。

## 背景音乐（原创合成）

长征专题 15 章背景音床由 `scripts/promo/docu/score.py` 生成：

- 全部为正弦波、噪声与包络合成，**不采样任何第三方曲库**，无版权风险；
- 生成参数（2026-12-14）：时长＝各章旁白总时长 + 2s，调性按章轮换 D/C/E/G 小调，
  AAC 64kbps 立体声，音量在播放器中压到 0.12；
- 文件：`data/atlases/long-march/audio/music/lm-00.m4a` … `lm-13.m4a`；
- 可复现：`python3 scripts/promo/docu/score.py <时长秒> out.wav --key <d|c|e|g>`。

抗日战争专题 17 章背景音床（2026-12-18 生成）同由 `scripts/promo/docu/score.py` 合成：

- 全部为正弦波、噪声与包络合成，不采样任何第三方曲库，无版权风险；
- 生成参数：时长＝各章旁白总时长 + 2s，调性按章轮换 D/C/E/G 小调，
  AAC 64kbps 立体声，播放器内音量 0.26、章节切换淡入淡出 2000ms；
- 文件：`data/atlases/anti-japanese-war/audio/music/aj-00.m4a` … `aj-16.m4a`；
- 可复现：`python3 scripts/promo/docu/score.py <时长秒> out.wav --key <d|c|e|g>`。

## 许可变更

| 时间 | 项目自有数据 | 说明 |
| --- | --- | --- |
| 2026-11-03 — 2026-12-04 | CC BY 4.0 | 允许署名后复制、改编、商用 |
| 2026-12-04 起 | `LicenseRef-Atlas-Proprietary-1.0`（All Rights Reserved） | 商业使用需书面授权 |

CC BY 4.0 对已分发副本的授权不可撤回；上述日期之前获得副本的第三方仍可按 CC BY 4.0 使用。
第三方数据的许可不因本变更而改变，见上文各节。完整时间线见仓库根目录 `LICENSE-CHANGE.md`。
