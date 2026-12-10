#!/usr/bin/env python3
"""生成长征专题的苏区（革命根据地）示意覆盖层。

背景
----
长征专题此前只有事件与路线，没有「根据地范围」这一层。本脚本把
中央苏区、西北革命根据地（陕甘边/陕北/陕甘宁）、湘鄂川黔苏区
按时间切片画成示意面，供地图「时代疆域遮罩」随时间轴显隐。

数据性质
--------
1930 年代苏区没有可再分发的精确边界矢量数据；《中国现代史地图集》
《中国抗日战争史地图集》均为受版权保护的印刷品，CHGIS 只覆盖 1350—1911
年且许可受限。因此本文件的多边形全部是**按县治坐标与史料记载的范围
手绘的示意面**（凸包），只表示大势，不代表实际控制线。

每个面都标 `extensions.precision = "schematic"` 并附来源；
如果日后拿到可再分发的边界数据，应替换本脚本的手绘坐标，而不是在其上微调。

用法
----
  python3 scripts/build-long-march-base-areas.py
"""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "atlases" / "long-march" / "territories" / "base-areas.geojson"

SCHEMATIC = "本项目示意边界（据史料所载县份与范围手绘，非精确控制线）"

# 县治坐标，仅用于生成示意凸包。
C = {
    # 中央苏区（赣南、闽西、闽赣、粤赣）
    "瑞金": (116.03, 25.89),
    "会昌": (115.79, 25.60),
    "于都": (115.41, 25.95),
    "兴国": (115.36, 26.34),
    "宁都": (116.01, 26.47),
    "石城": (116.34, 26.31),
    "广昌": (116.33, 26.84),
    "黎川": (116.91, 27.28),
    "建宁": (116.85, 26.83),
    "泰宁": (117.18, 26.90),
    "长汀": (116.36, 25.83),
    "上杭": (116.42, 25.05),
    "龙岩": (117.02, 25.08),
    "永定": (116.73, 24.72),
    "连城": (116.75, 25.71),
    "宁化": (116.66, 26.26),
    "清流": (116.82, 26.18),
    "明溪": (117.20, 26.36),
    "武平": (116.10, 25.09),
    "寻乌": (115.65, 24.95),
    "安远": (115.39, 25.14),
    "信丰": (114.92, 25.39),
    "上犹": (114.54, 25.80),
    "崇义": (114.31, 25.69),
    "南丰": (116.53, 27.22),
    "宜黄": (116.24, 27.55),
    "乐安": (115.83, 27.43),
    "永丰": (115.44, 27.32),
    "万安": (114.79, 26.46),
    "遂川": (114.17, 26.32),
    "光泽": (117.34, 27.54),
    "邵武": (117.49, 27.34),
    "崇安": (118.03, 27.76),
    "建阳": (118.12, 27.33),
    "浦城": (118.54, 27.92),
    "将乐": (117.47, 26.73),
    "沙县": (117.79, 26.40),
    "建瓯": (118.32, 27.03),
    # 陕甘边 / 陕北 / 陕甘宁
    "华池": (107.99, 36.46),
    "庆阳": (107.64, 35.71),
    "合水": (108.02, 35.82),
    "宁县": (107.92, 35.50),
    "正宁": (108.36, 35.49),
    "旬邑": (108.33, 35.11),
    "淳化": (108.58, 34.80),
    "耀县": (108.98, 34.91),
    "宜君": (109.12, 35.40),
    "黄陵": (109.26, 35.58),
    "甘泉": (109.35, 36.28),
    "志丹": (108.77, 36.82),
    "安塞": (109.33, 36.86),
    "定边": (107.60, 37.59),
    "靖边": (108.79, 37.60),
    "环县": (107.31, 36.57),
    "曲子": (107.40, 36.40),
    "盐池": (107.40, 37.78),
    "同心": (105.91, 36.98),
    "固原": (106.24, 36.02),
    "安定": (109.68, 37.14),
    "清涧": (110.12, 37.09),
    "延川": (110.19, 36.88),
    "延长": (110.01, 36.58),
    "延安": (109.49, 36.59),
    "吴堡": (110.74, 37.45),
    "绥德": (110.26, 37.51),
    "米脂": (110.18, 37.76),
    "佳县": (110.49, 38.02),
    "神木": (110.50, 38.84),
    "府谷": (111.07, 39.03),
    "横山": (109.29, 37.96),
    # 湘鄂川黔
    "永顺": (109.85, 29.00),
    "大庸": (110.48, 29.12),
    "桑植": (110.16, 29.40),
    "龙山": (109.44, 29.46),
    "保靖": (109.48, 28.71),
    "古丈": (109.95, 28.62),
    "慈利": (111.12, 29.43),
    "石门": (111.38, 29.58),
    "临澧": (111.65, 29.44),
    "澧县": (111.76, 29.63),
    "桃源": (111.49, 28.90),
    "宣恩": (109.49, 29.99),
    "来凤": (109.41, 29.49),
    "咸丰": (109.15, 29.68),
    "鹤峰": (110.03, 29.89),
}


def cross(o, a, b):
    return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])


def convex_hull(points):
    """Andrew monotone chain，返回逆时针凸包（不重复首尾点）。"""
    pts = sorted(set(points))
    if len(pts) <= 2:
        return pts
    lower = []
    for p in pts:
        while len(lower) >= 2 and cross(lower[-2], lower[-1], p) <= 0:
            lower.pop()
        lower.append(p)
    upper = []
    for p in reversed(pts):
        while len(upper) >= 2 and cross(upper[-2], upper[-1], p) <= 0:
            upper.pop()
        upper.append(p)
    return lower[:-1] + upper[:-1]


def ring(names):
    hull = convex_hull([C[n] for n in names])
    if len(hull) < 3:
        raise ValueError(f"凸包点数不足：{names}")
    closed = [list(p) for p in hull]
    closed.append(closed[0])
    return closed


def polygon(names):
    return [ring(names)]


def multipolygon(lobes):
    return [polygon(lobe) for lobe in lobes]


def feature(entity_id, start, end, name, label, label_point, description, geometry, opacity=0.14):
    return {
        "type": "Feature",
        "geometry": geometry,
        "properties": {
            "entityId": entity_id,
            "startDate": start,
            "endDate": end,
            "name": name,
            "description": description,
            "label": label,
            "labelPoint": label_point,
            "opacity": opacity,
            "extensions": {
                "precision": "schematic",
                "source": SCHEMATIC,
                "kind": "base-area",
                "dashed": True,
                "minLabelZoom": 5,
            },
        },
    }


CENTRAL = "central-soviet-area"
NORTHWEST = "northwest-soviet-area"
XIANG_E = "xiang-e-chuan-qian-soviet-area"

features = [
    # 中央苏区：1933 秋鼎盛 → 1934-10 主力出发后丧失
    feature(
        CENTRAL,
        "1933-10-12",
        "1934-10-10",
        {"zh": "中央苏区（1933 秋鼎盛）", "en": "Central Soviet Area (autumn 1933, at its height)"},
        {"zh": "中央苏区", "en": "Central Soviet Area"},
        [116.03, 25.89],
        {
            "zh": "1933 年秋中央苏区鼎盛时期，辖江西、福建、闽赣、粤赣四个省级苏维埃政权、约 60 个行政县，总面积约 8.4 万平方公里，人口约 453 万。此面按 24 个长期占有的县及闽赣省县份示意，不代表实际控制线。1934 年 10 月主力红军出发后苏区各县陆续失守。",
            "en": "At its height in autumn 1933 the Central Soviet Area held four provincial soviet governments (Jiangxi, Fujian, Min-Gan and Yue-Gan), about 60 counties, some 84,000 km² and a population of about 4.53 million. The polygon is schematic, based on the 24 long-held counties and the Min-Gan counties, and is not a control line. After the main Red Army left in October 1934 the counties fell one by one.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "瑞金", "会昌", "于都", "兴国", "宁都", "石城", "广昌", "黎川",
            "建宁", "泰宁", "长汀", "上杭", "龙岩", "永定", "连城", "宁化",
            "清流", "明溪", "武平", "寻乌", "安远", "信丰", "上犹", "崇义",
            "南丰", "宜黄", "乐安", "永丰", "万安", "遂川", "光泽", "邵武",
            "崇安", "建阳", "浦城", "将乐", "沙县", "建瓯",
        ])},
    ),
    # 西北革命根据地：陕甘边 + 陕北，1934 年两块尚未完全连片
    feature(
        NORTHWEST,
        "1933-10-12",
        "1934-12-31",
        {"zh": "西北革命根据地（陕甘边、陕北，1934）", "en": "Northwest Revolutionary Base Area, 1934"},
        {"zh": "陕甘边 / 陕北", "en": "Shaanxi–Gansu Border / Northern Shaanxi"},
        [108.6, 36.2],
        {
            "zh": "1933 年 11 月包家寨会议后，陕甘边以华池南梁为中心；陕北以安定（今子长）为中心，另有神府苏区。1934 年 11 月陕甘边区苏维埃政府成立时辖 18 个县级政权，面积约 2.3 万平方公里；陕北省苏维埃政府 1935 年 1 月成立。此帧按三块示意，尚未连成一片。",
            "en": "After the Baojiazha meeting of November 1933 the Shaanxi–Gansu Border base centred on Nanliang in Huachi, while the Northern Shaanxi base centred on Anding (modern Zichang), with the Shenmu–Fugu area separate. In November 1934 the Shaanxi–Gansu Border Soviet government held 18 county-level regimes over about 23,000 km²; the Northern Shaanxi provincial soviet was formed in January 1935. This frame shows three schematic lobes, not yet joined.",
        },
        {"type": "MultiPolygon", "coordinates": multipolygon([
            ["华池", "庆阳", "合水", "宁县", "正宁", "旬邑", "淳化", "耀县", "宜君", "黄陵", "甘泉", "志丹", "安塞"],
            ["安定", "清涧", "延川", "延长", "延安", "靖边", "横山", "吴堡", "绥德", "米脂", "佳县"],
            ["神木", "府谷", "佳县"],
        ])},
    ),
    # 1935：陕甘边与陕北连成一片，30 余县
    feature(
        NORTHWEST,
        "1935-01-01",
        "1935-12-31",
        {"zh": "西北革命根据地（1935 连片）", "en": "Northwest Revolutionary Base Area, 1935"},
        {"zh": "西北革命根据地", "en": "Northwest Revolutionary Base Area"},
        [108.9, 36.9],
        {
            "zh": "1935 年 2 月周家硷会议统一陕甘边、陕北两块根据地，粉碎第二次“围剿”后解放安定、延长、延川、安塞、靖边、保安六座县城，两块苏区连成一片。全盛时东临黄河、西至环县、南达淳化耀县、北迄长城，共 30 余县。此面为示意凸包。",
            "en": "In February 1935 the Zhoujiajian meeting unified the Shaanxi–Gansu Border and Northern Shaanxi bases. After breaking the second encirclement the Red Army took Anding, Yanchang, Yanchuan, Ansai, Jingbian and Bao'an, joining the two areas. At its height the base ran from the Yellow River in the east to Huanxian in the west, from Chunhua and Yaoxian in the south to the Great Wall in the north, over more than 30 counties. The polygon is a schematic convex hull.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "华池", "庆阳", "合水", "宁县", "正宁", "旬邑", "淳化", "耀县", "宜君", "黄陵", "甘泉", "志丹", "安塞",
            "定边", "靖边", "环县", "安定", "清涧", "延川", "延长", "延安", "吴堡", "绥德", "米脂", "佳县",
            "神木", "府谷", "横山",
        ])},
    ),
    # 1936 上半年：东征前后最大范围
    feature(
        NORTHWEST,
        "1936-01-01",
        "1936-06-30",
        {"zh": "西北革命根据地（1936 东征前后）", "en": "Northwest Base Area around the 1936 Eastern Expedition"},
        {"zh": "西北根据地", "en": "Northwest Base Area"},
        [108.0, 36.9],
        {
            "zh": "1936 年 2—5 月红军东征，晋绥军东撤，绥德、米脂、葭县、吴堡与神府苏区恢复；5 月起西征，先后占领定边、盐池、豫旺、同心，扩大原有苏区约三分之一。此帧取西征第一步完成后的最大示意范围。",
            "en": "From February to May 1936 the Eastern Expedition forced the Shanxi–Suiyuan army to withdraw, recovering Suide, Mizhi, Jiaxian, Wubu and the Shenmu–Fugu area. From May the Western Expedition took Dingbian, Yanchi, Yuwang and Tongxin, expanding the base by about a third. This frame shows the maximum schematic extent after the first stage of the Western Expedition.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "华池", "庆阳", "合水", "宁县", "正宁", "旬邑", "淳化", "耀县", "宜君", "黄陵", "甘泉", "志丹", "安塞",
            "定边", "靖边", "环县", "曲子", "盐池", "同心", "固原",
            "安定", "清涧", "延川", "延长", "延安", "吴堡", "绥德", "米脂", "佳县", "神木", "府谷", "横山",
        ])},
    ),
    # 1936 下半年：陕北苏区收缩，西征新区存续
    feature(
        NORTHWEST,
        "1936-07-01",
        "1936-12-31",
        {"zh": "西北革命根据地（1936 下半年收缩）", "en": "Northwest Base Area, second half of 1936"},
        {"zh": "陕北核心 / 西征新区", "en": "Northern Shaanxi core / Western Expedition area"},
        [107.0, 36.9],
        {
            "zh": "1936 年 6 月东北军、杨虎城部进逼，中共中央撤离瓦窑堡，陕北原苏区仅余保安、安塞等二三县；西征新开辟的环县、曲子、盐池等县政权仍存续。此帧分两块示意收缩后的态势。",
            "en": "In June 1936 the Northeast Army and Yang Hucheng's forces closed in; the CPC Central Committee left Wayaobao and the original Northern Shaanxi base was reduced to Bao'an, Ansai and one or two other counties, while the Western Expedition counties of Huanxian, Quzi and Yanchi survived. This frame shows the contracted situation in two lobes.",
        },
        {"type": "MultiPolygon", "coordinates": multipolygon([
            ["志丹", "安塞", "甘泉", "延安"],
            ["环县", "曲子", "盐池", "定边", "靖边", "同心"],
        ])},
    ),
    # 1937：西安事变后恢复旧苏区，陕甘宁边区筹建
    feature(
        NORTHWEST,
        "1937-01-01",
        "1937-05-07",
        {"zh": "陕甘宁边区筹建（1937）", "en": "Shaanxi–Gansu–Ningxia Border Region in formation, 1937"},
        {"zh": "陕甘宁边区", "en": "Shaanxi–Gansu–Ningxia Border Region"},
        [108.6, 36.6],
        {
            "zh": "西安事变和平解决后，红军南下接防，恢复旧苏区并扩展统战区。1937 年 5 月成立中共陕甘宁边区委员会，开始使用“陕甘宁边区”名称；9 月改西北办事处为边区政府（已在长征专题时段之外）。此帧按当时实际驻防的陕北、陇东各县示意。",
            "en": "After the peaceful settlement of the Xi'an Incident the Red Army moved south, restored the old soviet areas and expanded into united-front counties. In May 1937 the CPC Shaanxi–Gansu–Ningxia Border Region Committee was formed and the name came into use; in September the Northwest Office became the Border Region Government (outside this atlas's time range). This frame is schematic for the counties actually garrisoned at the time.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "华池", "庆阳", "合水", "宁县", "正宁", "旬邑", "淳化", "耀县", "宜君", "黄陵", "甘泉", "志丹", "安塞",
            "定边", "靖边", "环县", "曲子", "盐池",
            "安定", "清涧", "延川", "延长", "延安", "吴堡", "绥德", "米脂", "佳县", "横山",
        ])},
    ),
    # 湘鄂川黔：1934 年 11 月成立，1935 年 11 月撤离
    feature(
        XIANG_E,
        "1934-11-26",
        "1934-12-31",
        {"zh": "湘鄂川黔苏区（1934 初创）", "en": "Xiang–E–Chuan–Qian Soviet Area, 1934"},
        {"zh": "湘鄂川黔苏区", "en": "Xiang–E–Chuan–Qian Soviet Area"},
        [110.0, 29.2],
        {
            "zh": "1934 年 10 月红二、红六军团在贵州印江木黄会师，11 月 26 日在湖南大庸成立中共湘鄂川黔省委、省革命委员会和省军区。初创时以永顺、大庸、桑植、龙山为中心，另有保靖、古丈、慈利等县部分地区。",
            "en": "The Second and Sixth Army Groups met at Muhuang, Yinjiang, Guizhou in October 1934; on 26 November the CPC Xiang–E–Chuan–Qian Provincial Committee, Revolutionary Committee and Military District were founded at Dayong, Hunan. The initial base centred on Yongshun, Dayong, Sangzhi and Longshan, with parts of Baojing, Guzhang and Cili.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "永顺", "大庸", "桑植", "龙山", "保靖", "古丈", "慈利",
        ])},
    ),
    feature(
        XIANG_E,
        "1935-01-01",
        "1935-11-18",
        {"zh": "湘鄂川黔苏区（1935 扩大）", "en": "Xiang–E–Chuan–Qian Soviet Area, 1935"},
        {"zh": "湘鄂川黔苏区", "en": "Xiang–E–Chuan–Qian Soviet Area"},
        [110.0, 29.3],
        {
            "zh": "至 1935 年 1 月苏区初步建成，东西 200 余公里、南北 120 余公里，人口约 50 万；湘西攻势后一度扩展到慈利、石门、临澧、澧县、桃源及鄂西宣恩、来凤、咸丰、鹤峰等县部分地区。1935 年 11 月 19 日红二、六军团撤离，开始长征。",
            "en": "By January 1935 the base ran about 200 km east–west and 120 km north–south with some 500,000 people; after the Western Hunan offensive it briefly extended into parts of Cili, Shimen, Linli, Lixian, Taoyuan and the western Hubei counties of Xuan'en, Laifeng, Xianfeng and Hefeng. On 19 November 1935 the Second and Sixth Army Groups withdrew and began their Long March.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "永顺", "大庸", "桑植", "龙山", "保靖", "古丈", "慈利",
            "石门", "临澧", "澧县", "桃源", "宣恩", "来凤", "咸丰", "鹤峰",
        ])},
    ),
]

collection = {"type": "FeatureCollection", "features": features}
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(json.dumps(collection, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"✅ 写入 {OUT.relative_to(ROOT)}：{len(features)} 个面")
for f in features:
    p = f["properties"]
    geom = f["geometry"]
    n = len(geom["coordinates"]) if geom["type"] == "MultiPolygon" else 1
    print(f"  - {p['entityId']}: {p['startDate']} → {p['endDate']} ({n} 块)")
