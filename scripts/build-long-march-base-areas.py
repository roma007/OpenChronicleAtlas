#!/usr/bin/env python3
"""生成长征专题的苏区（革命根据地）示意覆盖层。

背景
----
长征专题此前只有事件与路线，没有「根据地范围」这一层。本脚本把
中央苏区、西北革命根据地（陕甘边/陕北/陕甘宁）、湘鄂川黔苏区、
闽浙赣苏区、湘赣苏区、川陕苏区、鄂豫皖苏区、琼崖苏区、
鄂豫陕苏区、湘鄂赣苏区、川滇黔苏区、黔东苏区、闽东苏区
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
    # 1935 年留守中央分局最后据点（于都南部禾丰、黎村、上坪，坐标示意）
    "禾丰": (115.49, 25.80),
    "黎村": (115.37, 25.79),
    "上坪": (115.34, 25.73),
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
    "温坊": (116.68, 25.57),
    "松毛岭": (116.45, 25.65),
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
    # 闽浙赣
    "弋阳": (117.43, 28.38),
    "横峰": (117.60, 28.41),
    "德兴": (117.58, 28.95),
    "贵溪": (117.24, 28.29),
    "万年": (117.06, 28.69),
    "余江": (116.82, 28.20),
    "乐平": (117.13, 28.96),
    "上饶": (117.97, 28.45),
    "玉山": (118.24, 28.68),
    "余干": (116.69, 28.70),
    "婺源": (117.86, 29.25),
    "浮梁": (117.22, 29.27),
    "广丰": (118.19, 28.44),
    "铅山": (117.71, 28.32),
    "资溪": (117.07, 27.71),
    "金溪": (116.76, 27.92),
    "东乡": (116.61, 28.25),
    "休宁": (118.18, 29.79),
    "歙县": (118.44, 29.87),
    "祁门": (117.72, 29.86),
    "太平": (118.14, 30.30),
    "石埭": (117.49, 30.21),
    "青阳": (117.85, 30.64),
    "绩溪": (118.60, 30.07),
    "泾县": (118.42, 30.69),
    "贵池": (117.49, 30.66),
    "秋浦": (117.03, 30.10),
    "松溪": (118.78, 27.53),
    "政和": (118.86, 27.37),
    "开化": (118.42, 29.14),
    "江山": (118.63, 28.74),
    # 湘赣
    "永新": (114.24, 26.94),
    "莲花": (113.96, 27.13),
    "宁冈": (114.17, 26.75),
    "泰和": (114.91, 26.79),
    "吉安": (114.99, 27.11),
    "安福": (114.62, 27.39),
    "萍乡": (113.85, 27.62),
    "分宜": (114.69, 27.82),
    "新余": (114.93, 27.82),
    "峡江": (115.32, 27.58),
    "吉水": (115.14, 27.21),
    "茶陵": (113.54, 26.79),
    "攸县": (113.35, 27.00),
    "酃县": (113.77, 26.49),
    "宜春": (114.42, 27.80),
    "桂东": (113.94, 26.08),
    "资兴": (113.24, 25.98),
    "郴县": (113.01, 25.77),
    "宜章": (112.95, 25.40),
    "耒阳": (112.86, 26.42),
    "安仁": (113.27, 26.71),
    # 川陕
    "通江": (107.24, 31.91),
    "南江": (106.84, 32.35),
    "巴中": (106.75, 31.86),
    "平昌": (107.10, 31.68),
    "达县": (107.47, 31.21),
    "宣汉": (107.73, 31.35),
    "万源": (108.04, 32.07),
    "城口": (108.66, 31.95),
    "渠县": (106.97, 30.84),
    "营山": (106.57, 31.08),
    "仪陇": (106.30, 31.27),
    "苍溪": (105.94, 31.73),
    "阆中": (105.97, 31.58),
    "广元": (105.84, 32.44),
    "旺苍": (106.29, 32.23),
    "宁强": (106.26, 32.83),
    "镇巴": (107.90, 32.54),
    "南郑": (106.94, 33.00),
    # 鄂豫皖
    "红安": (114.62, 31.29),
    "麻城": (115.03, 31.18),
    "新县": (114.88, 31.64),
    "光山": (114.92, 32.01),
    "罗山": (114.53, 32.20),
    "黄陂": (114.38, 30.88),
    "孝感": (113.92, 30.92),
    "大悟": (114.12, 31.56),
    "金寨": (115.93, 31.73),
    "六安": (116.50, 31.75),
    "霍山": (116.33, 31.39),
    "英山": (115.68, 30.73),
    "商城": (115.41, 31.80),
    "固始": (115.65, 32.17),
    "霍邱": (116.28, 32.35),
    # 琼崖
    "定安": (110.35, 19.68),
    "琼海": (110.47, 19.26),
    "文昌": (110.80, 19.61),
    "琼山": (110.35, 20.00),
    "万宁": (110.39, 18.80),
    "澄迈": (110.10, 19.74),
    "临高": (109.69, 19.91),
    "儋县": (109.58, 19.52),
    "陵水": (110.04, 18.51),
    "崖县": (109.51, 18.25),
    # 鄂豫陕
    "商州": (109.94, 33.87),
    "洛南": (110.15, 34.09),
    "丹凤": (110.33, 33.70),
    "商南": (110.88, 33.53),
    "山阳": (109.88, 33.53),
    "镇安": (109.15, 33.42),
    "柞水": (109.11, 33.69),
    "蓝田": (109.32, 34.15),
    "长安": (108.94, 34.16),
    "宁陕": (108.31, 33.31),
    "佛坪": (107.99, 33.52),
    "洋县": (107.55, 33.22),
    "旬阳": (109.36, 32.83),
    "郧西": (110.43, 32.99),
    "郧县": (110.81, 32.84),
    "卢氏": (111.05, 34.05),
    "西峡": (111.47, 33.30),
    "淅川": (111.49, 33.14),
    # 湘鄂赣
    "平江": (113.58, 28.71),
    "浏阳": (113.64, 28.16),
    "修水": (114.55, 29.03),
    "铜鼓": (114.37, 28.52),
    "万载": (114.45, 28.10),
    "宜丰": (114.78, 28.39),
    "上高": (114.92, 28.24),
    "奉新": (115.39, 28.69),
    "高安": (115.38, 28.42),
    "武宁": (115.10, 29.26),
    "瑞昌": (115.68, 29.67),
    "阳新": (115.21, 29.84),
    "大冶": (114.98, 30.10),
    "通山": (114.48, 29.60),
    "崇阳": (114.04, 29.55),
    "通城": (113.82, 29.25),
    "咸宁": (114.32, 29.85),
    "蒲圻": (113.90, 29.72),
    "鄂城": (114.89, 30.40),
    "临湘": (113.45, 29.48),
    "岳阳": (113.13, 29.36),
    "湘阴": (112.91, 28.68),
    # 川滇黔
    "黔西": (106.03, 27.01),
    "大方": (105.61, 27.14),
    "毕节": (105.29, 27.30),
    "金沙": (106.22, 27.46),
    "纳雍": (105.38, 26.78),
    "水城": (104.96, 26.59),
    "织金": (105.77, 26.66),
    # 黔东
    "沿河": (108.50, 28.56),
    "印江": (108.41, 28.00),
    "德江": (108.12, 28.26),
    "松桃": (109.20, 28.16),
    "酉阳": (108.77, 28.84),
    "秀山": (108.99, 28.45),
    "石阡": (108.23, 27.52),
    "江口": (108.85, 27.70),
    # 闽东
    "福安": (119.65, 27.09),
    "宁德": (119.55, 26.66),
    "霞浦": (120.00, 26.89),
    "福鼎": (120.22, 27.34),
    "寿宁": (119.50, 27.46),
    "周宁": (119.34, 27.12),
    "柘荣": (119.90, 27.24),
    "连江": (119.54, 26.20),
    "罗源": (119.55, 26.49),
    "古田": (118.75, 26.58),
    "屏南": (118.99, 26.91),
    "泰顺": (119.72, 27.56),
    "庆元": (119.06, 27.62),
    "景宁": (119.64, 27.97),
    "龙泉": (119.13, 28.07),
    "云和": (119.57, 28.11),
    "青田": (120.29, 28.14),
    "平阳": (120.43, 27.53),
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
MIN_ZHE_GAN = "min-zhe-gan-soviet-area"
XIANG_GAN = "xiang-gan-soviet-area"
CHUAN_SHAN = "chuan-shan-soviet-area"
E_YU_WAN = "e-yu-wan-soviet-area"
QIONG_YA = "qiong-ya-soviet-area"
E_YU_SHAN = "e-yu-shan-soviet-area"
XIANG_E_GAN = "xiang-e-gan-soviet-area"
CHUAN_DIAN_QIAN = "chuan-dian-qian-soviet-area"
QIAN_DONG = "qian-dong-soviet-area"
MIN_DONG = "min-dong-soviet-area"

features = [
    # 中央苏区：1933 秋鼎盛 → 1934-10 主力出发后中央分局留守 → 1934-12 县城全失 → 1935-03 于都南部最后据点丧失
    # 1933-04 闽北、信抚两分区划归闽赣省（属中央苏区）；1934-01 闽北分区重归闽浙赣省。
    feature(
        CENTRAL,
        "1933-09-25",
        "1933-12-31",
        {"zh": "中央苏区（1933 秋鼎盛，含闽赣省）", "en": "Central Soviet Area, autumn 1933 (including Min-Gan)"},
        {"zh": "中央苏区", "en": "Central Soviet Area"},
        [116.03, 25.89],
        {
            "zh": "1933 年秋中央苏区鼎盛时期，辖江西、福建、闽赣、粤赣四个省级苏维埃政权、约 60 个行政县，总面积约 8.4 万平方公里，人口约 453 万。此时闽北、信抚两分区已划归闽赣省，故此帧含闽北县份。此面按 24 个长期占有的县及闽赣省县份示意，不代表实际控制线。 说明：中央苏区形成于 1930—1931 年，1931 年 11 月中华苏维埃共和国临时中央政府在瑞金成立；此处 1933-09-25 是本专题的时间起点，不是苏区建立日期。",
            "en": "At its height in autumn 1933 the Central Soviet Area held four provincial soviet governments (Jiangxi, Fujian, Min-Gan and Yue-Gan), about 60 counties, some 84,000 km² and a population of about 4.53 million. The northern Fujian and Xin-Fu sub-districts had by then been transferred to Min-Gan Province, so this frame includes the northern Fujian counties. The polygon is schematic, based on the 24 long-held counties and the Min-Gan counties, and is not a control line. Note: the Central Soviet Area took shape in 1930–31 and the Chinese Soviet Provisional Central Government was set up at Ruijin in November 1931; 25 September 1933 is merely this atlas’s start date, not when the area was founded.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "瑞金", "会昌", "于都", "兴国", "宁都", "石城", "广昌", "黎川",
            "建宁", "泰宁", "长汀", "上杭", "龙岩", "永定", "连城", "宁化",
            "清流", "明溪", "武平", "寻乌", "安远", "信丰", "上犹", "崇义",
            "南丰", "宜黄", "乐安", "永丰", "万安", "遂川", "光泽", "邵武",
            "崇安", "建阳", "浦城", "将乐", "沙县", "建瓯",
        ])},
    ),
    feature(
        CENTRAL,
        "1934-01-01",
        "1934-04-30",
        {"zh": "中央苏区（1934 年初，闽北已划回闽浙赣）", "en": "Central Soviet Area, early 1934 (northern Fujian returned to Min-Zhe-Gan)"},
        {"zh": "中央苏区", "en": "Central Soviet Area"},
        [116.03, 25.89],
        {
            "zh": "1934 年 1 月闽北分区重归闽浙赣省，中央苏区范围相应收缩。此帧去掉崇安、浦城、光泽、邵武、建阳、建瓯等闽北县份，约当广昌失守（4 月 28 日）前的范围。1934 年 10 月主力红军出发后苏区各县陆续失守。",
            "en": "In January 1934 the northern Fujian sub-district returned to Min-Zhe-Gan Province and the Central Soviet Area contracted accordingly. This frame removes the northern Fujian counties of Chong'an, Pucheng, Guangze, Shaowu, Jianyang and Jian'ou and roughly corresponds to the area before Guangchang fell on 28 April 1934. After the main Red Army left in October 1934 the counties fell one by one.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "瑞金", "会昌", "于都", "兴国", "宁都", "石城", "广昌", "黎川",
            "建宁", "泰宁", "长汀", "上杭", "龙岩", "永定", "连城", "宁化",
            "清流", "明溪", "武平", "寻乌", "安远", "信丰", "上犹", "崇义",
            "南丰", "宜黄", "乐安", "永丰", "万安", "遂川", "将乐", "沙县",
        ])},
    ),
    feature(
        CENTRAL,
        "1934-05-01",
        "1934-09-25",
        {"zh": "中央苏区（1934 年夏，六路分兵后收缩）", "en": "Central Soviet Area, summer 1934 (after the six-way dispersal)"},
        {"zh": "中央苏区", "en": "Central Soviet Area"},
        [116.03, 25.89],
        {
            "zh": "1934 年 4 月 28 日广昌失守后，国民党军六路向苏区中心区推进，北线退守石城以北，闽西北与闽南各县陆续丢失。此帧为 1934 年夏收缩后的示意范围，仅存瑞金、会昌、于都、兴国、宁都、石城、长汀、连城、宁化、清流、明溪等县部分地区，不代表实际控制线。",
            "en": "After Guangchang fell on 28 April 1934 the KMT advanced on the Soviet core from six directions; the northern line fell back north of Shicheng and counties in north-western and southern Fujian were lost. This frame schematically shows the contracted area in summer 1934, retaining parts of Ruijin, Huichang, Yudu, Xingguo, Ningdu, Shicheng, Changting, Liancheng, Ninghua, Qingliu and Mingxi, and is not a control line.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "瑞金", "会昌", "于都", "兴国", "宁都", "石城", "长汀", "连城",
            "宁化", "清流", "明溪", "温坊", "松毛岭",
        ])},
    ),
    feature(
        CENTRAL,
        "1934-09-26",
        "1934-10-10",
        {"zh": "中央苏区（1934 年 10 月初，仅存瑞金、于都、会昌等一小块地区）", "en": "Central Soviet Area, early October 1934 (only a small pocket around Ruijin, Yudu and Huichang)"},
        {"zh": "中央苏区", "en": "Central Soviet Area"},
        [116.03, 25.89],
        {
            "zh": "1934 年 9 月下旬松毛岭失守、9 月 26 日石城阻击战开始后，中央苏区急剧缩小；到 10 月初，仅存瑞金、会昌、于都、兴国、长汀等县的一小块地区。10 月 10 日前后主力红军从瑞金、于都出发，各县随后陆续失守。此面为示意范围，不代表实际控制线。",
            "en": "After Songmaoling fell in late September and the Shicheng blocking battle opened on 26 September 1934 the Central Soviet Area shrank rapidly; by early October only a small pocket around Ruijin, Huichang, Yudu, Xingguo and Changting remained. Around 10 October the main Red Army left from Ruijin and Yudu, and the counties fell one by one. The polygon is schematic and not a control line.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "瑞金", "会昌", "于都", "兴国", "长汀", "松毛岭",
        ])},
    ),
    feature(
        CENTRAL,
        "1934-10-11",
        "1934-10-26",
        {"zh": "中央苏区（1934 年 10 月中下旬，主力西进后中央分局留守）", "en": "Central Soviet Area, mid-to-late October 1934 (Central Bureau stays behind after the main force moves west)"},
        {"zh": "中央苏区", "en": "Central Soviet Area"},
        [116.03, 25.89],
        {
            "zh": "1934 年 10 月 10 日前后，中央红军主力 8.6 万余人从瑞金、于都出发；10 月 17 日起渡过于都河。主力西进后，中央苏区并未立即消失：中共中央分局、中央政府办事处、中央军区率红 24 师及独立团、地方游击队等留守。此前 10 月 6 日石城失守、14 日兴国失守；本帧约当宁都失守（10 月 26 日）前，尚存瑞金、于都、会昌、宁都、长汀、宁化等县部分地区的示意范围，非实际控制线。",
            "en": "Around 10 October 1934 the main Central Red Army, some 86,000 strong, set out from Ruijin and Yudu and from 17 October crossed the Yudu River. The Central Soviet Area did not vanish at once: the Central Bureau, Central Government Office and Central Military Region stayed behind with the 24th Division, independent regiments and local guerrillas. Shicheng had fallen on 6 October and Xingguo on 14 October; this frame, roughly up to the fall of Ningdu on 26 October, schematically retains parts of Ruijin, Yudu, Huichang, Ningdu, Changting and Ninghua and is not a control line.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "瑞金", "会昌", "于都", "宁都", "长汀", "宁化",
        ])},
    ),
    feature(
        CENTRAL,
        "1934-10-27",
        "1934-12-01",
        {"zh": "中央苏区（1934 年 10 月末至 12 月初，各县县城相继失守）", "en": "Central Soviet Area, late October to early December 1934 (county towns fall in succession)"},
        {"zh": "中央苏区", "en": "Central Soviet Area"},
        [116.03, 25.89],
        {
            "zh": "宁都失守（10 月 26 日）后，国民党军继续向苏区腹地推进：11 月 1 日长汀失守，11 月 10 日瑞金失守，11 月 17 日于都失守，11 月 23 日会昌失守，12 月 1 日（一说 11 月 30 日）宁化失守。至此中央苏区所有县城均告沦陷，连片苏区瓦解，仅剩偏远山区。此帧以瑞金、于都、会昌、长汀、宁化为示意范围，不代表逐日实际控制线。",
            "en": "After Ningdu fell on 26 October the KMT pushed on: Changting fell on 1 November, Ruijin on 10 November, Yudu on 17 November, Huichang on 23 November and Ninghua on 1 December (some accounts say 30 November). All county towns of the Central Soviet Area were then occupied and the contiguous base collapsed, leaving only remote mountain areas. This schematic frame uses Ruijin, Yudu, Huichang, Changting and Ninghua and does not represent day-by-day control.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "瑞金", "于都", "会昌", "长汀", "宁化",
        ])},
    ),
    feature(
        CENTRAL,
        "1934-12-02",
        "1935-03-10",
        {"zh": "中央苏区最后据点（1934 年 12 月—1935 年 3 月，于都南部禾丰、黎村、上坪一带）", "en": "Last pocket of the Central Soviet Area, December 1934–March 1935 (Hefeng, Licun and Shangping in southern Yudu)"},
        {"zh": "中央苏区", "en": "Central Soviet Area"},
        [115.40, 25.77],
        {
            "zh": "1934 年 12 月初各县县城全部沦陷后，中央分局、中央政府办事处、中央军区率红 24 师、独立团等退守于都南部禾丰、黎村、上坪一带山区，继续领导留守红军和群众坚持斗争。1935 年 2 月 17 日中央分局在于都禾丰召开紧急会议，决定分九路突围；3 月 9 日至 10 日项英、陈毅、贺昌率最后一路从上坪出发，贺昌在会昌天门嶂牺牲；3 月上旬各路突围部队全部离开于南地区，上坪被称为中央苏区最后一块红色土地。此后转为以油山等地为中心的南方三年游击战争。此面为于都南部山区的示意范围，非实际控制线。",
            "en": "After all county towns fell in early December 1934 the Central Bureau, Central Government Office and Central Military Region withdrew with the 24th Division and independent regiments to the mountains around Hefeng, Licun and Shangping in southern Yudu. On 17 February 1935 the Central Bureau met at Hefeng and decided on a nine-route breakout; on 9–10 March the last route under Xiang Ying, Chen Yi and He Chang left Shangping, and He Chang died at Tianmenzhang in Huichang. By early March all breakout forces had left southern Yudu; Shangping is called the last red soil of the Central Soviet Area. The struggle then became the three-year guerrilla war centred on Youshan and other areas. This polygon is a schematic of the southern Yudu mountain pocket, not a control line.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "禾丰", "黎村", "上坪",
        ])},
    ),
    # 西北革命根据地：陕甘边 + 陕北，1934 年两块尚未完全连片
    feature(
        NORTHWEST,
        "1933-09-25",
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
    # 闽浙赣（赣东北）苏区：1933 年闽北、信抚已划归闽赣省；1934-01 闽北划回
    feature(
        MIN_ZHE_GAN,
        "1933-09-25",
        "1933-12-31",
        {"zh": "闽浙赣苏区（1933，赣东北与皖浙边）", "en": "Min-Zhe-Gan Soviet Area, 1933"},
        {"zh": "闽浙赣苏区", "en": "Min-Zhe-Gan Soviet Area"},
        [117.6, 28.6],
        {
            "zh": "1932 年底赣东北省改称闽浙赣省，方志敏任省苏维埃主席，省会横峰葛源。鼎盛时地跨闽浙皖赣四省边区，赣东北中心区含横峰、弋阳、德兴、贵溪、万年、余江、乐平、上饶、玉山、余干等县，另有皖南、浙西苏区。1933 年 4 月闽北、信抚两分区划归闽赣省，故此帧不含闽北。",
            "en": "At the end of 1932 the Gan-Dongbei Province was renamed Min-Zhe-Gan, with Fang Zhimin as soviet chairman and GE Yuan in Hengfeng as its capital. At its height it straddled the Fujian–Zhejiang–Anhui–Jiangxi border: the Gan-Dongbei core covered Hengfeng, Yiyang, Dexing, Guixi, Wannian, Yujiang, Leping, Shangrao, Yushan and Yugan, with sub-districts in southern Anhui and western Zhejiang. In April 1933 the northern Fujian and Xin-Fu sub-districts were transferred to Min-Gan Province, so this frame excludes northern Fujian.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "弋阳", "横峰", "德兴", "贵溪", "万年", "余江", "乐平", "上饶",
            "玉山", "余干", "婺源", "浮梁", "休宁", "歙县", "祁门", "太平",
            "石埭", "青阳", "绩溪", "泾县", "贵池", "秋浦", "开化", "江山",
        ])},
    ),
    feature(
        MIN_ZHE_GAN,
        "1934-01-01",
        "1934-11-30",
        {"zh": "闽浙赣苏区（1934，闽北划回）", "en": "Min-Zhe-Gan Soviet Area, 1934"},
        {"zh": "闽浙赣苏区", "en": "Min-Zhe-Gan Soviet Area"},
        [117.8, 28.4],
        {
            "zh": "1934 年 1 月闽北分区重归闽浙赣省，苏区范围恢复到赣东北、闽北、皖南、浙西。1934 年 11 月红十军团离开赣东北，同月底国民党军占领葛源，苏区转入三年游击战争。此帧止于 1934 年 11 月底。",
            "en": "In January 1934 the northern Fujian sub-district returned to Min-Zhe-Gan, restoring the base to Gan-Dongbei, northern Fujian, southern Anhui and western Zhejiang. In November 1934 the Red Tenth Army Corps left Gan-Dongbei and the KMT took GE Yuan at the end of the month, after which the area became a three-year guerrilla zone. This frame ends in late November 1934.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "弋阳", "横峰", "德兴", "贵溪", "万年", "余江", "乐平", "上饶",
            "玉山", "余干", "婺源", "浮梁", "休宁", "歙县", "祁门", "太平",
            "石埭", "青阳", "绩溪", "泾县", "贵池", "秋浦", "开化", "江山",
            "崇安", "浦城", "光泽", "邵武", "建阳", "铅山", "广丰", "建瓯",
            "松溪", "政和",
        ])},
    ),
    # 湘赣苏区
    feature(
        XIANG_GAN,
        "1933-09-25",
        "1934-08-06",
        {"zh": "湘赣苏区（1933—1934）", "en": "Xiang-Gan Soviet Area, 1933–1934"},
        {"zh": "湘赣苏区", "en": "Xiang-Gan Soviet Area"},
        [114.2, 26.9],
        {
            "zh": "以永新为中心的湘赣苏区，鼎盛时包括赣江以西、株萍铁路和袁水以南、粤汉铁路以东、大余以北的湘赣两省 25 个县，约 2.8 万平方公里、100 万基本苏区人口。1934 年 7 月中心区域被国民党军占领，红六军团退至永新牛田、泰和津洞一线。",
            "en": "The Xiang-Gan Soviet Area centred on Yongxin. At its height it covered 25 counties in Jiangxi and Hunan west of the Gan River, south of the Zhuzhou–Pingxiang railway and the Yuan River, east of the Canton–Hankou railway and north of Dayu — about 28,000 km² with a million people in the core. In July 1934 the KMT took the central area and the Sixth Army Group withdrew to Niutian in Yongxin and Jindong in Taihe.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "永新", "莲花", "宁冈", "遂川", "泰和", "万安", "吉安", "安福",
            "萍乡", "分宜", "新余", "峡江", "吉水", "茶陵", "攸县", "酃县",
            "宜春", "上犹", "崇义", "桂东", "资兴", "郴县", "宜章", "耒阳", "安仁",
        ])},
    ),
    feature(
        XIANG_GAN,
        "1934-08-07",
        "1937-05-07",
        {"zh": "湘赣边游击区（1934—1937）", "en": "Xiang-Gan Border Guerrilla Area, 1934–1937"},
        {"zh": "湘赣边游击区", "en": "Xiang-Gan Border Guerrilla Area"},
        [114.1, 26.9],
        {
            "zh": "1934 年 8 月 7 日红六军团从遂川横石、新江口西征后，湘赣省委、省军区率留守部队于 10 月转入武功山，以安福、永新、莲花、萍乡、茶陵、攸县、酃县、宜春边界坚持游击战争，直至 1937 年抗战爆发。此帧为游击区示意。",
            "en": "After the Sixth Army Group left from Hengshi and Xinjiangkou in Suichuan on 7 August 1934, the Xiang-Gan provincial committee and military district moved into the Wugong Mountains in October and waged guerrilla war along the borders of Anfu, Yongxin, Lianhua, Pingxiang, Chaling, Youxian, Lingxian and Yichun until the war of resistance broke out in 1937. This frame is schematic for the guerrilla area.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "安福", "永新", "莲花", "萍乡", "茶陵", "攸县", "酃县", "宜春",
        ])},
    ),
    # 川陕苏区
    feature(
        CHUAN_SHAN,
        "1933-09-25",
        "1935-04-21",
        {"zh": "川陕苏区（1933—1935 鼎盛）", "en": "Chuan-Shan Soviet Area, 1933–1935"},
        {"zh": "川陕苏区", "en": "Chuan-Shan Soviet Area"},
        [107.2, 31.9],
        {
            "zh": "红四方面军 1932 年底入川北，以通江、南江、巴中为中心创建川陕苏区。1933 年 8—10 月仪南、营渠、宣达三次进攻战役后进入鼎盛：东起城口、西至嘉陵江、北抵镇巴宁强、南控营山渠县，约 4.2 万平方公里、500 余万人口，建 23 县 1 市苏维埃政权，是仅次于中央苏区的第二大苏区。1935 年 3—4 月红四方面军西渡嘉陵江，苏区结束。",
            "en": "The Fourth Front Army entered northern Sichuan at the end of 1932 and built the Chuan-Shan Soviet Area around Tongjiang, Nanjiang and Bazhong. After the Yinan, Yingqu and Xuanda campaigns of August–October 1933 it reached its height: from Chengkou in the east to the Jialing River in the west, from Zhenba and Ningqiang in the north to Yingshan and Quxian in the south — about 42,000 km² and more than five million people, with 23 county and one city soviet, second only to the Central Soviet Area. In March–April 1935 the Fourth Front Army crossed the Jialing River and the base ended.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "通江", "南江", "巴中", "平昌", "达县", "宣汉", "万源", "城口",
            "渠县", "营山", "仪陇", "苍溪", "阆中", "广元", "旺苍", "宁强", "镇巴",
        ])},
    ),
    feature(
        CHUAN_SHAN,
        "1935-04-22",
        "1937-05-07",
        {"zh": "巴山游击区（1935—1937）", "en": "Bashan Guerrilla Area, 1935–1937"},
        {"zh": "巴山游击区", "en": "Bashan Guerrilla Area"},
        [107.0, 32.4],
        {
            "zh": "1935 年 4 月红四方面军西渡嘉陵江后，留下的巴山游击队在通江、南江北部与川陕边坚持斗争，直至 1937 年。此帧为游击区示意，不代表巩固的苏区。",
            "en": "After the Fourth Front Army crossed the Jialing River in April 1935, the Bashan guerrillas left behind held out in northern Tongjiang and Nanjiang and along the Sichuan–Shaanxi border until 1937. This frame is schematic for a guerrilla area, not a consolidated soviet.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "南江", "通江", "南郑", "宁强",
        ])},
    ),
    # 鄂豫皖苏区
    feature(
        E_YU_WAN,
        "1933-09-25",
        "1934-11-15",
        {"zh": "鄂豫皖苏区（1933—1934 残存）", "en": "E-Yu-Wan Soviet Area, 1933–1934"},
        {"zh": "鄂豫皖苏区", "en": "E-Yu-Wan Soviet Area"},
        [115.2, 31.4],
        {
            "zh": "1932 年 10 月红四方面军主力西征后，鄂豫皖省委以留下的红二十五军坚持斗争。1933 年 7 月七里坪战役失利，苏区大为缩小；10 月紫云寨会议后转为游击战，在天台山、老君山恢复两小块根据地，皖西北亦保有部分苏区。此帧分鄂东北、皖西北两块示意。",
            "en": "After the Fourth Front Army left in October 1932 the E-Yu-Wan provincial committee held on with the re-formed 25th Army. The failure at Qiliping in July 1933 greatly reduced the base; after the Ziyunzhai meeting in October the Reds turned to guerrilla war, recovering two small areas in Tiantai and Laojun mountains while retaining part of north-western Anhui. This frame shows the E-Dongbei and Wan-Xibei lobes.",
        },
        {"type": "MultiPolygon", "coordinates": multipolygon([
            ["红安", "麻城", "新县", "光山", "罗山", "黄陂", "孝感", "大悟"],
            ["金寨", "六安", "霍山", "英山", "商城", "固始", "霍邱"],
        ])},
    ),
    feature(
        E_YU_WAN,
        "1934-11-16",
        "1937-05-07",
        {"zh": "鄂豫皖边游击区（1934—1937）", "en": "E-Yu-Wan Border Guerrilla Area, 1934–1937"},
        {"zh": "鄂豫皖边游击区", "en": "E-Yu-Wan Border Guerrilla Area"},
        [115.6, 31.3],
        {
            "zh": "1934 年 11 月 16 日红二十五军从罗山何家冲出发长征，鄂豫皖省委常委高敬亭奉命重建红二十八军，在大别山区坚持三年游击战争，直至 1937 年改编为新四军第四支队。此帧为大别山游击区示意。",
            "en": "On 16 November 1934 the 25th Army left Hejiachong in Luoshan on the Long March. Gao Jingting, a provincial standing committee member, re-formed the 28th Army and waged three years of guerrilla war in the Dabie Mountains until it became the 4th Detachment of the New Fourth Army in 1937. This frame is schematic for the Dabie Mountain guerrilla area.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "红安", "麻城", "新县", "光山", "罗山", "黄陂", "孝感", "大悟",
            "金寨", "六安", "霍山", "英山", "商城", "固始", "霍邱",
        ])},
    ),
    # 琼崖苏区
    feature(
        QIONG_YA,
        "1933-09-25",
        "1936-04-30",
        {"zh": "琼崖苏区（1933—1936 母瑞山—琼文）", "en": "Qiong-Ya Soviet Area, 1933–1936"},
        {"zh": "琼崖苏区", "en": "Qiong-Ya Soviet Area"},
        [110.4, 19.6],
        {
            "zh": "1932 年国民党陈汉光旅“围剿”后，琼崖苏区大部分丧失；冯白驹率 100 余人在母瑞山坚持 8 个多月，1933 年 4 月 25 人突围回琼山，随后在琼文地区恢复党组织与红军。此帧以母瑞山、琼文两块示意，范围远小于 1931 年鼎盛时期。",
            "en": "After Chen Hanguang's 1932 encirclement most of the Qiong-Ya base was lost. Feng Baiju held out on Mount Murui with about 100 men for over eight months; in April 1933 25 survivors reached Qiongshan and rebuilt the party and Red Army in the Qiong-Wen area. This frame shows the Murui and Qiong-Wen lobes, far smaller than the 1931 peak.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "定安", "琼海", "万宁", "文昌", "琼山",
        ])},
    ),
    feature(
        QIONG_YA,
        "1936-05-01",
        "1937-05-07",
        {"zh": "琼崖红军游击队活动区（1936—1937）", "en": "Qiong-Ya Red Army Guerrilla Area, 1936–1937"},
        {"zh": "琼崖红军游击队", "en": "Qiong-Ya Red Army Guerrillas"},
        [109.9, 19.4],
        {
            "zh": "1936 年 5 月琼崖特委四届五次扩大会议决定成立琼崖红军游击队司令部，下辖 7 个支队，活动范围扩展到琼山、文昌、琼东、乐会、万宁、定安、澄迈、临高、儋县、陵水、崖县等县部分地区。此帧为游击活动区示意。",
            "en": "In May 1936 the Qiong-Ya prefectural committee decided to form a Red Army guerrilla headquarters with seven detachments, extending activity into parts of Qiongshan, Wenchang, Qiongdong, Lehui, Wanning, Ding'an, Chengmai, Lingao, Danxian, Lingshui and Yaoxian. This frame is schematic for the guerrilla area.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "琼山", "文昌", "琼海", "万宁", "定安", "澄迈", "临高", "儋县",
            "陵水", "崖县",
        ])},
    ),
    # 鄂豫陕苏区
    feature(
        E_YU_SHAN,
        "1934-12-10",
        "1935-07-15",
        {"zh": "鄂豫陕苏区（1934—1935 鼎盛）", "en": "E-Yu-Shan Soviet Area, 1934–1935"},
        {"zh": "鄂豫陕苏区", "en": "E-Yu-Shan Soviet Area"},
        [109.8, 33.7],
        {
            "zh": "1934 年 12 月 10 日庾家河会议决定在鄂豫陕边创建苏区，改鄂豫皖省委为鄂豫陕省委。至 1935 年 5 月，以商洛为中心，东起卢氏、西峡、淅川边，西至佛坪、洋县边，南起郧县、郧西和旬阳边，北至长安、蓝田边，人口近 50 万、耕地 90 多万亩，是红军长征途中唯一建立的根据地。",
            "en": "On 10 December 1934 the Yujiahe meeting decided to create a soviet in the E-Yu-Shan border area and renamed the E-Yu-Wan provincial committee the E-Yu-Shan provincial committee. By May 1935, centred on Shangluo, it ran from the Lushi–Xixia–Xichuan border in the east to the Foping–Yangxian border in the west, and from the Yunxian–Yunxi–Xunyang border in the south to the Chang'an–Lantian border in the north, with nearly 500,000 people and over 900,000 mu of farmland — the only base area established during the Long March.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "商州", "洛南", "丹凤", "商南", "山阳", "镇安", "柞水", "蓝田",
            "长安", "宁陕", "佛坪", "洋县", "旬阳", "郧西", "郧县", "卢氏",
            "西峡", "淅川",
        ])},
    ),
    feature(
        E_YU_SHAN,
        "1935-07-16",
        "1937-05-07",
        {"zh": "鄂豫陕边游击区（1935—1937 红 74 师）", "en": "E-Yu-Shan Border Guerrilla Area, 1935–1937"},
        {"zh": "鄂豫陕边游击区", "en": "E-Yu-Shan Border Guerrilla Area"},
        [109.7, 33.5],
        {
            "zh": "1935 年 7 月红二十五军主力西征北上后，鄂陕、豫陕两特委合并为陕南特委，组建红 74 师，在鄂豫陕边 20 余县坚持游击战争，直至 1937 年 4 月奉命离开商洛整训。此帧去掉主力北上后放弃的北部蓝田、长安与东部卢氏、西峡、淅川边缘。",
            "en": "After the main force of the 25th Army left in July 1935, the E-Shan and Yu-Shan committees merged into the Shannan committee and formed the 74th Division, which waged guerrilla war across more than 20 counties of the E-Yu-Shan border until April 1937, when it was ordered to leave Shangluo for training. This frame drops the northern Lantian–Chang'an and eastern Lushi–Xixia–Xichuan edges abandoned after the main force left.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "商州", "洛南", "丹凤", "商南", "山阳", "镇安", "柞水",
            "宁陕", "佛坪", "洋县", "旬阳", "郧西", "郧县",
        ])},
    ),
    # 湘鄂赣苏区
    feature(
        XIANG_E_GAN,
        "1933-09-25",
        "1934-06-30",
        {"zh": "湘鄂赣苏区（1933—1934）", "en": "Xiang-E-Gan Soviet Area, 1933–1934"},
        {"zh": "湘鄂赣苏区", "en": "Xiang-E-Gan Soviet Area"},
        [114.3, 28.9],
        {
            "zh": "湘鄂赣苏区横跨湘东北、鄂东南、赣西北，以平江、浏阳、修水、铜鼓、万载为中心，鼎盛时包括湘鄂赣三省边界 20 余县的大部或一部。1933 年 7 月红十六军缩编为红十六师，继续坚持苏区斗争。",
            "en": "The Xiang-E-Gan Soviet Area straddled north-eastern Hunan, south-eastern Hubei and north-western Jiangxi, centred on Pingjiang, Liuyang, Xiushui, Tonggu and Wanzai. At its height it covered most or part of more than 20 counties along the three-province border. In July 1933 the 16th Army was reduced to the 16th Division, which continued to hold the base.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "平江", "浏阳", "修水", "铜鼓", "万载", "宜丰", "上高", "奉新",
            "高安", "武宁", "瑞昌", "阳新", "大冶", "通山", "崇阳", "通城",
            "咸宁", "蒲圻", "鄂城", "临湘", "岳阳", "湘阴", "萍乡", "分宜", "宜春",
        ])},
    ),
    feature(
        XIANG_E_GAN,
        "1934-07-01",
        "1937-05-07",
        {"zh": "湘鄂赣边游击区（1934—1937）", "en": "Xiang-E-Gan Border Guerrilla Area, 1934–1937"},
        {"zh": "湘鄂赣边游击区", "en": "Xiang-E-Gan Border Guerrilla Area"},
        [114.2, 28.7],
        {
            "zh": "1934 年六七月事件后，湘鄂赣苏区大部被国民党军占领，苏区被分割成十一块，红十六师率先转入南方三年游击战争。此后以平江为中心，游击区包括平江、浏阳、修水、铜鼓、万载、宜丰、武宁、通城、崇阳、通山、阳新、大冶、瑞昌、临湘、岳阳等县大部或一部，直至 1937 年改编为新四军第一支队第一团。",
            "en": "After the June–July 1934 incident most of the Xiang-E-Gan base was taken by the KMT and split into eleven pieces; the 16th Division was among the first to turn to the three-year guerrilla war in the south. Centred on Pingjiang, the guerrilla area covered most or part of Pingjiang, Liuyang, Xiushui, Tonggu, Wanzai, Yifeng, Wuning, Tongcheng, Chongyang, Tongshan, Yangxin, Daye, Ruichang, Linxiang and Yueyang until it became the 1st Regiment of the New Fourth Army's 1st Detachment in 1937.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "平江", "浏阳", "修水", "铜鼓", "万载", "宜丰", "武宁", "通城",
            "崇阳", "通山", "阳新", "大冶", "瑞昌", "临湘", "岳阳",
        ])},
    ),
    # 川滇黔苏区
    feature(
        CHUAN_DIAN_QIAN,
        "1936-02-05",
        "1936-03-31",
        {"zh": "川滇黔苏区（1936 黔大毕）", "en": "Chuan-Dian-Qian Soviet Area, 1936"},
        {"zh": "川滇黔苏区", "en": "Chuan-Dian-Qian Soviet Area"},
        [105.7, 27.0],
        {
            "zh": "1936 年 2 月 5 日红二、红六军团在黔西开会，决定在黔西、大定（今大方）、毕节建立根据地；2 月 8 日中华苏维埃人民共和国川滇黔省革命委员会在大定成立，随后迁毕节。红军在黔西北建立 8 个区、95 个乡苏维埃，2 月 27 日撤离。这是红二方面军长征途中建立的唯一一块根据地。",
            "en": "On 5 February 1936 the Second and Sixth Army Groups met at Qianxi and decided to build a base at Qianxi, Dading (modern Dafang) and Bijie. On 8 February the Chuan-Dian-Qian Provincial Revolutionary Committee was founded at Dading and later moved to Bijie. The Reds set up eight district and 95 township soviets in north-western Guizhou before withdrawing on 27 February. It was the only base area the Second Front Army established during the Long March.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "黔西", "大方", "毕节", "金沙", "纳雍", "水城", "织金",
        ])},
    ),
    # 黔东苏区
    feature(
        QIAN_DONG,
        "1934-05-01",
        "1934-10-31",
        {"zh": "黔东苏区（1934）", "en": "Qian-Dong Soviet Area, 1934"},
        {"zh": "黔东苏区", "en": "Qian-Dong Soviet Area"},
        [108.6, 28.2],
        {
            "zh": "1934 年 5 月红三军进入黔东，6 月 19 日枫香溪会议决定创建黔东特区，7 月 21 日黔东特区革命委员会在沿河铅厂坝成立。苏区包括沿河、印江、德江、松桃、酉阳、秀山等县毗连地区，纵横 200 余里、人口 10 万以上，至 9 月扩大到石阡、江口边缘。10 月红六军团与红三军在木黄会师后，主力东进湘西。",
            "en": "The Third Army entered eastern Guizhou in May 1934; the Fengxiangxi meeting of 19 June decided to create the Qian-Dong special district, and on 21 July its revolutionary committee was founded at Yanhe. The base covered the adjoining parts of Yanhe, Yinjiang, Dejiang, Songtao, Youyang and Xiushan — over 200 li across and more than 100,000 people — and by September extended to the edges of Shiqian and Jiangkou. After the Sixth Army Group met the Third Army at Muhuang in October, the main force moved east into western Hunan.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "沿河", "印江", "德江", "松桃", "酉阳", "秀山", "石阡", "江口",
        ])},
    ),
    # 闽东苏区
    feature(
        MIN_DONG,
        "1934-01-01",
        "1935-01-31",
        {"zh": "闽东苏区（1934）", "en": "Min-Dong Soviet Area, 1934"},
        {"zh": "闽东苏区", "en": "Min-Dong Soviet Area"},
        [119.7, 27.0],
        {
            "zh": "1934 年 2 月闽东工农兵第一次代表大会在福安柏柱洋召开，成立闽东苏维埃政府，马立峰任主席。全盛时辖福霞、安德、福寿、霞鼎、宁德、安福、连江、罗源、周墩等县苏，42 个区、800 多个乡苏维埃，方圆 1.1 万平方公里、人口近百万，是中央红军长征前全国八大根据地之一。1934 年 10 月国民党重兵“围剿”，1935 年 1 月转为游击区。",
            "en": "In February 1934 the first workers', peasants' and soldiers' congress of eastern Fujian met at Baizhuyang in Fu'an and founded the Min-Dong Soviet Government under Ma Lifeng. At its height it held county soviets including Fuxia, Ande, Fushou, Xiading, Ningde, Anfu, Lianjiang, Luoyuan and Zhoudun — 42 districts and over 800 township soviets, some 11,000 km² and nearly a million people — one of the eight major base areas before the Central Red Army's Long March. A heavy KMT encirclement began in October 1934 and the area became a guerrilla zone in January 1935.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "福安", "宁德", "霞浦", "福鼎", "寿宁", "周宁", "柘荣", "连江",
            "罗源", "古田", "屏南", "政和", "泰顺",
        ])},
    ),
    feature(
        MIN_DONG,
        "1935-02-01",
        "1937-05-07",
        {"zh": "闽东游击区（1935—1937）", "en": "Min-Dong Guerrilla Area, 1935–1937"},
        {"zh": "闽东游击区", "en": "Min-Dong Guerrilla Area"},
        [119.8, 27.2],
        {
            "zh": "1935 年 1 月洋面山会议决定变苏区为游击区，闽东独立师转入外围。5 月重建闽东特委，采取“一面向外发展新区，一面恢复老区”的方针，游击区扩展到闽东与浙南边境 20 余县，包括泰顺、庆元、景宁、龙泉、云和、青田、平阳等县边界，直至 1937 年成立闽东人民抗日军政委员会。",
            "en": "In January 1935 the Yangmianshan meeting decided to turn the soviet into a guerrilla zone and move the Min-Dong Independent Division to the periphery. The prefectural committee was rebuilt in May and adopted a policy of expanding outward while recovering the old areas; the guerrilla zone spread across more than 20 counties on the eastern Fujian–southern Zhejiang border, including the edges of Taishun, Qingyuan, Jingning, Longquan, Yunhe, Qingtian and Pingyang, until the Min-Dong People's Anti-Japanese Military and Political Committee was formed in 1937.",
        },
        {"type": "Polygon", "coordinates": polygon([
            "福安", "宁德", "霞浦", "福鼎", "寿宁", "周宁", "柘荣", "连江",
            "罗源", "古田", "屏南", "政和", "泰顺", "庆元", "景宁", "龙泉",
            "云和", "青田", "平阳",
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
