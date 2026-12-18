#!/usr/bin/env python3
"""生成抗日战争专题的抗日根据地示意覆盖层。

背景
----
抗日战争专题此前只有民国省界遮罩，没有「抗日根据地 / 游击区」覆盖层。
本脚本把陕甘宁、晋察冀、晋绥、晋冀鲁豫、山东、苏南、皖南、苏中、苏北、
淮南、鄂豫边、浙东、东江、琼崖、珠江、韩江，以及东北抗联南满、吉东、
北满游击区按时间切片画成示意面，供地图「时代疆域遮罩」随讲解时间显隐。

数据性质
--------
抗战根据地没有可再分发的精确边界矢量数据；本文件的多边形全部是
**按县治坐标与史料所载范围手绘的示意面**（凸包），只表示大势，
不代表实际控制线。每个面都标 `extensions.precision = "schematic"`。

用法
----
  python3 scripts/build-anti-japanese-war-base-areas.py
"""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "atlases" / "anti-japanese-war" / "territories" / "base-areas.geojson"
SCHEMATIC = "本项目示意边界（据史料所载县份与范围手绘，非精确控制线）"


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


def feature(entity_id, start, end, name_zh, name_en, label_zh, label_en, label_point, points, order):
    ring = convex_hull(points)
    return {
        "type": "Feature",
        "geometry": {"type": "Polygon", "coordinates": [[list(p) for p in ring]]},
        "properties": {
            "entityId": entity_id,
            "startDate": start,
            "endDate": end,
            "order": order,
            "name": {"zh": name_zh, "en": name_en},
            "label": {"zh": label_zh, "en": label_en},
            "labelPoint": list(label_point),
            "opacity": 0.14,
            "extensions": {
                "precision": "schematic",
                "source": SCHEMATIC,
                "kind": "base-area",
                "dashed": True,
                "minLabelZoom": 4.8,
            },
        },
    }


AREAS = [
    # id, start, end, zh, en, label zh, label en, labelPoint, points
    ("base-shaan-gan-ning", "1935-10-01", "1945-09-02",
     "陕甘宁边区（1935—1945 示意）", "Shaanxi–Gansu–Ningxia Border Region (schematic)",
     "陕甘宁边区", "Shaanxi–Gansu–Ningxia", (108.5, 36.7),
     [(107.6, 37.6), (108.8, 37.5), (110.3, 37.5), (110.7, 37.5), (110.0, 36.6),
      (110.2, 36.1), (109.4, 35.95), (107.65, 35.7), (107.3, 36.6), (108.0, 36.5), (108.2, 37.2)]),
    ("base-jin-cha-ji", "1937-11-07", "1945-09-02",
     "晋察冀抗日根据地（示意）", "Jin–Cha–Ji Base Area (schematic)",
     "晋察冀", "Jin–Cha–Ji", (114.6, 39.0),
     [(114.2, 38.85), (113.5, 38.7), (114.7, 39.35), (115.4, 39.35), (114.98, 38.75),
      (114.7, 38.6), (114.24, 39.44), (114.6, 39.84), (114.2, 38.25), (114.1, 38.0),
      (116.1, 38.44), (116.1, 38.7), (115.3, 38.4), (114.99, 38.5)]),
    ("base-jin-sui", "1937-11-08", "1945-09-02",
     "晋绥抗日根据地（示意）", "Jin–Sui Base Area (schematic)",
     "晋绥", "Jin–Sui", (111.6, 38.8),
     [(111.13, 38.46), (110.99, 37.95), (111.67, 38.28), (111.84, 38.91), (111.5, 39.44),
      (112.47, 40.18), (111.47, 41.1), (111.4, 40.9), (111.2, 40.55), (111.68, 39.9)]),
    ("base-jin-ji-yu", "1937-12-01", "1945-09-02",
     "晋冀鲁豫抗日根据地（示意）", "Jin–Ji–Lu–Yu Base Area (schematic)",
     "晋冀鲁豫", "Jin–Ji–Lu–Yu", (113.8, 36.9),
     [(113.38, 37.07), (112.86, 36.83), (112.34, 36.5), (113.39, 36.5), (113.67, 36.56),
      (114.5, 37.05), (114.49, 36.6), (115.38, 37.35), (115.44, 36.48), (115.03, 35.76),
      (115.15, 36.28), (114.37, 36.37)]),
    ("base-shan-dong", "1938-01-01", "1945-09-02",
     "山东抗日根据地（示意）", "Shandong Base Area (schematic)",
     "山东", "Shandong", (118.4, 36.1),
     [(118.63, 35.78), (117.95, 35.7), (119.0, 35.2), (118.35, 35.05), (117.97, 35.27),
      (117.09, 36.2), (117.68, 36.21), (117.86, 36.5), (118.54, 36.51), (119.4, 36.0),
      (119.5, 35.4), (120.4, 37.36), (121.4, 37.5), (122.1, 37.5), (122.4, 37.2), (121.6, 37.4)]),
    ("base-su-nan", "1938-06-01", "1945-09-02",
     "苏南抗日根据地（茅山，示意）", "Southern Jiangsu Base Area (schematic)",
     "苏南", "Southern Jiangsu", (119.35, 31.75),
     [(119.48, 31.43), (119.3, 31.8), (119.17, 31.95), (119.57, 32.0), (119.58, 31.75), (118.85, 31.95)]),
    ("base-wan-nan", "1938-01-01", "1941-01-14",
     "皖南抗日根据地（1938—1941，示意）", "Southern Anhui Base Area (schematic)",
     "皖南", "Southern Anhui", (118.1, 30.75),
     [(118.2, 30.5), (118.25, 30.55), (118.2, 31.1), (118.34, 30.92), (117.82, 30.95),
      (117.85, 30.64), (118.14, 30.3)]),
    ("base-su-zhong", "1940-10-01", "1945-09-02",
     "苏中抗日根据地（示意）", "Central Jiangsu Base Area (schematic)",
     "苏中", "Central Jiangsu", (120.55, 32.15),
     [(120.2, 32.2), (120.56, 32.38), (120.86, 32.0), (121.18, 31.9), (121.65, 31.8),
      (120.27, 32.02), (119.55, 32.43)]),
    ("base-su-bei", "1941-01-25", "1945-09-02",
     "苏北抗日根据地（盐阜，示意）", "Northern Jiangsu Base Area (schematic)",
     "苏北", "Northern Jiangsu", (119.8, 33.5),
     [(120.16, 33.35), (119.8, 33.78), (119.02, 33.6), (119.26, 33.78), (119.15, 33.5),
      (120.3, 33.78), (119.8, 34.0)]),
    ("base-huai-nan", "1939-05-01", "1945-09-02",
     "淮南抗日根据地（皖东，示意）", "Huainan Base Area (schematic)",
     "淮南", "Huainan", (118.3, 32.7),
     [(118.43, 32.45), (117.68, 32.53), (118.54, 33.0), (118.84, 32.34), (117.98, 32.78), (119.0, 32.68)]),
    ("base-e-yu-bian", "1939-06-01", "1945-09-02",
     "鄂豫边抗日根据地（示意）", "Hubei–Henan Border Base Area (schematic)",
     "鄂豫边", "Hubei–Henan", (113.9, 31.15),
     [(114.4, 31.5), (114.12, 31.56), (113.69, 31.26), (113.57, 30.93), (113.92, 30.92),
      (113.75, 31.02), (113.12, 31.02), (113.38, 31.69)]),
    ("base-zhe-dong", "1941-06-01", "1945-09-02",
     "浙东抗日根据地（示意）", "Eastern Zhejiang Base Area (schematic)",
     "浙东", "Eastern Zhejiang", (121.2, 29.9),
     [(121.15, 29.9), (121.1, 29.8), (121.27, 30.17), (121.7, 29.95), (121.55, 29.87),
      (121.4, 29.65), (120.87, 30.03)]),
    ("base-dong-jiang", "1940-09-01", "1945-09-02",
     "东江抗日根据地（示意）", "Dongjiang Base Area (schematic)",
     "东江", "Dongjiang", (114.3, 22.9),
     [(113.9, 22.55), (114.2, 22.7), (113.85, 22.9), (114.2, 23.2), (113.8, 23.3),
      (115.3, 22.98), (115.65, 22.95), (115.18, 23.63)]),
    ("base-qiong-ya", "1938-12-05", "1945-09-02",
     "琼崖抗日根据地（示意）", "Qiongya Base Area (schematic)",
     "琼崖", "Qiongya", (110.0, 19.4),
     [(110.35, 19.9), (110.4, 19.9), (110.75, 19.6), (110.35, 19.4), (110.0, 19.75),
      (109.7, 19.9), (109.6, 19.2), (109.5, 18.8), (109.05, 19.3)]),
    ("base-zhu-jiang", "1941-09-01", "1945-09-02",
     "珠江抗日根据地（五桂山，示意）", "Pearl River Base Area (schematic)",
     "珠江", "Pearl River", (113.4, 22.55),
     [(113.4, 22.4), (113.55, 22.27), (113.25, 22.8), (113.38, 22.94), (113.03, 22.52), (113.08, 22.58)]),
    ("base-han-jiang", "1945-01-01", "1945-09-02",
     "韩江抗日根据地（示意）", "Hanjiang Base Area (schematic)",
     "韩江", "Hanjiang", (116.55, 23.5),
     [(116.6, 23.6), (116.62, 23.66), (116.76, 23.47), (116.37, 23.55), (116.17, 23.3),
      (116.18, 23.74), (117.0, 23.67)]),
    ("base-antl-south", "1936-02-20", "1940-03-01",
     "东北抗联南满游击区（示意）", "United Army Southern Manchuria Guerrilla Area (schematic)",
     "抗联南满游击区", "Southern Manchuria", (126.5, 42.4),
     [(126.05, 42.95), (126.75, 42.97), (126.05, 42.55), (126.79, 42.36), (126.9, 41.8),
      (127.28, 42.34), (125.94, 41.73)]),
    ("base-antl-east", "1936-02-20", "1942-08-01",
     "东北抗联吉东游击区（示意）", "United Army Eastern Manchuria Guerrilla Area (schematic)",
     "抗联吉东游击区", "Eastern Manchuria", (131.0, 45.5),
     [(129.2, 44.3), (129.6, 44.58), (130.5, 44.9), (131.85, 45.55), (132.98, 45.77),
      (134.0, 46.8), (132.2, 46.33), (130.58, 45.75), (129.85, 45.4)]),
    ("base-antl-north", "1936-02-20", "1942-08-01",
     "东北抗联北满游击区（示意）", "United Army Northern Manchuria Guerrilla Area (schematic)",
     "抗联北满游击区", "Northern Manchuria", (129.0, 46.8),
     [(129.9, 46.73), (130.6, 47.5), (131.85, 47.3), (132.05, 47.25), (129.85, 45.4),
      (130.58, 45.75), (127.35, 47.95), (126.97, 47.46), (126.15, 48.5), (127.96, 45.21), (127.15, 44.9)]),
]

features = []
for index, (eid, start, end, nzh, nen, lzh, len_, lp, pts) in enumerate(AREAS):
    features.append(feature(eid, start, end, nzh, nen, lzh, len_, lp, pts, index))

OUT.write_text(json.dumps({"type": "FeatureCollection", "features": features}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"✅ 生成 {OUT.relative_to(ROOT)}：{len(features)} 个抗日根据地示意面")
