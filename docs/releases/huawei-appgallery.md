# 华为 AppGallery 上架清单（史迹时空）

- **日期**：2026-12-04（2026-12-05 更新：已提交审核）
- **版本**：`1.0.316` / `versionCode 10316`
- **状态**：**已提交审核**（2026-12-05 07:35 CST，预计 1–3 个工作日）
- **关联**：
  - [商店元数据](store-metadata.md)
  - [多商店提交指南](../guides/store-submission.md)
  - [发布前检查清单](release-checklist.md)
  - [高德 Key 与签名指南](../guides/amap-setup.md)

> 本文只记录可执行步骤与审核口径，不包含 keystore、口令或短信验证码。

## 1. 关键信息

| 项 | 值 |
| --- | --- |
| 应用名称 | `史迹时空` |
| 华为 APP ID | `120126109`（项目：史迹时空） |
| 包名 | `com.openchronicle.atlas` |
| 版本 | `1.0.316` / `versionCode 10316` |
| 签名证书 MD5 | `1E:A9:4E:16:4A:7B:74:F9:D2:03:37:41:61:93:B2:02` |
| 签名证书 SHA1 | `C0:05:3B:EC:8B:14:B4:2A:74:54:E4:F8:16:DE:2D:85:6F:3E:6C:3E` |
| APP 备案号 | `粤ICP备2026058093号-3A` |
| 备案主体 | 蒙锋（个人） |
| 服务域名 | `atlas.openapp.asia` |
| 隐私政策 | <https://atlas.openapp.asia/privacy.html>（静态页，便于商店抓取） |
| 支持页 | <https://www.openapp.asia/products/openchronicle-atlas/> |
| 华为开发者账号 | 蒙锋（个人，已认证） |
| 软件包类型 | APK（不使用 AAB，不走华为代签名） |
| 发布地区 | 仅中国大陆 |
| 年龄分级 | 中国区 12+ / 巴西 A14 / 其他区域 12+ |
| 隐私标签 | 向第三方披露 11 项设备/应用信息（高德 SDK） |
| APK SHA-256 | `a06f532bbaffafbcfb37d08449b91d1636d05f7ec17c413debbb29dd8ffe43aa` |

### 1.1 签名沿革

- 旧签名：`~/.openchronicle/atlas-release.keystore`，SHA1 `EA:94:…`，用于 1.0.309 及更早的官网 APK。
- 新签名：`~/keystores/atlas-release.keystore`，SHA1 `C0:05:…`，与 APP 备案登记的 MD5 一致。
- 从 1.0.316 起，商店与官网统一使用新签名；旧官网 APK 不能覆盖升级，老用户需卸载重装。
- 旧 keystore 必须保留，用于核对历史版本；新 keystore 必须离线备份。

## 2. 前置条件

- [x] APP 备案通过（2026-11-24），备案主体与华为账号一致
- [x] 华为开发者账号实名认证
- [x] 高德 Android Key `atlas-store` 已绑定新签名 SHA1（`C0:05:…`）
- [x] 发布签名 Secrets 已更新到 GitHub Actions
- [x] 华为云测试 / 云调试入口可用（本次以本地 arm64 模拟器验收为主）
- [x] 无软著：按华为「非必选」口径提交；若被驳回，补「APP 电子版权认证」（约 10–15 个工作日）
- [x] 已提交审核（2026-12-05，APP ID `120126109`）

## 3. 构建 APK

### 3.1 本地构建（推荐，避免 CI 内存回收）

```bash
cd apps/mobile
set -a; source ./.env.local; set +a
pnpm prebuild:clean
node scripts/configure-android-release.mjs
cd android
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a --max-workers=2 --no-daemon
```

产物：

```text
apps/mobile/android/app/build/outputs/apk/release/app-release.apk
```

### 3.2 CI 构建

`.github/workflows/build-android.yml` 手动触发，下载 `atlas-android-release`。若再次倒在
`react-native-worklets` CMake，改为只编 `arm64-v8a` 并降低 `--max-workers`。

### 3.3 APK 校验

```bash
AS=~/android-sdk/build-tools/36.0.0
"$AS/aapt2" dump permissions <apk>
"$AS/apksigner" verify --print-certs <apk>
"$AS/aapt2" dump badging <apk> | head
```

必须满足：

- 签名 SHA1 = `C0:05:3B:EC:8B:14:B4:2A:74:54:E4:F8:16:DE:2D:85:6F:3E:6C:3E`
- `versionCode 10316`、`versionName 1.0.316`
- 含 `arm64-v8a`（华为只要求 64 位，首发可不含 32 位）
- 权限仅 `INTERNET`、`ACCESS_NETWORK_STATE`、`ACCESS_WIFI_STATE`
- 应用名 `史迹时空`、无 Dev Menu、`usesCleartextTraffic=false`

## 4. 商店素材

| 素材 | 规格 | 说明 |
| --- | --- | --- |
| 应用图标 | 216×216 PNG，≤2MB | 正方形、无透明、不要自己切圆角 |
| 应用截图 | 3–5 张，1080×1920 | 已用本机 arm64 模拟器生成 4 张：首页 / 长征地图 / 事件详情 / 检索 |
| 一句话简介 | ≤80 字 | 见 `store-metadata.md` |
| 应用介绍 | ≤8000 字 | 见 `store-metadata.md` |
| 新版本特性 | ≤500 字 | 首次上架可写「首个公开版本」 |
| 隐私政策 | URL | 必须公网可访问 |
| 版权信息 | 软著/电子版权（可选） | 无则先不传 |

截图建议顺序：首页 → 长征专题地图 + 时间轴 → 事件详情 → 搜索/筛选。

## 5. AGC 提交步骤

1. HarmonyOS 开发者中心 → 应用管理 → 创建应用：
   - 软件包类型：APK（Android 应用）
   - 应用名称：`史迹时空`
   - 包名：`com.openchronicle.atlas`
   - 默认语言：简体中文
   - 支持设备：手机（平板未验收前不勾选）
2. 填写应用信息：分类「教育 / 参考」、一句话简介、应用介绍、图标、截图。
3. 填写隐私信息：隐私政策 URL、权限说明、第三方 SDK 清单（高德）。
4. 填写核准（备案）信息：`粤ICP备2026058093号-3A`，主体证件号与华为账号一致。
5. 上传 APK，等待 AGC 校验（APK 无需重签名）。
6. 填写版权信息：暂无软著，按非必选提交。
7. 填写审核备注（见下）。
8. 提交审核；常规 1–3 个工作日。

### 5.1 本次提交记录

| 项 | 值 |
| --- | --- |
| 提交时间 | 2026-12-05 07:35 CST |
| APP ID | `120126109` |
| 版本 | `1.0.316`（10316） |
| 软件包 | `atlas-1.0.316.apk`，76.36 MB |
| 发布地区 | 中国大陆 |
| 年龄分级 | 中国区 12+ / 巴西 A14 |
| 隐私政策 | `https://atlas.openapp.asia/privacy.html` |
| 状态 | 审核中（1–3 个工作日） |

## 6. 审核备注模板

> 本应用为历史地理知识科普工具，无账号、无登录、无广告、无内购、无用户生成内容。
> 不申请定位、通讯录、相册、麦克风、摄像头权限；Android 仅使用网络权限。
> 地图服务由高德地图提供，版权与审图号 `GS(2025)5996号` 在应用内展示。
> 专题数据从已备案域名 `https://atlas.openapp.asia/data/atlases` 加载，首次启动需联网，不提供离线浏览。
> 应用内 14 张专题封面与 3 张事件插图为 AI 生成示意图像，已保留「豆包 AI 生成」显式标识与
> `TC260:AIGC` 隐式标识；本应用不提供生成式 AI 服务。
> APP 备案号：`粤ICP备2026058093号-3A`。

## 7. 常见驳回与处理

| 驳回原因 | 处理 |
| --- | --- |
| 备案校验不通过 | 核对主体证件号、应用名、包名、签名 MD5 与备案是否完全一致 |
| 隐私政策不完整 | 补第三方 SDK 清单、收集信息、权限用途、联系方式 |
| 权限与功能不符 | 确认 APK 实际权限只有三项网络权限；解释高德 SDK 的网络状态权限 |
| 功能异常 / 白屏 | 用华为云测试复现；检查首次启动网络与地图 Key |
| 图标/截图不合规 | 换真机截图、去通知栏、图标不要圆角/透明 |
| 名称与软著不一致 | 有软著时名称必须为「史迹时空」；无软著则说明非必选 |
| 要求版权证明 | 补「APP 电子版权认证」，名称登记为「史迹时空」 |

## 8. 上线后

- [ ] 审核通过后从华为应用市场安装，确认版本、图标、截图、备案号展示
- [ ] 首启隐私弹窗、地图、时间轴、搜索、详情、深链、断网提示正常
- [ ] 记录上架时间、版本号、审核备注到 `docs/changelog/CHANGELOG.md`
- [ ] 同步官网下载页到 1.0.316（新签名），注明旧版需卸载重装
- [ ] 旧 keystore 与新 keystore 均离线备份
