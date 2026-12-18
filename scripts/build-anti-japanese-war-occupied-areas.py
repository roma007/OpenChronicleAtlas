#!/usr/bin/env python3
"""生成抗日战争专题的日军占领区（沦陷区）示意覆盖层。

背景
----
抗日战争专题已有民国省界与抗日根据地遮罩，但缺少日军占领区（沦陷区）遮罩。
本脚本按时间分期，把 1931—1945 年日军在东北、华北、华东、华中、华南、
海南及 1944 年豫湘桂战役新占领区画成示意面，供地图「时代疆域遮罩」随
讲解时间显隐。

数据性质
--------
没有可自由再分发的沦陷区精确边界矢量数据；全部多边形均为**按城市/交通线
坐标与史料所载大势手绘的示意面**（凸包），只表示占领区大致范围，
不代表实际控制线，也不表示抗日根据地与游击区。

用法
----
  python3 scripts/build-anti-japanese-war-occupied-areas.py
"""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "atlases" / "anti-japanese-war" / "territories" / "japanese-occupied.geojson"
SCHEMATIC = "本项目示意边界（按城市与交通线坐标及史料大势手绘，非精确占领线）"


def convex_hull(points):
    pts = sorted(set(points))
    if len(pts) <= 1:
        return pts

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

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
    hull = lower[:-1] + upper[:-1]
    hull.append(hull[0])
    return hull


def poly(*points):
    """由经纬度点集生成一个闭合示意多边形（凸包）。"""
    ring = convex_hull(points)
    return [[list(p) for p in ring]]


# 常用城市/据点坐标
P = {
    "shenyang": (123.43, 41.8), "yingkou": (122.23, 40.67), "jinzhou": (121.13, 41.1),
    "changchun": (125.32, 43.82), "jilin": (126.55, 43.84), "siping": (124.35, 43.17),
    "liaoyang": (123.17, 41.27), "anshan": (122.99, 41.1), "tieling": (123.84, 42.29),
    "qianqihar": (123.92, 47.35), "taonan": (122.78, 45.33), "tongliao": (122.26, 43.65),
    "harbin": (126.63, 45.75), "mudanjiang": (129.6, 44.58), "yilan": (129.85, 45.4),
    "jiamusi": (130.36, 46.8), "hailun": (126.97, 47.46), "mishan": (131.85, 45.55),
    "tonghua": (125.94, 41.73), "linjiang": (126.9, 41.8), "dandong": (124.38, 40.0),
    "chengde": (117.96, 40.99), "chifeng": (118.89, 42.26), "chaoyang": (120.45, 41.57),
    "lingyuan": (119.4, 41.25), "shanhaiguan": (119.75, 40.0),
    "beiping": (116.4, 39.9), "tianjin": (117.2, 39.1), "baoding": (115.5, 38.85),
    "shijiazhuang": (114.5, 38.05), "taiyuan": (112.55, 37.87), "datong": (113.3, 40.1),
    "zhangjiakou": (114.88, 40.82), "cangzhou": (116.86, 38.3), "dezhou": (116.3, 37.44),
    "jinan": (117.0, 36.65), "qingdao": (120.4, 36.1), "yantai": (121.4, 37.5),
    "xuzhou": (117.18, 34.26), "kaifeng": (114.3, 34.8), "guiSui": (111.75, 40.84),
    "shanghai": (121.47, 31.23), "suzhou": (120.58, 31.3), "wuxi": (120.3, 31.57),
    "changzhou": (119.95, 31.78), "zhenjiang": (119.45, 32.2), "nanjing": (118.78, 32.06),
    "jiaxing": (120.75, 30.75), "hangzhou": (120.15, 30.27), "wuhu": (118.38, 31.33),
    "xuancheng": (118.75, 30.95), "hefei": (117.27, 31.86), "anqing": (117.05, 30.53),
    "ningbo": (121.55, 29.87), "fuzhou": (119.3, 26.08), "nanchang": (115.89, 28.68),
    "jiujiang": (116.0, 29.7), "wuhan": (114.3, 30.6), "huangshi": (115.0, 30.2),
    "yueyang": (113.13, 29.37), "yichang": (111.3, 30.7), "jingzhou": (112.24, 30.33),
    "xinyang": (114.07, 32.13), "xianning": (114.3, 29.87),
    "guangzhou": (113.26, 23.13), "foshan": (113.12, 23.02), "humen": (113.68, 22.82),
    "huizhou": (114.4, 23.1), "zengcheng": (113.83, 23.29), "conghua": (113.59, 23.55),
    "shenzhen": (114.06, 22.54), "hongkong": (114.17, 22.32), "sanshui": (112.9, 23.15),
    "shantou": (116.68, 23.35), "chaozhou": (116.62, 23.66), "xiamen": (118.1, 24.48),
    "haikou": (110.35, 20.04), "wenchang": (110.75, 19.6), "chengmai": (110.0, 19.75),
    "lingao": (109.7, 19.9), "danzhou": (109.58, 19.52), "jiaji": (110.47, 19.26),
    "wanning": (110.39, 18.8), "lingshui": (110.04, 18.5), "sanya": (109.5, 18.25),
    "nanning": (108.32, 22.82), "kunlunguan": (108.4, 23.1), "qinzhou": (108.62, 21.95),
    "fangcheng": (108.35, 21.77), "longzhou": (106.85, 22.34),
    "zhengzhou": (113.65, 34.76), "xuchang": (113.85, 34.03), "luoyang": (112.45, 34.62),
    "changsha": (112.94, 28.23), "hengyang": (112.57, 26.89), "zhuzhou": (113.13, 27.83),
    "leiyang": (112.86, 26.42), "guilin": (110.29, 25.27), "liuzhou": (109.41, 24.33),
    "quanzhou": (111.07, 25.93), "yizhou": (108.65, 24.5), "nandan": (107.55, 24.98),
    "dushan": (107.54, 25.83), "wuzhou": (111.3, 23.48),
}

# 区域多边形组
ne_1932 = poly(P["shenyang"], P["yingkou"], P["jinzhou"], P["changchun"], P["jilin"],
               P["siping"], P["qianqihar"], P["taonan"], P["tongliao"])
ne_1932_1933 = poly(P["shenyang"], P["yingkou"], P["jinzhou"], P["changchun"], P["jilin"],
                    P["siping"], P["harbin"], P["mudanjiang"], P["yilan"], P["jiamusi"],
                    P["hailun"], P["mishan"], P["tonghua"], P["linjiang"], P["dandong"],
                    P["qianqihar"], P["taonan"])
ne_1933_1945 = poly(P["jinzhou"], P["yingkou"], P["shenyang"], P["dandong"], P["tonghua"],
                    P["linjiang"], P["mudanjiang"], P["yilan"], P["jiamusi"], P["hailun"],
                    P["qianqihar"], P["taonan"], P["chifeng"], P["chengde"], P["chaoyang"],
                    P["lingyuan"], P["shanhaiguan"])
north_1937 = poly(P["beiping"], P["tianjin"], P["baoding"], P["shijiazhuang"], P["taiyuan"],
                  P["datong"], P["zhangjiakou"], P["cangzhou"], P["dezhou"], P["jinan"])
north_1938 = poly(P["beiping"], P["tianjin"], P["baoding"], P["shijiazhuang"], P["taiyuan"],
                  P["datong"], P["zhangjiakou"], P["cangzhou"], P["dezhou"], P["jinan"],
                  P["qingdao"], P["yantai"], P["xuzhou"], P["kaifeng"], P["guiSui"])
east_1937 = poly(P["shanghai"], P["suzhou"], P["wuxi"], P["changzhou"], P["zhenjiang"],
                 P["nanjing"], P["jiaxing"], P["hangzhou"], P["wuhu"], P["xuancheng"])
east_1938 = poly(P["shanghai"], P["suzhou"], P["wuxi"], P["changzhou"], P["zhenjiang"],
                 P["nanjing"], P["jiaxing"], P["hangzhou"], P["wuhu"], P["xuancheng"],
                 P["hefei"], P["anqing"])
east_1939 = poly(P["shanghai"], P["suzhou"], P["wuxi"], P["changzhou"], P["zhenjiang"],
                 P["nanjing"], P["jiaxing"], P["hangzhou"], P["wuhu"], P["xuancheng"],
                 P["hefei"], P["anqing"], P["nanchang"], P["ningbo"], P["fuzhou"])
central_1938 = poly(P["wuhan"], P["huangshi"], P["yueyang"], P["xinyang"], P["xianning"])
central_1940 = poly(P["wuhan"], P["huangshi"], P["yueyang"], P["xinyang"], P["xianning"],
                    P["jiujiang"], P["yichang"], P["jingzhou"])
guangzhou_1938 = poly(P["guangzhou"], P["foshan"], P["humen"], P["huizhou"], P["zengcheng"],
                      P["conghua"], P["sanshui"])
guangzhou_1942 = poly(P["guangzhou"], P["foshan"], P["humen"], P["huizhou"], P["zengcheng"],
                      P["conghua"], P["sanshui"], P["shenzhen"], P["hongkong"])
shantou = poly(P["shantou"], P["chaozhou"], P["jieyang"] if "jieyang" in P else (116.37, 23.55))
xiamen_zone = poly(P["xiamen"], (118.35, 24.55), (117.9, 24.6), (117.95, 24.35))
hainan_north = poly(P["haikou"], P["wenchang"], P["chengmai"], P["lingao"], P["danzhou"],
                    (109.9, 19.25), (110.4, 19.2), (110.75, 19.35))
hainan_south = poly(P["jiaji"], P["wanning"], P["lingshui"], P["sanya"], (108.95, 18.9),
                    (109.55, 19.15), (110.05, 19.2))
guinan = poly(P["nanning"], P["kunlunguan"], P["qinzhou"], P["fangcheng"], P["longzhou"])

henan_1944 = poly(P["zhengzhou"], P["kaifeng"], P["xuchang"], P["luoyang"], (113.0, 34.3), (113.8, 34.95))
hunan_1944 = poly(P["changsha"], P["zhuzhou"], P["hengyang"], P["leiyang"], (112.7, 26.2),
                  (113.3, 26.9), (113.45, 27.9), (112.9, 28.45))
guiliu_1944 = poly(P["guilin"], P["quanzhou"], P["liuzhou"], P["yizhou"], P["nanning"],
                   P["longzhou"], P["wuzhou"], P["nandan"], P["dushan"], (108.0, 24.0))

# id, start, end, regions, label zh/en, labelPoint, order
AREAS = [
    ("oc-1931-1932", "1931-09-18", "1932-02-04", [ne_1932],
     "日军占领区（1931—1932.2，辽吉与齐克沿线）", "Japanese-occupied areas (Sep 1931–Feb 1932)", (124.0, 43.2), 0),
    ("oc-1932-1933", "1932-02-05", "1933-03-03", [ne_1932_1933],
     "日军占领区（1932.2—1933.3，东北大部）", "Japanese-occupied areas (Feb 1932–Mar 1933, most of Manchuria)", (125.5, 44.4), 1),
    ("oc-1933-1937", "1933-03-04", "1937-07-28", [ne_1933_1945],
     "日军占领区（1933.3—1937.7，东北四省）", "Japanese-occupied areas (Mar 1933–Jul 1937, Northeast four provinces)", (123.5, 44.0), 2),
    ("oc-1937-12", "1937-07-29", "1937-12-31", [ne_1933_1945, north_1937, east_1937],
     "日军占领区（1937.7—12，平津、华北北部与淞沪宁杭）", "Japanese-occupied areas (Jul–Dec 1937)", (116.8, 38.8), 3),
    ("oc-1938", "1938-01-01", "1938-12-31",
     [ne_1933_1945, north_1938, east_1938, central_1938, guangzhou_1938, xiamen_zone],
     "日军占领区（1938，华北、华东、武汉与广州）", "Japanese-occupied areas (1938)", (116.8, 38.8), 4),
    ("oc-1939-1941", "1939-01-01", "1941-12-07",
     [ne_1933_1945, north_1938, east_1939, central_1940, guangzhou_1938, shantou, xiamen_zone,
      hainan_north, hainan_south],
     "日军占领区（1939—1941.12，华北、华中、华南与海南）", "Japanese-occupied areas (1939–Dec 1941)", (116.8, 38.8), 5),
    ("oc-guannan-1939", "1939-11-24", "1940-10-30", [guinan],
     "日军占领区（桂南，1939.11—1940.10）", "Japanese-occupied areas in southern Guangxi (Nov 1939–Oct 1940)", (108.3, 22.7), 6),
    ("oc-1941-1944", "1941-12-08", "1944-04-16",
     [ne_1933_1945, north_1938, east_1939, central_1940, guangzhou_1942, shantou, xiamen_zone,
      hainan_north, hainan_south],
     "日军占领区（1941.12—1944.4，含香港）", "Japanese-occupied areas (Dec 1941–Apr 1944, including Hong Kong)", (116.8, 38.8), 7),
    ("oc-1944-henan", "1944-04-17", "1944-08-07",
     [ne_1933_1945, north_1938, east_1939, central_1940, guangzhou_1942, shantou, xiamen_zone,
      hainan_north, hainan_south, henan_1944],
     "日军占领区（1944.4—8，豫中沦陷）", "Japanese-occupied areas (Apr–Aug 1944, central Henan)", (116.8, 38.8), 8),
    ("oc-1944-hunan", "1944-08-08", "1944-11-09",
     [ne_1933_1945, north_1938, east_1939, central_1940, guangzhou_1942, shantou, xiamen_zone,
      hainan_north, hainan_south, henan_1944, hunan_1944],
     "日军占领区（1944.8—11，豫中与湘南）", "Japanese-occupied areas (Aug–Nov 1944, central Henan and southern Hunan)", (116.8, 38.8), 9),
    ("oc-1944-1945", "1944-11-10", "1945-05-01",
     [ne_1933_1945, north_1938, east_1939, central_1940, guangzhou_1942, shantou, xiamen_zone,
      hainan_north, hainan_south, henan_1944, hunan_1944, guiliu_1944],
     "日军占领区（1944.11—1945.5，豫中、湘南与桂柳）", "Japanese-occupied areas (Nov 1944–May 1945, Henan, Hunan and Guangxi)", (116.8, 38.8), 10),
    ("oc-1945", "1945-05-02", "1945-08-15",
     [ne_1933_1945, north_1938, east_1939, central_1940, guangzhou_1942, shantou, xiamen_zone,
      hainan_north, hainan_south, henan_1944, hunan_1944],
     "日军占领区（1945.5—8.15，东北、华北、华东、华中、华南与海南）", "Japanese-occupied areas (May–15 Aug 1945)", (116.8, 38.8), 11),
]

features = []
for fid, start, end, regions, name_zh, name_en, label_point, order in AREAS:
    if len(regions) == 1:
        geometry = {"type": "Polygon", "coordinates": regions[0]}
    else:
        geometry = {"type": "MultiPolygon", "coordinates": regions}
    features.append({
        "type": "Feature",
        "geometry": geometry,
        "properties": {
            "id": fid,
            "entityId": "japanese-occupied",
            "startDate": start,
            "endDate": end,
            "order": order,
            "name": {"zh": name_zh, "en": name_en},
            "label": {
                "zh": name_zh.split("（")[0] if "（" in name_zh else name_zh,
                "en": "Japanese-occupied area",
            },
            "labelPoint": list(label_point),
            "opacity": 0.14,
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
print(f"✅ 生成 {OUT.relative_to(ROOT)}：{len(features)} 个日军占领区示意面")
