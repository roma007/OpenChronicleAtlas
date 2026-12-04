# 2026-12-04 修复 Android 构建并发布 APK

## 背景

官网产品页的「Android 端」长期显示「待上架」，CI 里 Android 任务几乎每次都失败。
早期判断是「runner 被中断」，但日志只有一行

```
##[error]The runner has received a shutdown signal.
##[error]The operation was canceled.
```

没有任何编译错误，看不出真正原因，于是反复重跑仍失败。

## 排查

| 观察 | 结论 |
| --- | --- |
| 失败点固定在原生模块 CMake 编译阶段（`react-native-worklets` / `react-native-screens` 的 `buildCMakeDebug[x86*]`） | 与业务代码无关，是原生构建资源问题 |
| 时间固定在开始后 9–10 分钟 | 不是编译报错，是 runner 本身被回收 |
| 1.0.307 已把 Android 拆到独立工作流、`cancel-in-progress: false`，仍失败 | 排除了「被下一次 push 取消」 |
| 1.0.308 打印 `nproc` / `free -m` / `df -h` | runner 实为 4 核 / 16 GB / 145 GB 磁盘、41% 占用，**不是磁盘写满** |
| prebuild 生成的 `gradle.properties` 里 `reactNativeArchitectures` 含 x86 / x86_64 | 4 个 ABI 全编，其中两个只有模拟器用，Gradle 一次铺开十几路 clang，内存峰值打满后 runner 被回收 |

## 改动

`.github/workflows/build-android.yml`：

1. **拆流**（v1.0.307）：独立工作流，`concurrency.group = android-<ref>`、
   `cancel-in-progress: false`，连续提交只排队，不打断编译；`build-installers.yml`
   移除 Android job，`release` job 的 `needs` 不再引用已删的 android/ios。
2. **清磁盘**（v1.0.308）：删除预装 dotnet / ghc / boost / Android system-images /
   CodeQL 与悬空 docker 镜像，实测释放约 11 GB。
3. **收敛 ABI**（v1.0.308）：`reactNativeArchitectures=arm64-v8a,armeabi-v7a`，
   去掉模拟器用的 x86 / x86_64，并在命令行再传一次 `-PreactNativeArchitectures` 兜底。
4. **降并行**（v1.0.308）：`--max-workers=2`。
5. **删建 swap 步骤**（v1.0.309）：镜像自带 3 GB swap，`/swapfile` 已在使用，
   `fallocate` 报 `Text file busy` 导致工作流直接失败；改为只打印资源，不建 swap。

## 验证

| 项 | 结果 |
| --- | --- |
| run `47257011139`（commit `644dce35`） | `completed success`，25 分钟 |
| Gradle | `BUILD SUCCESSFUL` ×3（debug、release APK/AAB、收尾） |
| 产物 | `atlas-android-debug` 81 MB、`atlas-android-release` 139 MB（AAB + APK） |
| APK 签名 | `APK Signing Block` 存在；release 构建走 `signingConfigs.release`（无密钥时该任务必失败，故可确认用的发布密钥） |
| APK 内容 | `lib/` 仅 `arm64-v8a`、`armeabi-v7a`；`versionCode` 10309（= 1.0.309 的派生构建号） |

APK 122,801,796 字节，版本 1.0.309，
SHA-256 `26a92543c5be76c6809e6f2e53ad9c9c1d085c43aa2dfed042a9a36683f91c2c`。

## 官网同步（`../OpenApp`，非 git 仓库）

- 下载中心四个安装包统一为 1.0.309：macOS Apple Silicon / Intel、Windows x64、Android APK，
  各带 `.sha256`；1.0.306 旧包随 `rsync --delete` 下线（探测 404）。
- `openchronicle-atlas.json`：`downloads` 增加 Android 项，`platforms.android`
  改为 `available`（备注「官网下载 APK（应用商店待上架）」）；恢复 `showDownloadMeta`
  使页面显示版本、日期、大小、SHA-256 与安装提示；`statusLabel` 与 FAQ 同步。
- 顺手把官网隐私政策里的旧品牌「史迹 · 时空地图（OpenChronicleAtlas）」改为
  「史迹时空（OpenChronicle Atlas）」，与商店名一致。

## 遗留

- Android 仍未上架应用商店（Google Play / 国内商店需要开发者账号与审核），
  当前分发方式是官网直下 APK。
- `atlas-android-release` 里的 AAB 已可用，商店上架时直接上传即可。
