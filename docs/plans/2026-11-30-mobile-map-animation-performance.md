# 移动端地图动画性能修复（2026-11-30）

## 诊断

在 Wi-Fi + Metro 运行的 iPhone 上用 React Native DevTools 实测：

| 状态 | React 提交 / 5 秒 |
| --- | ---: |
| 暂停，影像底图 | 69 |
| 暂停，标准底图 | 76 |
| 暂停，隐藏全部实体 | 1 |

Profiler 的 “What caused this update” 指向：

- `RouteHeadPings`
- `RouteFlow`
- `ActivePulse`

三者各自 50ms 定时器，暂停时仍持续更新原生 Circle/Polyline，导致地图每秒重绘约 14–15 次。
影像/3D 不是根因，但会放大每次重绘的 GPU 成本。

## 修复

1. **共享动画时钟** `mapClock.ts`：全局单个 100ms 定时器，所有覆盖物动画订阅同一个 tick；
   App 进入后台自动停表；没有订阅者时自动停表。
2. **暂停即停动画**：
   - `RouteFlow` 只在 `playing` 时启用；
   - `RouteHeadPings` 暂停时直接不渲染；
   - `ActivePulse` 暂停时改为静态淡环，不订阅时钟；
   - `ArrivalRipples` 改用共享时钟。
3. **播放推进 30fps → 10fps → 33ms**：先降到 100ms 降低发热，但真机发现路线「一节一节」
   前进。原因是每次 `currentTime` 变化都会重算整棵覆盖物树（路线、标签、据点上千个原生视图），
   30fps 下 JS→原生桥被压垮，实际提交变成不规则的跳步。最终改为 33ms 推进，
   但地图主体只在 500ms 的粗节拍上重算（见下节）。
4. **路线形状缓存**：`RouteShape` 按 `progress/active/muted/zoom/locale` 签名缓存，
   已完成路线不再每帧重算 `partialPathAt`、标签、齿线。
5. **事件 Marker**：`cacheKey` 去掉移动后的经纬度，只更新 `position`，避免播放时反复重建原生 Marker。
6. **镜头循环**：App 非 active 时不调用 `moveCamera`。

## 修复后实测

| 状态 | React 提交 / 5 秒 |
| --- | ---: |
| 暂停，Atlas 页面 | 0 |
| 播放，Atlas 页面 | 25 |

播放时 5 秒推进约 6.75×10⁹ 毫秒时间轴，10fps 推进正常。

## 巡游顺滑度调整（方案 A 失败后）

真机实测方案 A（40ms 一次 `moveCamera` + 50ms 补间）：

- 5 秒内只发出约 80 次相机命令（约 16fps），不是 25fps；
- `getCameraPosition` 采样显示相机角度约每 116ms 才变化一次；
- 结论：高频 JS→原生相机调用会被桥/原生侧合并，单纯加频率无效。

最终改为：

- 仅巡游：一次 `moveCamera` 转 90°，慢/中/快分别约 60/30/18 秒一段；
  段结束直接续下一段，不再每段前调用 `getCameraPosition`，避免段边界空档；
- 跟随+巡游：命令间隔从 40ms 改为 200ms，原生补间 260ms；
  每次同时更新中心与旋转，减少桥合并造成的规则跳步；
- 等待真机确认原生长动画的实际顺滑度、段边界与组合模式。

## 路线绘制重做（2026-12-01）

真机反馈：跟随与巡游本身不是问题，路线明显按节奏「一节一节」推进，而且移动端线路很难看。
根因不是时间轴推进，而是**渲染粒度**：

- `AtlasMap` 直接订阅 33ms 的 `currentTime`，每帧重算 `routeShapes` 并重建整棵覆盖物树；
- 原生 `Polyline` 的 `points` 变更会 `remove` 旧覆盖物再 `add` 新覆盖物（见
  `expo-gaode-map/ios/overlays/PolylineView.swift`），每帧几百个覆盖物重建，
  实际帧率被压到个位数，视觉上就是规则跳步；
- 线头、拖尾、整条已走路线都在同一帧重建，没有任何一层可以稳定缓存。

改法：**粗时间画主体，细时间只画线头**。

1. `AtlasMap` 订阅量化到 500ms 的粗时间；暂停/拖动时间轴时仍用真实时间，保证拖动跟手。
   路线主体、标签、据点、抵达涟漪都只在这个节拍上更新。
2. 新增 `RouteGlowLayer`：只订阅细时间，只画当前事件线路的线头附近：
   - 粗时间线尾到真实线头的「桥接段」，补满 0–500ms 的空白，消除跳段；
   - 金色拖尾分四层（外光晕 → 中层 → 亮线 → 白芯），由尾部到线头逐层变亮；
   - 线头光点 + 呼吸环，按帧更新。
   每帧只更新 1–2 条线路的 8 条短折线，不再触碰整棵覆盖物树。
3. 拖尾长度按速度与屏幕像素自适应（8–70px），快进时不会被甩开，近景也不会铺满屏幕。
4. 正在推进的主体压暗到 60%，已完成路线压到 32%，发光线头与「走过之后」形成明暗对比。
5. 未走之路（整条虚线）坐标按路线缓存，不再每个节拍重复转换。
6. 跟随镜头改用细时间单独采样路线线头，不再跟随粗时间目标点，避免镜头与主体一起跳。
7. `Timeline` / `RegionFilter` 的时间显示分别量化到 200ms / 1s，播放时不再整条刻度条
   跟着 30fps 重渲染。
8. 删除不再使用的 `RouteFlow`、`RouteHeadPings`（已被 `RouteGlowLayer` 取代）。

## iOS 改为 deck.gl TripsLayer 全屏 WebView（2026-12-01）

在真机上多次尝试原生 CADisplayLink / 单折线原地更新后，路线仍受 RN 线程与
原生覆盖物重建影响。最终按用户指定的参考实现
<https://deck.gl/examples/trips-layer/> 重做 iOS 地图：WebView 就是地图主视图，
线路完全在 WebGL 内逐帧推进。

1. `DeckMap.tsx`：deck.gl UMD + 高德卫星瓦片（GCJ-02）+ `TripsLayer`
   （亮头、长尾、`fadeTrail`）+ `PathLayer` 全量淡线 + `ScatterplotLayer` 事件点。
2. `AtlasMap.ios.tsx`：iOS 解析为 `DeckMap`；Android 继续用原生 `AtlasMap.tsx`。
3. RN 每 200ms 注入一次 `{time, playing}`；页面内用 `rate` + 缓动插值，避免时间台阶。
4. deck.gl UMD 打包进 App（`assets/vendor/deckgl.min.deckjs`），运行时写成
   `file://` 的 HTML + 独立 `.js`，不依赖外部 CDN；高德瓦片是唯一网络请求。

两个导致“所有方案都没变化”的根因：

- `ROUTE_HEAD_MIN_ZOOM` 原为 5，而默认全国视角约 zoom 4，所有线路层被禁用；
- RN 注入 `setTime({...})` 传的是对象，页面内却用 `JSON.parse(json)` 解析，
  异常被空 `catch` 吞掉，时间恒为 0，没有任何线路处于行进中。现改为同时接受
  对象与字符串。

模拟器验证（iPhone Duo / iOS 27.2）：

- WKWebView 内 deck.gl TripsLayer 稳定 **61fps**；
- 播放时金色线头沿路线推进，尾迹逐渐淡出；
- `pnpm typecheck`、`pnpm lint` 通过。

已补齐：事件纸笺标签、番号牌、跟随镜头、标准/影像底图切换。
性能：静态层按可见集合签名缓存、已走路段 2.5Hz、纸笺 10Hz；此前三国每秒重建 129–599 次。
deck.gl 版本：9.4.2 需显式 canvas，帧率 30–44fps；9.0.0-beta.10 为 55–57fps，版本不是瓶颈，已退回 beta。
TripsLayer：一条图层承载所有进行中路线（绝对时间戳、静态数据），只变 currentTime；
拖尾按约 140px 屏幕长度换算成 1–60 天时间窗；跟随时 zoom 8 / pitch 45。

疆域与标签：`GeoJsonLayer` 画疆域/历史省界，`TextLayer` 画疆域名、省名、
县市地名；**A-minimal 起坐标统一 WGS84，不再转 GCJ**，按时间/缩放/筛选缓存。
`TextLayer` 需 `characterSet: 'auto'` + `fontSettings.sdf: false`，否则中文只有底没有字。

## 2026-12-02 A/B/C 受控实验与 A-minimal

同一台模拟器、同一个 WKWebView、同一套 deck.gl 9.0.0-beta.10：

| # | 底图 | 数据 | 视点 | FPS |
| --- | --- | --- | --- | --- |
| A1 | MapLibre 完整 dark 矢量 | 996 条示例 trip | 纽约 zoom13 / pitch45 | 58 |
| A2 | Carto 栅格 | 996 条示例 trip | 纽约 zoom13 / pitch45 | 57 |
| A3 | MapLibre 完整 dark 矢量 | 长征 130 条 | 全国 zoom4 / pitch0 | **7** |
| A4 | 高德卫星栅格 | 长征 130 条 | 全国 zoom4 / pitch0 | 61 |
| A5 | MapLibre 完整 dark 矢量 | 长征 130 条 | 全国 zoom8 / pitch45 | 61 |

结论：WebView、数据、deck.gl 版本都不是瓶颈；**全国视角 + 完整矢量样式**
（低 zoom 仍排道路/双语标签/POI）才是 7fps 的根因。

### A-minimal（已落地 iOS）

- 新增 `assets/vendor/maplibre-gl.maplibre`（UMD 4.7.1）、`maplibre-gl.mcss`、
  `minimal-style.json`；运行时写入 `file://` 缓存目录，与 deck.gl 一样本地加载。
- `maplibregl.Map` + `deck.MapboxOverlay({ interleaved: false })`；底图 WGS84，
  路线/事件/疆域也改为 WGS84，删除 GCJ 转换。
- 极简深色样式：低 zoom 只留背景/水系/国界/省界/省名；`roads` 从 zoom10 起，
  `building` 从 zoom13 起；**删掉 `landcover=wood`**（见下）。
- 「影像」模式：Esri World Imagery 栅格（WGS84）+ 同一套矢量标签/边界。
- 底图地名优先 `name:zh`，避免国界附近出现藏文/蒙古文/拉丁文混排。
- 相机 `jumpTo` 限 25Hz；deck 彗星仍 60fps。
- iOS 不再提前 `require('expo-gaode-map')`，消除原生模块错误浮层。

实测（模拟器，稳定后）：

| 场景 | FPS |
| --- | --- |
| 全国 zoom4（标准） | 53–59 |
| zoom8 / pitch45 静态 | 55 |
| zoom8 / pitch45 跟随（相机 25Hz） | 37–39 |
| 全国 zoom4（影像） | 53 |

第一次 A-minimal 在 zoom8 山区只有 33fps；逐层排查发现是
`landcover=wood` 大面积填充，删除后同位置 55fps。跟随仍低于静态，
根因是相机连续移动时 MapLibre 重排矢量瓦片；25Hz 节流把最低帧从 15–27
拉到 26–39，属于可接受范围（官方示例本身不跟随）。

### 最终决定：回退

MapLibre A-minimal 仍未达到“各种场景 60fps + 与 Web 一致”的目标，
已回退：

- 删除 `AtlasMap.ios.tsx` 的 DeckMap 覆盖，iOS 重新走 `AtlasMap.tsx` 原生高德；
- `ios/Podfile.lock` 已包含 `ExpoGaodeMap 2.3.2 + AMap3DMap 11.2.000`，
  与 Android/Web 同一底图；
- DeckMap/MapLibre 代码与资源移到临时备份，不随应用发布；
- 注意 AMap iOS framework 是 device-only，模拟器不能验证原生地图，必须真机。


> 旧的 `expo-gaode-map` PolylineView 补丁（`patches/`）已不再被 iOS 使用，
> 保留仅为避免本次改动再触发一次完整 `pnpm install` + `pod install`；后续清理。

## 验收

- `pnpm typecheck` / `pnpm lint`
- iOS 模拟器：deck.gl TripsLayer 61fps，线路随播放推进并淡出
- 真机：确认 WebView 60fps 与发热（本轮按要求只在模拟器验证）
