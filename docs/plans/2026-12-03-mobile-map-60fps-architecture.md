# 移动端地图 60fps 架构调研（2026-12-03）

> 背景：iOS 先后试过 deck.gl WebView、MapLibre WebView（A/B/C + A-minimal），
> 仍未达到“各种场景稳定 60fps + 与 Web 观感一致”。最终回退到原生高德
> （`AtlasMap.tsx` + `expo-gaode-map`），与 Android/Web 同一底图。
> 本文总结本项目移动端特点，并给出可达到 60fps 的 GitHub 参考架构。

## 1. 本项目移动端的特点

### 1.1 平台与地图

- React Native / Expo SDK 58，iOS + Android；新架构（Fabric/TurboModules）。
- 底图：高德（中国境内数据最完整）；Web 用 AMap JS API，移动端用原生 AMap SDK。
- iOS 原生 `AMap3DMap 11.2.000` 是 **device-only** framework，
  模拟器不可用，必须在真机验证。
- 现有依赖：`expo-gaode-map@2.3.2`，原生覆盖物 `Marker / Polyline / Polygon / Circle`。

### 1.2 数据规模

- 专题路线：长征约 130 段，单段中位约 130km（不是城市级 short trip）。
- 事件：长征 200+，三国专题更多；事件有圆点、纸笺、标签、等级。
- 疆域/行政区：历史省界、疆域填充、省名/县市/地点标签。
- 标签层级：省名、县市、地点、路线番号牌（最多 12）、事件纸笺（最多 24）、
  区域标签（最多 80）。
- 数据来源为远端 `data/atlases/**`，移动端只读 + 缓存。

### 1.3 交互与动画

- 全国 zoom 3–5、跟随 zoom 8、城市 zoom 12–13；pitch 0–45°、bearing、巡游。
- 时间轴播放 0.5x–4x、拖动、事件跳转、主体筛选、区域筛选。
- 播放时需要：当前线路逐帧推进、金色线头/拖尾、事件纸笺跟随、标签避让。
- 底图标准/影像切换、跟随镜头、暂停/播放状态切换。

### 1.4 性能约束（实测踩过的坑）

- **不能每帧走 React 重渲染**：三国专题曾每秒 129–599 次缓存失效。
- **不能一条线一个 React 组件**：几百个 `Marker/Polyline` 会显著增加原生 View 数。
- **WebView + deck.gl/MapLibre GL JS 不适合全场景 60fps**：
  桥接、双 canvas、低 zoom 完整矢量样式都会掉帧（实测全国 zoom4 仅 7fps）。
- **矢量底图低 zoom 要极简**：完整样式在 zoom4 会排道路/双语标签/POI，直接 7fps；
  去掉 `landcover=wood` 后 zoom8 从 33fps 回到 55fps。
- **相机连续移动是额外成本**：MapLibre 跟随稳态约 37–39fps（25Hz 相机节流）。
- **CJK 标签**：SDF 对中文会空白，必须非 SDF + `characterSet: 'auto'`；
  大量标签的碰撞检测/纹理生成也会吃帧。
- **iOS 原生高德**：`AnimatedRoutePolyline` 用 `MAPolyline.setPolylineWithCoordinates`
  + CADisplayLink 逐帧更新，JS 只每 200ms 下发时间；这是目前最稳的 60fps 路径。

## 2. 已排除的方案

| 方案 | 结果 | 原因 |
| --- | --- | --- |
| deck.gl TripsLayer + 高德栅格（WebView） | 55–57fps，观感可 | WebView/桥接上限，跟随/复杂标签仍掉帧 |
| MapLibre GL JS + deck MapboxOverlay（WebView） | 全国 7fps / 极简 53–59fps | 低 zoom 矢量样式过重；跟随 37–39fps |
| 一条路线一个 React 原生覆盖物 | 卡顿 | 原生 View 数、桥接、逐帧更新成本 |
| 一个专题一个 `ShapeSource`（数百个） | 点击延迟 1–15s | rnmapbox/maps #3932 同类问题 |

## 3. GitHub 参考方案

### A. MapLibre Native + GPU 样式图层（推荐评估）

- 仓库：<https://github.com/maplibre/maplibre-react-native>
- 架构：MapLibre Native（Android GLSurfaceView / iOS Metal）渲染底图与矢量图层；
  `GeoJSONSource` + `Layer`（fill/line/circle/symbol）在 GPU 上画路线、疆域、标签。
- 适配点：一个 source 承载多条路线/多个多边形；`tolerance`/`maxzoom` 让引擎简化；
  `Camera` 原生动画；`ViewAnnotation` 只给少量事件纸笺。
- 60fps 证据：2026-11-30 DEV 实测（Android）2,000 个多边形 + 单 GeoJSONSource，
  MapLibre SurfaceView 平均 **56.7–58.6fps**，最长 UI 帧 29ms；
  对比 react-native-maps 的 133ms。
  <https://dev.to/bobosh/rendering-thousands-of-polygons-in-react-native-why-i-moved-from-react-native-maps-to-maplibre-1nle>
- 风险：需要矢量瓦片/样式源；Web 端是 AMap，迁移后底图观感会变；
  金色拖尾/粒子需要自定义图层或 Skia 叠加；v11 只支持新架构。
- 适用：如果愿意放弃高德底图、换取矢量样式/离线/大数据量，这是最完整的开源方案。

### B. Mapbox Native + GPU 样式图层

- 仓库：<https://github.com/rnmapbox/maps>
- 架构：Mapbox Maps SDK v11 原生渲染；`ShapeSource/LineLayer/FillLayer/SymbolLayer/
  FillExtrusionLayer/Camera`。
- 优点：原生 60fps、3D 建筑、矢量样式、离线；API 成熟。
- 风险：需要 Mapbox token/商业许可；中国境内底图数据不如高德；
  社区反馈“数百个 ShapeSource”仍会慢（#3932），必须合并 source/layer。
- 适用：海外/全球底图、需要 3D 建筑的场景；本项目以中国历史地图为主，优先级低于 A。

### C. 原生高德 + Skia 叠加层（最贴合当前项目）

- 仓库：
  - <https://github.com/TomWq/expo-gaode-map>（当前原生高德）
  - <https://github.com/Shopify/react-native-skia>
  - <https://github.com/software-mansion/react-native-reanimated>
- 架构：
  - 底层：原生高德 `MapView`（中国底图、疆域、道路、卫星）。
  - 静态层：原生 `Polygon/Marker/Polyline`，按缩放/时间裁剪，控制数量；
    或把静态疆域/标签交给一个原生覆盖层。
  - 动态层：**Skia Canvas 覆盖在地图上**，用 Reanimated shared value 在 UI 线程
    画金色拖尾、线头、粒子、涟漪；React 不参与逐帧重绘。
  - 相机同步：用高德 `lngLatToContainer` / 自定义原生投影把经纬度转屏幕坐标；
    相机移动时只更新 shared value，不 setState。
- 60fps 依据：Skia + Reanimated 动画在 UI 线程执行，官方文档明确 60–120fps；
  Reanimated 可直接驱动 Skia 属性，无需 `useAnimatedProps`。
  <https://shopify.github.io/react-native-skia/docs/animations/animations>
- 优点：保留 Web/Android 同一高德底图；金色拖尾/粒子可完全复刻 Web 的
  `RouteEffectLayer`；不引入 WebView；改造成本集中在 overlay。
- 风险：需要自己维护“经纬度 → 屏幕像素”的投影与相机同步；
  Skia 覆盖层要处理地图手势穿透；大量标签仍建议用原生 symbol 层而不是 Skia 文本。
- 适用：**最符合本项目当前数据、底图和观感**，建议作为首选 POC。

### D. 原生高德 + 原生覆盖物（当前基线）

- 仓库：<https://github.com/TomWq/expo-gaode-map>
- 优点：零新增依赖；`AnimatedRoutePolyline` 已用 CADisplayLink 60fps；
  `Marker` 批量更新在 2.2.42 做了优化。
- 缺点：Web 的金色拖尾/粒子没有直接对应物；几百个 `Marker`/`Polyline`
  仍是原生 View 成本；复杂标签/纸笺需要自己控制数量。
- 适用：作为“稳定基线”，先用它保证 60fps，再用 Skia 补动态层。

### E. react-native-maps（不推荐）

- 仓库：<https://github.com/react-native-maps/react-native-maps>
- 问题：大量 polyline/polygon 性能差（#988、#5351）；
  自定义 WebGL/粒子效果能力有限。
- 适用：少量 Marker/简单路线的场景，不适合本项目的历史疆域 + 多路线 + 拖尾。

### F. react-native-mapsforge-vtm（小众参考）

- 仓库：<https://github.com/jhotadhari/react-native-mapsforge-vtm>
- 亮点：`LayerPath` 共享 native layer（50–1000+ 路径 1 个 draw call）；
  `useMapPosition()` 用 Reanimated shared value，60fps overlay 跟踪。
- 适用：离线矢量地图/路径网络；底图数据和中文生态不如高德，作为架构参考。

## 4. 推荐架构

**首选：C（原生高德 + Skia 动态层）**，理由：

1. 底图与 Web/Android 一致，不需要换供应商；
2. 静态数据（疆域/路线/标签）继续走原生高德，数量可控；
3. 动态拖尾/粒子/线头交给 Skia + Reanimated，UI 线程 60fps，不碰 React；
4. 不改 WebView/JS 桥，不需要重新引入 deck.gl/MapLibre；
5. 后续如果底图要升级矢量，可把底层换成 A（MapLibre Native），
   Skia overlay 架构可以复用。

**备选：A（MapLibre Native）**，如果产品决定放弃高德底图、需要矢量样式/离线/
全球数据，A 是更完整的长期架构；但需要先解决瓦片源、样式、中文标签和
“金色拖尾”自定义图层。

## 5. 60fps 验收矩阵

| 场景 | 目标 | 观测点 |
| --- | --- | --- |
| 全国 zoom4 标准 | 60fps | 播放/暂停、标签、疆域 |
| 全国 zoom4 影像 | 60fps | 瓦片解码、叠加层 |
| 跟随 zoom8 pitch45 | 60fps | 相机移动 + 线路推进 + 纸笺 |
| 城市 zoom13 pitch45 | 60fps | 3D 建筑/道路/标签 |
| 拖动时间轴 | 60fps | 事件纸笺/涟漪/线路 |
| 主体/区域筛选 | 60fps | 覆盖物重建 |
| 后台/暂停 | 0 持续重绘 | 电量/发热 |

测量：iOS Instruments（Core Animation/Metal）、Android SurfaceFlinger/Perfetto；
以 UI 帧时间为准，不以 JS `requestAnimationFrame` 计数代替。

## 6. 下一步 POC

1. 真机确认原生高德恢复后的基线帧率（隐私同意后）。
2. 用 Skia 在一个独立页面画 1 条 130km 路线 + 金色拖尾 + 线头，
   用 Reanimated 驱动，测 60fps。
3. 接入高德 `lngLatToContainer` 做相机同步，验证 pan/zoom/pitch 下 overlay 对齐。
4. 把当前 Web 的 `RouteEffectLayer` 参数（光晕/拖尾/粒子/线头）一比一移植到 Skia。
5. 按验收矩阵逐项压测；若 Skia overlay 达标，再替换 iOS/Android 的动态线路层。

### 已开始的 POC（2026-12-03）

- `apps/mobile/src/components/map/skia-projection.ts`
  - 用高德 `getLatLng` 在 4 个屏幕采样点反推 **单应矩阵**，
    覆盖 pitch/bearing/zoom；路线点只在矩阵变化时重新投影，不逐帧走桥。
- `apps/mobile/src/components/map/RouteSkiaOverlay.tsx`
  - 叠在原生 `MapView` 上方；画已走路线的金色柔光、约 150px 拖尾、
    线头光晕/核心/高光。
  - 相机 `onCameraMove` / `onCameraIdle` 节流触发投影更新；
    `getLatLng` 调用合并，避免并发堆积。
- `AtlasMap.tsx` 已接入：`onCameraMove` + `cameraEventThrottleMs=80`，
  overlay 放在 `MapView` 之后、设置按钮之前，`pointerEvents="none"`。
- 当前 POC 的拖尾 Path 已改用 `usePathValue` 在 UI 线程重建，
  线头/粒子/拖尾都由 Reanimated 驱动；React 只负责相机投影和静态路径。
- 2026-12-03 真机验证：iOS Release 已能显示金色线头/拖尾/3 个漂移粒子；
  深链 `atlas:///atlas/long-march?t=1935-06-10&view=102.9,30.3,8&pitch=45`
  下，金色拖尾与原生红色路线在 zoom8 / pitch45 对齐
  （截图 `atlas-deck-demo/device-skia-zoom8.png`）。
- 2026-12-03 UI 线程实测（Release / iPhone XS Max）：
  | 场景 | FPS |
  | --- | --- |
  | 全国 zoom4 pitch0 播放 | 59 |
  | zoom8 pitch45 播放 | 55–60 |
  | 跟随 zoom8 pitch45 播放 | 57–60 |
  | 跟随高 zoom（修复前） | 26 |
  高 zoom 跟随时 AMap 瓦片/覆盖物成本过高；已把 `FOLLOW_ZOOM` 固定为 8，
  跟随时强制拉回，之后稳定在 57–60fps。调试 FPS 读数已在达标后移除。
- 新增深链参数 `play=1` / `follow=1`（调试/分享用），可自动播放和进入跟随。
- **金色拖尾选择：事件优先（2026-12-03）**：`glowRoutes` 先取
  `followedRoute`（当前事件匹配路线），只有固定事件/无事件路线时才回退
  主实体主线。真机验证：1934-11-20 红二十五军事件 → 金色拖尾在信阳—桐柏
  的红二十五军路线；1935-06-10 中央红军事件 → 金色拖尾在天全—宝兴。
  代价是主线会在多支部队/多段之间跳，这是明确接受的取舍。
- **所有进行中路线的线头小圆点（2026-12-03）**：由 Skia overlay 批量绘制，
  zoom≥5、非防御线、进度 0.01–0.999；按实体颜色合并 Path，不新增原生 View。
  当前事件路线仍用金色线头/拖尾，不重复画小点。真机 zoom6/8 已验证。
- 待补测：卫星底图、城市 zoom13、拖动时间轴、三国专题（事件密度更高）、
  长时间发热/电量。


### 构建注意（中文路径）

`pod install` 在本仓库路径（含“我的文档/源码”）下会因 Hermes podspec 的
Ruby 编码问题失败：

```text
incompatible character encodings: BINARY (ASCII-8BIT) and UTF-8
```

临时修复：在 pnpm store 的
`react-native/sdks/hermes-engine/hermes-engine.podspec` 中，把
`__dir__]).strip` 改为 `__dir__]).strip.force_encoding('UTF-8')`（第 15、72 行），
再执行 `pod install`。长期方案：仓库放到纯 ASCII 路径，或把该修改做成
`postinstall` 补丁。本次 `pod install` 已成功（Skia/Reanimated/Worklets 已集成）。


