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

# ---------- 各分区：面状区域示意（非细条） ----------
def region(points):
    return [poly(points)]

# 华北 1937：平津、冀中北、山东北、晋北—太原、绥远
NORTH_PLAIN_1937 = region([
    (116.0, 40.2), (117.4, 40.25), (118.05, 39.5), (118.25, 38.8), (117.8, 38.25),
    (117.4, 37.75), (117.75, 37.1), (117.75, 36.5), (117.2, 36.25), (116.6, 36.45),
    (116.1, 36.8), (115.5, 37.0), (114.9, 37.4), (114.35, 37.8), (114.3, 38.4),
    (114.9, 38.85), (115.4, 39.25), (115.55, 39.8),
])
SHANXI_1937 = region([
    (111.85, 40.45), (113.55, 40.55), (114.0, 39.6), (113.7, 38.85), (113.15, 38.35),
    (112.85, 37.65), (112.25, 37.15), (111.6, 36.8), (111.2, 36.95), (111.35, 37.65),
    (111.85, 38.35), (111.95, 39.05), (111.7, 39.85),
])
SUIYUAN_1937 = region([
    (109.65, 40.15), (110.3, 40.85), (111.4, 41.1), (112.05, 40.75), (111.9, 40.05),
    (111.2, 39.65), (110.2, 39.65),
])

# 华北 1938：华北平原 + 山东（含青岛、烟台）+ 徐州、开封 + 山西 + 绥远
NORTH_PLAIN_1938 = region([
    (116.0, 40.2), (117.4, 40.25), (118.1, 39.5), (118.4, 38.8), (118.0, 38.2),
    (117.6, 37.8), (118.5, 37.7), (119.5, 37.85), (120.6, 37.85), (121.5, 37.65),
    (122.45, 37.4), (122.55, 36.75), (121.6, 36.15), (120.9, 35.55), (119.7, 34.85),
    (118.4, 34.4), (117.2, 34.1), (116.2, 34.2), (115.4, 34.55), (114.65, 34.45),
    (113.95, 34.55), (113.45, 34.95), (113.75, 35.7), (114.15, 36.2), (114.3, 36.75), (114.0, 37.15),
    (114.45, 37.8), (114.35, 38.4), (114.9, 38.85), (115.4, 39.25), (115.55, 39.8),
])

# 华东：淞沪宁杭与皖南（面状）
EAST_CORE = region([
    (121.9, 31.85), (121.65, 30.7), (120.95, 30.05), (120.3, 29.55), (119.5, 29.55),
    (118.9, 29.95), (118.3, 30.35), (117.75, 30.8), (117.7, 31.3), (118.05, 31.95),
    (118.75, 32.45), (119.55, 32.65), (120.4, 32.5), (121.2, 32.3),
])
EAST_WAN = region([
    (116.35, 32.3), (117.7, 32.75), (118.45, 32.15), (118.1, 31.25), (117.5, 30.35),
    (116.55, 30.05), (116.25, 30.8), (116.15, 31.6),
])
NANCHANG_ZONE = region([
    (114.85, 29.55), (116.5, 29.95), (116.85, 29.0), (116.2, 28.15), (115.15, 28.25),
    (114.75, 28.9),
])
NINGBO_ZONE = region([
    (120.45, 30.35), (121.85, 30.4), (122.2, 29.7), (121.5, 29.25), (120.55, 29.7),
])
FUZHOU_ZONE = region([
    (118.65, 26.45), (119.75, 26.45), (119.8, 25.75), (118.75, 25.75),
])

# 华中
CENTRAL_1938 = region([
    (113.2, 32.45), (114.65, 32.7), (115.65, 32.05), (116.0, 31.2), (116.55, 30.3),
    (116.3, 29.35), (115.4, 28.95), (114.45, 28.85), (113.45, 29.05), (112.75, 29.65),
    (112.85, 30.6), (112.95, 31.55),
])
YICHANG_ZONE = region([
    (110.75, 31.15), (111.75, 31.35), (112.75, 30.95), (112.85, 30.1), (111.9, 29.75),
    (110.85, 30.15),
])

# 华南
GUANGZHOU_1938 = region([
    (112.35, 23.75), (113.4, 24.05), (114.55, 23.8), (115.05, 23.15), (114.65, 22.55),
    (114.0, 22.4), (113.3, 22.45), (112.65, 22.65), (112.25, 23.1),
])
SHANTOU = region([
    (116.05, 23.85), (116.95, 23.95), (117.25, 23.5), (116.7, 22.95), (116.05, 23.15),
])
XIAMEN = region([
    (117.75, 24.75), (118.55, 24.75), (118.55, 24.15), (117.75, 24.15),
])
HONGKONG = region([
    (113.75, 22.65), (114.55, 22.65), (114.55, 22.05), (113.75, 22.05),
])
GUINAN = region([
    (107.35, 23.25), (108.85, 23.35), (109.25, 22.6), (108.95, 21.65), (108.0, 21.45),
    (107.0, 21.85), (106.75, 22.4),
])
HAINAN_NORTH = region([
    (110.35, 20.1), (110.78, 19.65), (110.35, 19.35), (109.95, 19.2),
    (109.55, 19.5), (109.65, 19.95), (110.0, 20.0),
])
HAINAN_SOUTH = region([
    (110.5, 19.25), (110.45, 18.75), (110.05, 18.45), (109.45, 18.2),
    (108.95, 18.85), (109.5, 19.15), (110.0, 19.25),
])

# 1944 豫湘桂
HENAN_1944 = region([
    (112.15, 35.1), (113.65, 35.25), (114.65, 34.95), (114.8, 34.2), (114.15, 33.75),
    (113.15, 33.65), (112.15, 34.25),
])
HUNAN_1944 = region([
    (112.35, 28.6), (113.45, 28.5), (113.65, 27.5), (113.05, 26.3), (112.35, 25.95),
    (111.95, 26.8), (111.95, 27.75),
])
GUILIU_1944 = region([
    (111.15, 25.95), (110.75, 25.35), (110.65, 24.6), (111.15, 23.85), (111.55, 23.45),
    (110.5, 23.1), (109.55, 22.6), (108.95, 21.65), (108.0, 21.45), (107.0, 21.85),
    (106.55, 22.4), (106.55, 22.95), (107.35, 23.3), (107.7, 23.75), (107.85, 24.35),
    (107.25, 24.75), (107.15, 25.35), (107.15, 26.0), (107.2, 26.5), (107.9, 26.5), (108.25, 26.1),
    (108.3, 25.6), (109.05, 25.65), (109.5, 25.9), (110.15, 25.95),
])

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
    ("oc-north-1937", "1937-07-29", "1937-12-31", NORTH_PLAIN_1937 + SHANXI_1937 + SUIYUAN_1937,
     "日军占领区（1937.7.29—12，平津、华北铁路线与正太、同蒲北段）", "Japanese-occupied areas (29 Jul–Dec 1937, Beiping–Tianjin and North China railways)", (117.2, 38.8), 3),
    ("oc-shanghai", "1937-11-12", "1937-12-12", SHANGHAI_1937,
     "日军占领区（上海，1937.11.12—12.12）", "Japanese-occupied Shanghai (12 Nov–12 Dec 1937)", (121.47, 31.23), 4),
    ("oc-north-1938", "1938-01-01", "1945-08-15", NORTH_PLAIN_1938 + SHANXI_1937 + SUIYUAN_1937,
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
