#!/usr/bin/env python3
"""生成抗日战争专题的日军占领区（沦陷区）示意覆盖层。

方法
----
- 东北：1931.9—1932.2.4 为手绘局部示意面（辽宁、吉林主要城镇与齐克沿线，
  不含哈尔滨、通化、热河）；1932.2.5 起直接采用民国省界（1937 省界：
  辽宁、吉林、黑龙江，1933.3 起加热河），与地图底图的民国省界一致，
  因而包含海拉尔、满洲里等呼伦贝尔地区。
- 华北、华东、华中、华南、海南及 1944 年豫湘桂新占领区：以铁路、公路
  与主要城市据点为中心生成窄带/小块示意面，不再用大凸包把整个华北、
  华东涂黑；抗日根据地（山地、平原游击区）保持留白或由上层的根据地
  遮罩覆盖，体现「点线控制 + 敌后根据地穿插」的历史大势。
- 全部标 `precision: schematic`，不代表精确占领线。

用法
----
  python3 scripts/build-anti-japanese-war-occupied-areas.py
"""

from __future__ import annotations

import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ATLAS = ROOT / "data" / "atlases" / "anti-japanese-war"
OUT = ATLAS / "territories" / "japanese-occupied.geojson"
PROVINCES = ATLAS / "territories" / "roc-provinces.geojson"
SCHEMATIC = "本项目示意边界（东北采用民国省界，其余按铁路公路与城镇据点手绘窄带示意，非精确占领线）"


def load_provinces(names: tuple[str, ...]) -> list:
    data = json.loads(PROVINCES.read_text(encoding="utf-8"))
    polygons = []
    for feature in data["features"]:
        props = feature["properties"]
        if props.get("startDate") != "1932-01-01":
            continue
        if not any(props["name"]["zh"].startswith(name) for name in names):
            continue
        geom = feature["geometry"]
        if geom["type"] == "Polygon":
            polygons.append(geom["coordinates"])
        else:
            polygons.extend(geom["coordinates"])
    if not polygons:
        raise SystemExit(f"未找到 1937 省界：{names}")
    return polygons


def close_ring(ring):
    out = [[round(float(x), 5), round(float(y), 5)] for x, y in ring]
    if out[0] != out[-1]:
        out.append(out[0])
    return out


def corridor(points, width=0.32) -> list:
    """沿折线生成窄带多边形（示意占领走廊）。"""
    left, right = [], []
    n = len(points)
    for i, (x, y) in enumerate(points):
        if i == 0:
            dx, dy = points[1][0] - x, points[1][1] - y
        elif i == n - 1:
            dx, dy = x - points[i - 1][0], y - points[i - 1][1]
        else:
            dx1, dy1 = x - points[i - 1][0], y - points[i - 1][1]
            dx2, dy2 = points[i + 1][0] - x, points[i + 1][1] - y
            dx, dy = dx1 + dx2, dy1 + dy2
        length = math.hypot(dx, dy) or 1.0
        nx, ny = -dy / length, dx / length
        left.append((x + nx * width, y + ny * width))
        right.append((x - nx * width, y - ny * width))
    return [[close_ring(left + list(reversed(right)))]]


def blob(lng, lat, rx=0.35, ry=0.3) -> list:
    pts = []
    for i in range(8):
        a = math.pi * 2 * i / 8
        pts.append((lng + math.cos(a) * rx, lat + math.sin(a) * ry))
    return [[close_ring(pts)]]


def poly(points) -> list:
    return [close_ring(points)]


NE_LN = load_provinces(("辽宁",))
NE_JL = load_provinces(("吉林",))
NE_HLJ = load_provinces(("黑龙江",))
NE_RH = load_provinces(("热河",))
NE_THREE = NE_LN + NE_JL + NE_HLJ
NE_FOUR = NE_THREE + NE_RH

# 1931.9—1932.2.4：辽宁、吉林主要城镇与齐齐哈尔—洮南方向（不含哈尔滨、通化、热河）
NE_EARLY = [poly([
    (121.0, 40.8), (122.4, 40.55), (124.5, 40.0), (125.0, 40.6), (124.8, 41.55),
    (124.25, 42.55), (125.6, 43.9), (126.6, 44.0), (126.3, 44.7), (125.0, 44.9),
    (123.6, 46.6), (124.3, 47.5), (123.2, 47.7), (122.5, 47.0), (122.3, 45.4),
    (121.8, 44.0), (121.2, 42.9), (120.85, 42.0),
])]

# ---------- 华北 ----------
NORTH_1937 = (
    corridor([(116.4, 39.9), (115.5, 38.85), (114.5, 38.05)], 0.32)       # 平汉北段：平—保—石
    + corridor([(117.2, 39.1), (116.86, 38.3), (116.3, 37.44), (117.0, 36.65)], 0.3)  # 津浦北段
    + corridor([(114.5, 38.05), (113.8, 37.97), (112.55, 37.87), (112.73, 38.42), (113.3, 40.1)], 0.28)  # 正太—同蒲北
    + corridor([(111.75, 40.84), (109.84, 40.66)], 0.28)                   # 归绥—包头
    + blob(116.4, 39.9, 0.42, 0.32) + blob(117.2, 39.1, 0.38, 0.3)
    + blob(114.5, 38.05, 0.34, 0.28) + blob(112.55, 37.87, 0.36, 0.28)
    + blob(113.3, 40.1, 0.34, 0.28) + blob(117.0, 36.65, 0.34, 0.28)
    + blob(111.75, 40.84, 0.32, 0.26)
)
NORTH_1938 = (
    NORTH_1937
    + corridor([(114.5, 38.05), (114.5, 37.05), (114.5, 36.6), (114.35, 36.1)], 0.28)  # 平汉南段
    + corridor([(117.0, 36.65), (118.05, 36.8), (119.1, 36.7), (120.4, 36.1)], 0.28)   # 胶济线
    + corridor([(117.0, 36.65), (117.1, 36.2), (116.8, 35.55), (117.18, 34.26)], 0.28)  # 津浦南段至徐州
    + corridor([(117.18, 34.26), (115.6, 34.45), (114.3, 34.8)], 0.26)                 # 陇海东段至开封
    + corridor([(120.4, 36.1), (121.4, 37.5)], 0.25)                                   # 青岛—烟台
    + blob(117.18, 34.26, 0.36, 0.3) + blob(114.3, 34.8, 0.34, 0.28)
    + blob(120.4, 36.1, 0.34, 0.28) + blob(121.4, 37.5, 0.32, 0.26)
)

# ---------- 华东 ----------
EAST_CORE = (
    corridor([(121.47, 31.23), (120.58, 31.3), (120.3, 31.57), (119.95, 31.78), (119.45, 32.2), (118.78, 32.06)], 0.28)
    + corridor([(121.47, 31.23), (120.75, 30.75), (120.15, 30.27)], 0.26)
    + corridor([(118.78, 32.06), (118.38, 31.33), (118.75, 30.95)], 0.23)
    + blob(121.47, 31.23, 0.4, 0.32) + blob(118.78, 32.06, 0.4, 0.32)
    + blob(120.15, 30.27, 0.36, 0.3) + blob(118.38, 31.33, 0.3, 0.25)
)
EAST_WAN = (
    corridor([(118.38, 31.33), (117.27, 31.86)], 0.23)
    + corridor([(118.38, 31.33), (117.05, 30.53)], 0.23)
    + corridor([(117.27, 31.86), (117.4, 32.7)], 0.22)
    + blob(117.27, 31.86, 0.32, 0.26) + blob(117.05, 30.53, 0.3, 0.25)
)
EAST_1938 = EAST_CORE + EAST_WAN
EAST_1939 = (
    EAST_1938
    + corridor([(116.0, 29.7), (115.89, 28.68)], 0.24)                 # 南浔线南昌
    + corridor([(120.15, 30.27), (121.55, 29.87)], 0.24)               # 杭甬线
    + blob(119.3, 26.08, 0.3, 0.25)                                    # 福州
)

# ---------- 华中 ----------
CENTRAL_1938 = (
    corridor([(114.07, 32.13), (114.3, 30.6), (113.13, 29.37)], 0.3)   # 平汉南端—武汉—岳阳
    + corridor([(114.3, 30.6), (115.0, 30.2), (116.0, 29.7)], 0.27)    # 武九线
    + blob(114.3, 30.6, 0.35, 0.3)
)
CENTRAL_1940 = (
    CENTRAL_1938
    + corridor([(114.3, 30.6), (112.9, 30.55), (112.24, 30.33), (111.3, 30.7)], 0.26)  # 汉宜线
)

# ---------- 华南 ----------
GUANGZHOU_1938 = (
    corridor([(113.26, 23.13), (113.12, 23.02), (112.9, 23.15)], 0.28)
    + corridor([(113.26, 23.13), (113.83, 23.29), (114.4, 23.1)], 0.27)
    + corridor([(113.26, 23.13), (113.68, 22.82)], 0.25)
    + corridor([(113.26, 23.13), (113.59, 23.55)], 0.23)
    + blob(113.26, 23.13, 0.32, 0.26)
)
SHANTOU = blob(116.68, 23.35, 0.38, 0.28) + corridor([(116.68, 23.35), (116.62, 23.66)], 0.22)
XIAMEN = blob(118.1, 24.48, 0.32, 0.25) + blob(118.32, 24.43, 0.18, 0.14)
HONGKONG = blob(114.17, 22.32, 0.32, 0.24)
GUINAN = (
    corridor([(108.62, 21.95), (108.35, 21.77)], 0.25)
    + corridor([(108.62, 21.95), (108.6, 22.45), (108.32, 22.82)], 0.27)
    + corridor([(108.32, 22.82), (108.4, 23.1)], 0.24)
    + corridor([(108.32, 22.82), (107.6, 22.55), (106.85, 22.34)], 0.26)
)
HAINAN_NORTH = [poly([
    (110.35, 20.1), (110.78, 19.65), (110.35, 19.35), (109.95, 19.2),
    (109.55, 19.5), (109.65, 19.95), (110.0, 20.0),
])]
HAINAN_SOUTH = [poly([
    (110.5, 19.25), (110.45, 18.75), (110.05, 18.45), (109.45, 18.2),
    (108.95, 18.85), (109.5, 19.15), (110.0, 19.25),
])]

# ---------- 1944 豫湘桂 ----------
HENAN_1944 = (
    corridor([(113.98, 34.72), (113.65, 34.76), (113.85, 34.03)], 0.28)
    + corridor([(113.65, 34.76), (114.3, 34.8)], 0.25)
    + corridor([(113.65, 34.76), (112.45, 34.62)], 0.27)
    + blob(113.65, 34.76, 0.3, 0.25)
)
HUNAN_1944 = (
    corridor([(112.94, 28.23), (113.13, 27.83), (112.57, 26.89), (112.86, 26.42)], 0.3)
    + blob(112.94, 28.23, 0.32, 0.26)
)
GUILIU_1944 = (
    corridor([(112.57, 26.89), (112.0, 26.4), (111.07, 25.93), (110.29, 25.27), (109.41, 24.33), (108.65, 24.5), (107.55, 24.98), (107.54, 25.83)], 0.3)
    + corridor([(109.41, 24.33), (108.8, 23.2), (108.32, 22.82), (107.6, 22.55), (106.85, 22.34)], 0.28)
    + corridor([(110.29, 25.27), (111.3, 23.48)], 0.24)
)

SHANGHAI_1937 = blob(121.47, 31.23, 0.5, 0.4)
NANCHANG_ZONE = corridor([(116.0, 29.7), (115.89, 28.68)], 0.24) + blob(115.89, 28.68, 0.32, 0.26)
NINGBO_ZONE = corridor([(120.15, 30.27), (121.55, 29.87)], 0.24) + blob(121.55, 29.87, 0.32, 0.26)
FUZHOU_ZONE = blob(119.3, 26.08, 0.34, 0.28)
YICHANG_ZONE = corridor([(114.3, 30.6), (112.9, 30.55), (112.24, 30.33), (111.3, 30.7)], 0.26)

# 每个分区分期独立成面：东北只在三个阶段出现一次，华北/华东/华中/华南各按实际沦陷时间显隐，
# 避免在后续每期重复拷贝东北省界几何导致文件膨胀，也让各城市沦陷日期更准确。
FEATURES = [
    ("oc-ne-early", "1931-09-18", "1932-02-04", NE_EARLY,
     "日军占领区（1931.9—1932.2.4，辽宁、吉林与齐克沿线）", "Japanese-occupied areas (Sep 1931–4 Feb 1932)", (124.0, 43.2), 0),
    ("oc-ne-three", "1932-02-05", "1933-03-03", NE_THREE,
     "日军占领区（1932.2.5—1933.3.3，辽宁、吉林、黑龙江）", "Japanese-occupied areas (5 Feb 1932–3 Mar 1933, Liaoning, Jilin, Heilongjiang)", (125.5, 46.2), 1),
    ("oc-ne-four", "1933-03-04", "1945-08-15", NE_FOUR,
     "日军占领区（1933.3.4—1945.8.15，东北四省）", "Japanese-occupied areas (4 Mar 1933–15 Aug 1945, Northeast four provinces)", (123.5, 46.0), 2),
    ("oc-north-1937", "1937-07-29", "1937-12-31", NORTH_1937,
     "日军占领区（1937.7.29—12，平津、华北铁路线与正太、同蒲北段）", "Japanese-occupied areas (29 Jul–Dec 1937, Beiping–Tianjin and North China railways)", (117.2, 38.8), 3),
    ("oc-shanghai", "1937-11-12", "1937-12-12", SHANGHAI_1937,
     "日军占领区（上海，1937.11.12—12.12）", "Japanese-occupied Shanghai (12 Nov–12 Dec 1937)", (121.47, 31.23), 4),
    ("oc-north-1938", "1938-01-01", "1945-08-15", NORTH_1938,
     "日军占领区（华北铁路线，1938—1945）", "Japanese-occupied North China railway corridors (1938–1945)", (117.2, 38.8), 5),
    ("oc-east-1937", "1937-12-13", "1945-08-15", EAST_CORE,
     "日军占领区（淞沪宁杭与皖南，1937.12.13 起）", "Japanese-occupied Shanghai–Nanjing–Hangzhou and southern Anhui (from 13 Dec 1937)", (120.2, 31.5), 6),
    ("oc-east-1938", "1938-06-12", "1945-08-15", EAST_WAN,
     "日军占领区（皖中合肥、安庆，1938.6 起）", "Japanese-occupied central Anhui: Hefei and Anqing (from Jun 1938)", (117.2, 31.4), 7),
    ("oc-xiamen", "1938-05-10", "1945-08-15", XIAMEN,
     "日军占领区（厦门、金门，1938.5.10 起）", "Japanese-occupied Xiamen and Kinmen (from 10 May 1938)", (118.1, 24.48), 8),
    ("oc-guangzhou", "1938-10-21", "1945-08-15", GUANGZHOU_1938,
     "日军占领区（广州及周边，1938.10.21 起）", "Japanese-occupied Guangzhou and surroundings (from 21 Oct 1938)", (113.4, 23.15), 9),
    ("oc-central-1938", "1938-10-25", "1945-08-15", CENTRAL_1938,
     "日军占领区（武汉及平汉南端、岳阳、武九线，1938.10.25 起）", "Japanese-occupied Wuhan and nearby rail corridors (from 25 Oct 1938)", (114.3, 30.6), 10),
    ("oc-hainan", "1939-02-10", "1945-08-15", HAINAN_NORTH + HAINAN_SOUTH,
     "日军占领区（海南沿海，1939.2.10 起）", "Japanese-occupied coastal Hainan (from 10 Feb 1939)", (110.0, 19.4), 11),
    ("oc-nanchang", "1939-03-27", "1945-08-15", NANCHANG_ZONE,
     "日军占领区（南昌与南浔线，1939.3.27 起）", "Japanese-occupied Nanchang and the Nanchang–Jiujiang line (from 27 Mar 1939)", (115.89, 28.68), 12),
    ("oc-shantou", "1939-06-21", "1945-08-15", SHANTOU,
     "日军占领区（汕头、潮州，1939.6.21 起）", "Japanese-occupied Shantou and Chaozhou (from 21 Jun 1939)", (116.68, 23.35), 13),
    ("oc-guannan", "1939-11-24", "1940-10-30", GUINAN,
     "日军占领区（桂南，1939.11.24—1940.10.30）", "Japanese-occupied southern Guangxi (24 Nov 1939–30 Oct 1940)", (108.3, 22.7), 14),
    ("oc-ningbo", "1940-04-19", "1945-08-15", NINGBO_ZONE,
     "日军占领区（宁波与杭甬线，1940.4.19 起）", "Japanese-occupied Ningbo and the Hangzhou–Ningbo line (from 19 Apr 1940)", (121.55, 29.87), 15),
    ("oc-yichang", "1940-06-12", "1945-08-15", YICHANG_ZONE,
     "日军占领区（宜昌—荆州汉宜线，1940.6.12 起）", "Japanese-occupied Yichang–Jingzhou corridor (from 12 Jun 1940)", (111.3, 30.7), 16),
    ("oc-fuzhou", "1941-04-21", "1945-08-15", FUZHOU_ZONE,
     "日军占领区（福州，1941.4.21 起）", "Japanese-occupied Fuzhou (from 21 Apr 1941)", (119.3, 26.08), 17),
    ("oc-hongkong", "1941-12-25", "1945-08-15", HONGKONG,
     "日军占领区（香港，1941.12.25 起）", "Japanese-occupied Hong Kong (from 25 Dec 1941)", (114.17, 22.32), 18),
    ("oc-henan", "1944-04-17", "1945-08-15", HENAN_1944,
     "日军占领区（豫中，1944.4.17 起）", "Japanese-occupied central Henan (from 17 Apr 1944)", (113.6, 34.6), 19),
    ("oc-hunan", "1944-08-08", "1945-08-15", HUNAN_1944,
     "日军占领区（湘南，1944.8.8 起）", "Japanese-occupied southern Hunan (from 8 Aug 1944)", (112.7, 27.3), 20),
    ("oc-guiliu", "1944-11-10", "1945-05-01", GUILIU_1944,
     "日军占领区（桂柳与黔南，1944.11.10—1945.5.1）", "Japanese-occupied Guangxi and southern Guizhou (10 Nov 1944–1 May 1945)", (109.5, 24.8), 21),
]


def make_geometry(parts: list) -> dict:
    if len(parts) == 1:
        return {"type": "Polygon", "coordinates": parts[0]}
    return {"type": "MultiPolygon", "coordinates": parts}


features = []
for fid, start, end, parts, name_zh, name_en, label_point, order in FEATURES:
    features.append({
        "type": "Feature",
        "geometry": make_geometry(parts),
        "properties": {
            "id": fid,
            "entityId": "japanese-occupied",
            "startDate": start,
            "endDate": end,
            "order": order,
            "name": {"zh": name_zh, "en": name_en},
            "label": {"zh": "日军占领区", "en": "Japanese-occupied area"},
            "labelPoint": list(label_point),
            "opacity": 0.13,
            "extensions": {
                "precision": "schematic",
                "source": SCHEMATIC,
                "kind": "occupied-area",
                "dashed": True,
                "minLabelZoom": 4.8,
            },
        },
    })

OUT.write_text(json.dumps({"type": "FeatureCollection", "features": features}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"✅ 生成 {OUT.relative_to(ROOT)}：{len(features)} 个时序示意面")
