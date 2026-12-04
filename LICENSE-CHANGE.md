# 许可变更说明

本项目采用「代码」与「数据」分开许可的方式。

| 范围 | 许可 | 说明 |
| --- | --- | --- |
| 代码（`apps/`、`packages/`、`scripts/` 等） | MIT | 见根目录 `LICENSE` |
| 项目自有数据（事件、路线、专题文本、手绘示意面等） | All Rights Reserved（`LicenseRef-Atlas-Proprietary-1.0`） | 见 `data/atlases/LICENSE-DATA.md` |
| 第三方数据（Cliopatria、GeoNames、ENP-China、OSM、Natural Earth 等） | 各自许可 | 见 `data/atlases/ATTRIBUTION.md` |

## 时间线

- **2026-11-03 至 2026-12-04**：项目自有数据按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 提供。
- **2026-12-04 起**：项目自有数据按 `LicenseRef-Atlas-Proprietary-1.0`（All Rights Reserved）提供。

## 重要说明

1. CC BY 4.0 对**已分发副本**的授权不可撤回。上述日期之前获得副本的任何人，
   仍可依 CC BY 4.0 使用该副本；本变更只约束此后发布的版本。
2. 第三方数据不因本变更而改变许可。`data/atlases/anti-japanese-war/territories/roc-provinces.geojson`
   当前按 **CC0 1.0** 提供（ENP-China，2026-11-22 M257 起换源；更早版本曾用江山时序 GPL-3.0）；
   京杭大运河的 OSM 派生航道几何仍按 **ODbL 1.0** 提供。
3. 本变更不改变代码的 MIT 许可。若需将代码改为其它许可，另行决策并记录 ADR。
4. 商业授权请联系：<https://www.openapp.asia/>。
