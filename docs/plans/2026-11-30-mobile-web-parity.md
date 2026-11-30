# 移动端同步 Web 地图能力（2026-11-30）

状态：已实施；`typecheck`、Web 构建、iOS Expo 导出通过，待真机验证。

## 目标

把本轮 Web 端地图的事件/线路视觉、底图与视角、分享视角、镜头能力同步到
`apps/mobile` 的 expo-gaode-map 地图。

## 同步清单

| Web 能力 | 移动端实现 |
| --- | --- |
| 事件标签按 `importance` / 缩放分级 | 同一套阈值：3→5 级，2→7 级，1→9 级；当前事件常驻 |
| 播放时只保留当前事件标签 | `!playing` 才显示非当前标签 |
| 聚合点数量徽标（≥3 件） | 21px 圆牌 + 数字；当前事件聚合点改实心圆 |
| 标签底色跟随主体、浅色自动深字 | `theme.labelPalette()`，与 Web 同一套 14% 浅染 + 亮度判断 |
| 事件标签跟随路线线头 | `routeForEvent` + `eventFollowPoint`，同时隐藏该线原有线头小点 |
| 当前线路抬高、非当前主体压暗 | 已有 active zIndex；播放时再乘 0.35 透明度 |
| 当前线路纸色描边 | 当前线路下面加一条 parchment Polyline |
| WebGL 流光 | `MapEffects.RouteFlow`：50ms 采样的金色 Polyline + 双圆光点 |
| 标准 / 影像底图 | `MapType.Standard` / `MapType.Satellite` |
| 俯仰 / 旋转 | `moveCamera({ tilt, bearing })`；预设 0/30/45/60、0/90/180/270、±5/±15、正北 |
| 分底图记忆角度 + 本地持久化 | `atlas-map-prefs`（AsyncStorage） |
| 分享链接携带角度 | 复用 `ShareView.pitch/rotation`，AtlasScreen 调 `requestView` |
| 跟随 / 巡游双开关 + 速度 | 同一套 store 状态；100ms 定时器调 `moveCamera` |
| 关键事件停顿 | 1.3 秒内跳过跟随/巡游移动 |
| 镜头退出恢复原视角 | `requestView(cinematicReturnView)` |
| 减少动态效果 | `useReducedMotion()`；禁用巡游，流光不播放 |

## 平台差异

- **没有 hover**：移动端标签只按缩放/重要性出现，点圆点查看详情；不做悬停展开。
- **没有 WebGL**：流光改为原生 `Polyline` + `Circle`，同一时刻只画一条当前线路。
- **角度没有滑杆**：React Native 核心没有 Slider，改用预设 + 步进按钮 + 原生倾斜/旋转手势。
- **镜头退出**：原生 MapView 没有 `dragstart`，无法可靠区分手势与程序化移动；
  提供浮动「退出镜头」按钮，点地图也会退出。
- **卫星底图不加 CSS 暗角**：RN 覆盖层会盖住事件标记，保留原生卫星亮度。

## 验收

- `pnpm -r typecheck`
- `npx expo export --platform ios` 能完成打包
- 移动端手动检查：
  - 全国视角只保留当前/关键事件标签，聚合数字正常
  - 播放时非当前线路变淡，当前线路有描边和金色流光
  - 当前事件标签沿路线线头移动
  - 标准/影像切换、俯仰/旋转预设、正北、复位、重启恢复
  - 分享深链恢复中心/缩放/角度
  - 跟随/巡游单独、同时开启；速度档；关键事件停顿；退出恢复
