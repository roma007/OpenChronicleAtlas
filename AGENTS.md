# Agent 铁律

本文件是自动化开发与发布流程的最高约束。任何提交都必须遵守。

> **本文件由 AI 代理自动加载；`docs/` 下的文件不会。**
> 因此规则、红线、可执行命令写在本文件；推导过程与历史记录放 `docs/`，需要时按下表主动读取：
>
> | 场景 | 必读 |
> | --- | --- |
> | 发布 / 回滚 / 线上更新 | 本文件第 7 节（可执行流程） |
> | 线上环境、临时访问、已知坑 | 本文件第 6 节 |
> | **跨项目协作 / 动共享资源** | **本文件第 8 节** + `ssh quizgo 'cat /srv/ops/CONTRACT.md'` |
> | 设计方案 / 实施计划 | `docs/plans/`、`docs/decisions/` |
> | 变更记录 | `docs/changelog/CHANGELOG.md` |
>
> **跨仓库操作**（涉及服务器上的 OpenQuizGo 服务、nginx、备份）时，
> OpenCode 只会加载当前目录的 AGENTS.md。协作不靠人传话，走服务器上的 `/srv/ops/`（见第 8 节）；
> 需要读对方规约时再主动读 `../OpenQuizGo/AGENTS.md`。

## 1. 版本与数据版本铁律（由 Git 钩子自动执行）

> 这一节不依赖人记：`.githooks/pre-commit` 在每次提交时判断是否需要升代码版本，并执行校验。

`1.0.X` 是**安装包/客户端代码版本**，不是数据版本。数据内容由 `dataVersion` 单独标识；
纯数据、Web、文档、脚本提交**不升 `1.0.X`**，避免用户被无谓的 APP 更新提示打扰。

1. 只有会影响安装包的提交才升 `1.0.X`，格式固定 `1.0.X`，每次 `X + 1`：
   - `apps/mobile/**`
   - `apps/desktop/**`
   - `packages/shared/**`
   - 根 `package.json`、`pnpm-lock.yaml`、`pnpm-workspace.yaml`、`tsconfig.base.json`
   - `patches/**`
2. 以下改动**不升代码版本**，只更新数据版本或文档：
   - `data/atlases/**`（新增专题、主体、事件、路线、索引）
   - `apps/web/**`（Web 直接部署，不需要用户安装新包）
   - `docs/**`、`README.md`、`AGENTS.md`
   - `scripts/**`、`.githooks/**`、`.github/**`
   - 其他不进入安装包的文件
   钩子检测到此类提交时跳过升版；若手动升了版本会拒绝提交（例外用 `ALLOW_VERSION_BUMP=1`）。
3. **不要手动改版本**。影响安装包的提交，钩子会自动执行 `pnpm version:bump`，更新下列位置并暂存：
   - 根 `package.json`
   - `apps/web/package.json`
   - `apps/mobile/package.json`
   - `packages/shared/package.json`
   - `apps/desktop/package.json`
   - `apps/desktop/src-tauri/Cargo.toml`
   - `apps/desktop/src-tauri/Cargo.lock`
   - `apps/desktop/src-tauri/tauri.conf.json`（`version` 与 `bundle.macOS.bundleVersion`）
   - `apps/mobile/app.json`
   - `apps/mobile/app.config.ts`（`version`、`buildNumber`、`versionCode`）
   - 生成的 `apps/mobile/android/app/build.gradle`
   - 生成的 `apps/mobile/ios/app/Info.plist`
4. **数据版本 `dataVersion` 不手改**。数据变更后执行 `pnpm build:search-index`，
   由脚本按「最近 `manifest.updatedAt` + 全量数据 SHA256」生成，并写回
   `data/atlases/search-index.json` 与 `data/atlases/index.json`；两者必须一并提交。
5. 构建号由版本推导，且被 `check:versions` 强校验：`major * 10000 + minor * 100 + patch`。
   - `1.0.0` → `10000`，`1.0.5` → `10005`
   - 构建号领先或落后于版本都会被拒绝提交（防止「构建号 10005、版本 1.0.3」这类漂移）
6. 每次提交都会执行 `pnpm check:versions`，必须输出 `✅ 版本一致`。
7. 首次启用（每个新克隆一次）：`pnpm install` 的 `prepare` 会自动设置
   `core.hooksPath`；没生效时手动 `git config core.hooksPath .githooks` 并确认
   `git config --get core.hooksPath` 输出 `.githooks`。
8. 需要指定版本（例如构建号已领先、要一次补齐）：`pnpm version:bump 1.0.5`。
   钩子检测到已升版就不再自增；版本禁止倒退。
9. 合并 / 变基 / cherry-pick / revert 时钩子自动跳过，不会重复自增。
   `git commit --amend` 补提交时加 `SKIP_VERSION_BUMP=1`，否则会再升一版。
10. 每个提交必须同时暂存 `docs/changelog/CHANGELOG.md`，否则钩子拒绝提交。
    确属例外用 `ALLOW_NO_CHANGELOG=1 git commit ...`。
11. 禁止 `git commit --no-verify`。唯一正当场景是钩子本身故障，且必须在同一次提交里修好。
12. 提交后推送两端，并按类型打 tag：
    - **影响安装包的提交**：打 `v1.0.X`，例如 `v1.0.5`、`v1.0.6`
    - **纯数据 / Web / 文档提交**：**不要**打 `v1.0.X`；需要追溯时打
      `data-YYYY-MM-DD-HHMM`（或不打），避免复用已存在的版本 tag

    ```bash
    V=$(node -p "require('./package.json').version")
    git tag -a "v$V" -m "v$V"   # 仅安装包代码提交
    ```

## 1.1 向后兼容铁律（ASC 已发布后）

> 自 2026-12-10 起，APP 已提交/发布到 App Store Connect（ASC）。
> **旧版本不会消失**：已经安装的 1.0.X 客户端会继续读取线上数据、API 与 Web 资源。
> 代码更新只影响新安装包；**数据、接口、共享 schema 的改动会立刻影响所有旧客户端**。
> 因此：**修改任何东西，都必须先考虑旧版本还能不能用。**

1. **数据只做加法，不做破坏性修改**（`data/atlases/**`）：
   - 禁止重命名、删除既有 `id`、`entityId`、`eventId`、路线 `order`、文件路径或字段；
   - 禁止改变既有字段的类型与语义（如 `date`、`startDate`/`endDate`、`segmentType`、`dataVersion`）；
   - 新增字段必须可选，旧客户端解析时必须能忽略；不得新增旧客户端必填的字段；
   - 不得删除 `manifest` 仍引用的文件，不得让旧事件/路线从数据中消失；
   - 需要替换内容时，新增 ID/字段并保留旧项至少一个发布周期；删除前必须确认没有旧客户端依赖。
2. **API 只做加法**：新增端点、可选字段、可选参数可以；不得改变既有响应的字段名、类型与含义。
   必须破坏时，新增 `/v2` 并保留旧端点，不能直接改旧接口。
3. **Web 资源与链接保持稳定**：`/atlas/:id`、`/search`、`/about`、`/data/atlases/**`、
   `/sw.js` 等旧路径不得随意改名；分享链接、深链、数据文件名必须继续可访问。
4. **移动端/桌面端新功能必须可降级**：新数据不能让旧客户端崩溃或白屏；
   新 UI 只能读取旧数据中已有的字段，读取不到时走默认值。
5. **schema 大版本不轻动**：`schemaVersion` 保持当前 major 兼容；确需 breaking change 时，
   升 major、同时提供旧版兼容数据或双写，并取得用户明确同意，禁止静默破坏。
6. **提交前兼容性检查**：
   - 数据改动执行 `git diff <上一个发布 tag> -- data/atlases`，确认没有删除/重命名既有 ID、字段、文件；
   - 跑 `pnpm validate:data`、`pnpm check:routes`、`pnpm check:heads`、`pnpm check:route-time`；
   - 涉及 API/共享类型时，至少保留旧字段一个版本，并在 changelog 标注「兼容性」。
7. **破坏性变更的例外流程**：只有用户明确同意才能做；必须同时给出旧版本兜底方案
   （旧数据副本、旧接口、双写或强制升级提示），并在 `docs/decisions/` 记录原因与影响范围。
   ASC 无法强制旧客户端升级，所以「让用户重装」不是兼容方案。

> 简言之：**能加字段就不改字段，能加 ID 就不删 ID，能留旧路径就不改路径。**
> 旧客户端还在用户手机里，线上数据不是只服务最新版本。

## 1.2 多端一致铁律（APP / 桌面 / 网页）

> 史迹时空有**三个端**，同一份代码仓库：
>
> | 端 | 目录 | 形态 |
> | --- | --- | --- |
> | APP | `apps/mobile` | iOS / Android 原生（Expo） |
> | 桌面 | `apps/desktop` | Tauri 2，**打包的就是 `@atlas/web` 的构建产物** |
> | 网页 | `apps/web` | 静态站，`https://atlas.openapp.asia` |
>
> 桌面端与网页端**同源**：`apps/desktop` 的 `web:build` 跑 `@atlas/web build:desktop`，
> 所以改 `apps/web` 就等于同时改桌面端；改 `apps/mobile` 则与另外两端无关。
> 用户的需求永远是「这个产品要怎样」，不是「这个端要怎样」。

1. **需求默认三端生效**。接到任何功能、文案、交互、付费、数据展示的需求，
   先回答三件事再动手：
   - APP 端怎么改（`apps/mobile`）
   - 网页端怎么改（`apps/web`，并确认桌面端同样生效）
   - 两端做不到的，差在哪（平台限制 / 商店政策 / 尚未实现的 SDK），写清楚
2. **只改一端必须有理由**，并在提交说明与 `CHANGELOG.md` 写明。允许的典型理由：
   - 支付通道：iOS 用 App Store 内购、Android 用华为 IAP、网页与桌面**不能收款**（只能看状态、用绑定码登录）
   - 移动端专有能力：地图 SDK、语音播放的锁屏/后台播放、推送
   - 桌面专有：Tauri 窗口、文件系统、系统菜单
   除上述之外，「只改一端」一律视为**未完成**。
3. **文案与业务常量只放共享层**：`packages/shared/src/i18n/messages.ts`（中英各一份）、
   `packages/shared/src/membership.ts` 等。禁止在某一端硬编码中文/英文句子或价格，
   否则另一端必然漏改。
4. **能力差异用文案说明，不要让入口消失**。例如网页不能买会员：
   网页要有会员页、要说明「购买在手机 App 内完成」，而不是把按钮删掉；
   APP 要有绑定码入口，网页也要有「用绑定码登录」。
5. **桌面端要按窗口验收**：Tauri 窗口可缩放，最小宽度比浏览器窄、高度更矮。
   改 `apps/web` 的弹窗、抽屉、时间轴、故事面板后，必须在**窄窗口（≤400px 宽）**
   与**矮窗口（≤700px 高）**各看一次，确认不裁切、可滚动。
6. **外链与路由在桌面端会掉链子**：`target="_blank"` 在 Tauri 里可能不打开，
   需要 `opener` 插件或改成同窗口跳转；新增路由要确认 `build:desktop` 的
   base 路径（`file://` 或 `tauri://localhost`）下仍可访问。
7. **提交前检查**（缺一不可）：

   ```bash
   pnpm typecheck && pnpm lint
   pnpm --filter @atlas/web build          # 网页
   pnpm --filter @atlas/desktop web:build  # 桌面（与网页同源，验证桌面构建路径）
   ```

   涉及 `packages/shared/**` 的改动，必须同时确认三端都编译通过。
8. **回归清单写进对话记录**：这一轮改了哪三端、哪端没改及原因，
   写到 `docs/conversations/`，别只写在脑子里。

> 简言之：**改一处想三处；共享文案进 shared；做不到的端要解释，不要消失。**

## 2. 提交铁律

- 提交信息使用 Conventional Commits：`feat:`、`fix:`、`docs:`、`chore:`、`ci:`。
- 影响安装包的提交必须同时包含版本升级与变更内容；数据 / Web / 文档提交不升代码版本，但必须包含 `dataVersion` 或对应文档变更。
- **提交必须同时更新服务器**：每次 commit 后必须执行 `pnpm release`，完成构建、备份、同步、自检与 `/srv/ops` 登记；只 commit / push 不算完成。发布被跨项目请求或漂移检查硬拦时，先处理或显式 `--ack-open`，不得跳过。
- 禁止提交任何密钥、证书、`.env.local`、keystore、provisioning profile。
- 推送同时覆盖 GitHub 与 Gitee；推送后校验两端 `main` 指向同一 commit。

## 3. 发布铁律

- 安装包代码发布版本必须是 `1.0.X`；纯数据发布以 `dataVersion` 标识，**不升代码版本**。
- 移动端 `versionCode` / `buildNumber` 在代码版本升级时递增；纯数据提交保持不变。
- 上架前必须通过：`pnpm typecheck`、`pnpm lint`、`pnpm check:versions`、`pnpm validate:data`。
- GitHub Actions 只为影响安装包的提交构建安装包；安装包代码 tag 推送必须生成 GitHub Release。
- 不跳过任何平台的构建；无法签名的平台必须在发布说明中标注原因。

### 3.1 APP 安装包：原生依赖自检（造包前必须跑）

> 给接手的 AI：这一节是**硬门槛**，不是提醒。`apps/mobile/ios` 与 `android` 是 gitignore 的生成目录，
> 新增原生模块（如 `expo-store-review`）后，旧机器上的 Pods 里没有它，**包能打出来、装到手机上却在启动时崩**
> （`Cannot find native module 'ExpoXxx'`），往往到用户手里才发现。

1. 造 iOS 包前先跑：

   ```bash
   pnpm --filter @atlas/mobile native:doctor
   ```

   它比对「当前应该 autolink 的 pod」与 `ios/Podfile.lock` 实际锁定的 pod；
   不一致时退出码 1 并打印修复命令。**不要跳过这一步。**

2. 用 `pnpm --filter @atlas/mobile ios:release` 造包 —— 该脚本已内置 `native:doctor`，
   直接裸跑 `expo run:ios` 或 Xcode Archive 会绕过检查。EAS 构建会自己重装 Pods，不受影响。

3. 检查不通过时（二选一）：

   ```bash
   pnpm --filter @atlas/mobile prebuild          # 重新生成原生工程并装 Pods
   cd apps/mobile/ios && pod install             # 只补装 Pods
   ```

4. **JS 变了不等于包变了**：评分引导这类新增原生能力只在新安装包里生效，
   必须重新构建、上传、提审；旧安装包不会被自动更新，发旧包等于功能没上线。
5. 改完这个流程要同步改三处，缺一处就会脱钩：本节、`scripts/check-native-deps.mjs`、
   `.githooks/pre-commit` 里「动了 apps/mobile 依赖就提示」那段。

## 4. 数据铁律

`data/atlases/**` 是唯一数据源：Web、移动端与桌面端共享同一份数据，**禁止在客户端维护副本或独立数据库**。
三端自 2026-12-04 起**均不提供离线浏览、不在客户端缓存专题内容**：Web 从同域 `/data/atlases` 实时加载；移动端只读远端 `https://atlas.openapp.asia/data/atlases`；桌面端经 Tauri HTTP 插件只读同一地址（仅允许该域名）。
移动端不再打包内置副本，桌面构建不再把 `data/` 拷进安装包；Web 仍随站点发布 `/data/atlases`，但已移除 PWA 与 Service Worker 缓存；`build:mobile-data` 仅作管道占位。

1. 任何数据变更（事件、路线、专题、封面、索引）后必须依次执行：

   ```bash
   pnpm validate:data
   pnpm build:search-index
   pnpm build:mobile-data
   ```

2. `pnpm build:search-index` 生成的 `data/atlases/search-index.json`，以及它回写的 `data/atlases/index.json` 中 `dataVersion`，必须一并提交，禁止手改。
3. 三端均为「仅远端数据、无离线缓存」：移动端不再生成 `apps/mobile/src/generated/atlasData.ts`，桌面构建不拷贝 `data/`，Web 不注册 Service Worker；`pnpm build:mobile-data` 为空操作，仅保留管道位置。禁止在客户端新增数据副本或离线内容缓存。
4. 修改专题内容必须同步该专题 `manifest.json` 的 `updatedAt`（`YYYY-MM-DD`，取实际改动日期），否则 `dataVersion` 与客户端数据更新提示不会变化。
5. 封面使用 `1600×900` 位图（`png` 优先）；`.svg` 封面移动端 Image 不能直接渲染，界面会退化为字母占位。
6. 提交前 `pnpm build:mobile-data --check` 必须输出 `✅ 移动端已切远端模式，无需校验内置数据映射`。
7. 数据与生成物必须同一次提交，禁止「先提数据、后补索引」。
8. **路线端点铁律：坚决杜绝任何莫名其妙的断头断尾路线！**
   - 这是硬红线。不允许出现「有头没尾、有尾没头、没头没尾」的悬空路线段；
     不允许靠 10km 阈值把视觉上的断头蒙混过去。
   - 属于同一次连续行动的路线段，**端点必须共用同一坐标**：
     分兵要有共同的岔口，渡江要有南岸/北岸锚点，过江后集结要画出合流点，
     不能把支线画成悬空短线。示例：三个渡口分别渡江 → 三条渡江段 →
     北岸三条开进段 → 一个会合点 → 一条进遵义。
   - 每段路线的**起点**必须满足其一：与同实体另一段路线共用端点（优先，0km）、
     落在同实体事件上（5km 内）、或是该实体按日期排序的第一条路线（根据地 / 出发地）。
   - 每段路线的**终点**同理：与后续路线共用端点、落在事件上、或是该实体的最后一条路线（终点 / 会师地）。
   - 防线（`defense`）、航线（`naval`）、补给线（`supply`）与国民党军追击 / 封锁线（`kmt-*` 实体）端点天然独立，不适用。
   - 确属史实上被隔断、城市内短段、驻守/停泊/登陆场等**独立段**，必须写进该专题的
     `route-endpoints.allow.json`，逐条注明 `reason`；**禁止口头豁免、禁止靠调大阈值绕过**。
     连续行动的分支、渡江、会合**不得**用 allowlist 豁免。
   - 每次改动路线后必须运行：

     ```bash
     pnpm check:heads --all                 # 全项目，默认阈值 5km
     pnpm check:heads --atlas <id>          # 单专题
     pnpm check:route-time --atlas <id>     # 事件日期 ↔ 路线到达日期
     ```

     `check:heads` 必须输出 `0 个无来由端点`；`check:route-time` 已对**全部专题**
     作为提交钩子硬门槛（`--fail --days 15`），改动哪个专题就卡哪个专题；
     确属史实限制无法对齐的，登记该专题 `route-time.allow.json` 并写明 `reason`。
   - 新加事件时同步检查事件锚点：事件正文写到的后续行动、会师、撤离，若已有路线经过，必须让路线接上或补线，不能只在正文里写。
9. **海路铁律：船不能走大陆。** `segmentType` 为 `naval` 的航线必须走水面，不能是两点直线。
   - 每次改动海运航线后必须运行 `pnpm check:land`（默认查 `zheng-he`，`--atlas <id>` 查其它专题，`--all` 查全部）。
   - 判据是 Natural Earth `ne_50m_land`（`scripts/data/`，public domain），沿航段每 2km 采样，
     **连续陆地超过 25km** 才报错。阈值不取更小，是因为 50m 岸线在三角洲、海峡、珊瑚礁处只有
     几公里精度，取小值会把正常贴岸航行误判为穿陆；取 25km 仍能拦住任何真正的跨陆直线（数百公里）。
   - 确属内河航段（长江口、穆西河、珠江等）或岸线概化无法表达的窄水道，登记到该专题
     `land-legs.allow.json`，逐条写 `reason`；**禁止调大阈值绕过**。
   - 内陆目的地（麦加、艾哈迈达巴德、榜葛剌王城等）不要拉一条穿陆航线过去，
     改为事件标 `extensions.routeEvent = false`，航线只到最近的海港。
10. **行动分段铁律：一次行动要拆成多段，不要一个要素画全程。**
   - 一个实体（一次航次 / 一次战役 / 一条长征路线）对应多个路线要素，每段有自己的
     `startDate` / `endDate`、实体内唯一的 `order` 和可读的 `name`（如「归程」「分䑸」）。
   - 分段边界必须**共用同一个锚点坐标**，否则 `check:heads` 会报无来由端点。
   - 单一连续航线无法同时满足史料日期时（同一批人不可能同时在两地），该段标为
     「分䑸 / 分遣」并允许时间区间重叠，**不要为对齐而篡改事件日期**。
   - 反例：郑和七次下西洋曾各用一条线，图例显示「1 段」，时间轴按弧长插值导致船位失真，
     已按本规则拆成 39 段（见 M170）。
11. **史料考证铁律（政治红线，优先于一切进度）。**
   - 任何事件、任何路线、任何一句话，都必须先用**可核查的史料**考证，再写入数据。
     没有史料支撑的「通行说法」只能作为待考线索，不能当作定论，更不能据此画精确路线。
   - **主体必须对得上**：日军做的事只能挂 `japanese-invasion`，中国军队做的事只能挂对应部队，
     国际组织/会议只能挂 `international`，民众行为只能挂 `china-people`。
     禁止把不同主体、不同时间、不同地点的行动拼成一条线，禁止「张冠李戴」。
   - 每条新增或修改的事件必须附 `sources`，至少两条独立来源；
     优先顺序：档案/方志/党史正本/当时报刊 > 学术著作 > 纪念馆与政府网站 > 百科。
     能查到页码、卷次、日期的必须写进 `note`；只有网络转载的，注明转载源与访问日期。
   - 日期、地名、部队番号、伤亡数字必须逐项核对。异说并存时，正文写「通行说法 / 另有异说」，
     并在 `docs/research/` 的研究笔记里列出两种说法；**不得为了让时间轴好看而改日期**。
   - 考证不实的，宁可不加、标 `routeEvent: false` 或写「待考」，也不许编。
     不确定的路线只能标 `precision: schematic`，端点必须有史实锚点；禁止用直线硬连。
   - 每个批次提交前必须完成：
     ```bash
     pnpm validate:data
     pnpm check:routes --atlas anti-japanese-war
     pnpm check:heads --atlas anti-japanese-war
     pnpm check:land --atlas anti-japanese-war   # 涉及海路时
     pnpm typecheck && pnpm lint && pnpm test
     ```
     并在 `docs/research/` 写本批次的史料核对表（事件 → 日期 → 出处 → 主体 → 存疑点）。
   - 这条铁律适用于每一个小任务，不因「只是补一个点」「只是改一条线」而豁免。
     **史实错误是政治问题，错了会死人；宁可少一条，不可错一条。**
12. **语音同步铁律：任何改动都要先问「旁白还对不对」，不对就同批改完、重录完。**
   - **适用范围是所有改动**：新增、删除、合并、拆分、改日期、改地点、改主体/番号、改因果、改数字。
     只要让任何一段旁白与数据对不上，就必须改；「大意差不多」「说得比较宽泛」不构成豁免。
     判定标准是**旁白原句逐项对得上数据**（日期、先后、地点、部队、人数、事件是否存在）。
   - 每次改完数据，先列出受影响段：在 `stories/*.json` 中检索引用该事件/路线/日期的 `segments`，
     逐句贴出原句与对应数据，再决定改、删、并，或逐条说明为何不受影响。
   - 需要改时必须一次做完，缺一不可：
     1. 改 `text.zh`（必要时同步 `text.en`）；
     2. 重录音频：`STORY_ONLY=<段id> node scripts/build-story-audio.mjs data/atlases/<专题>/stories/<专题>.json`；
     3. 重生成时间戳：`STORY_ONLY=<段id> python3 scripts/build-story-timing.py data/atlases/<专题>/stories/<专题>.json`；
     4. `pnpm validate:data` 与 `pnpm check:story` 通过；
     5. `pnpm build:search-index` 更新音频摘要与 `dataVersion`；
     6. 同一提交更新 `CHANGELOG.md` 与研究笔记。
   - 正式音频统一用 Edge TTS `zh-CN-YunjianNeural`（或已授权的 Azure 同音色）；
     **不得用 `STORY_ENGINE=say` 的本机音色交付正式内容**。没有 edge-tts 就当场装：
     `python3 -m venv .venv-tts && .venv-tts/bin/pip install edge-tts`，用
     `EDGE_TTS_BIN=.venv-tts/bin/edge-tts` 调脚本。
   - **禁止把「待重录」「下次再改」写进提交**：没有 TTS 环境就先装好；确实无法完成时，
     必须先取得用户明确同意并写进 `docs/decisions/`，否则视为未完成，不得提交/发布。
   - `pnpm validate:data` 已硬校验「旁白文本 == `.timing.json` 的 cue 文本拼接」，
     改了文案却没重录会在提交前直接报错；时间戳缺失同样报错。
   - 删除整段语音时，必须同时删除 `audio/<段id>-*.m4a` 与 `.timing.json`，不能只删 JSON 引用；
     删除后重跑 `pnpm build:search-index`。
   - 事件改挂主体/改期时，同步修改 `camera.cues`、`routeAnimation.entityId` 与日期范围；
     事件拆分时，`eventIds` 与首个 cue 必须指向真正对应的那一段。
   - 提交说明必须写「改了哪些段 + 原句→新句」或「逐段核对后无需改，理由：…」；
     不接受只写一句「已核对语音，无需调整」。
   - 这条适用于每一次改动，包括「只是补一个事件」「只是改一天」。

13. **纪录片级讲解铁律（语音 × 地图 × 音乐 × 多角色审听）。**
   - 讲解是付费产品的主体，不是数据附属。任何一批数据增删改，都必须先列出受影响语音段，
     在同一批完成「改文案 → 重录音频 → 重建时间戳 → 校验 → 发布」；**禁止留「待重录」**。
   - 覆盖范围必须完整：
     - 党中央的决策链（通道、黎平、猴场、遵义、扎西、苟坝、会理、两河口、沙窝、毛儿盖、巴西、俄界、榜罗镇、瓦窑堡）；
     - 中央红军各军团与红二十五、二十六、二十七军、陕北红军；
     - 红二、六军团（含红二方面军）与红四方面军的独立征程；
     - 国民党中央军与湘、桂、黔、川、滇、陕、甘宁青、东北军、晋绥军等各路军；
     - 重大战役、路线、渡口、会议、群众与民族政策、牺牲与转折。
     每章必须回答「谁、何时、何地、为何、结果、意义」，不能只报地名。
   - **语音必须与地图同拍**：每段必须有真实 `eventIds`；凡说到日期、地点、部队、渡口的句子，
     必须有对应 `camera.cues`（`date` / `eventId` / 坐标）。`pnpm check:story` 的
     「提到未绑定」「日期差」必须清零；确属不可表现的，登记到
     `docs/research/2026-12-06-讲解不可表现项登记.md` 并写明替代镜头。
     语音说 A、地图显示 B，视为严重缺陷，不得发布。
   - **背景音乐**：每章配原创或明确可商用的音床（优先 `scripts/promo/docu/score.py` 生成，
     无版权风险），音量低于旁白，章节切换淡入淡出；来源、授权与生成参数写进
     `data/atlases/ATTRIBUTION.md` 与研究笔记。禁止来源不明的曲库。
   - **文风**：纪录片口吻，短句、画面感、因果清楚；少形容词，不喊口号；数字、地名、
     番号必须与事件数据一致；政治表述以党史正本为准，异说并存时写明「通行说法 / 另有异说」。
   - **多角色审听**：每批至少 5 个不同角色（如 15 岁学生、35 岁上班族、60 岁党史爱好者、
     中学历史教师、付费用户/产品经理）分别评审「听得懂、听得下去、地图对得上、愿意付费」；
     评审记录写进 `docs/research/`。全部通过才算完成；AI 必须先扮演最挑剔的审听者自行返工。
   - **完成定义**：`pnpm validate:data`、`pnpm check:story`（0 未绑定 / 0 日期差，例外已登记）、
     `pnpm typecheck`、`pnpm test`、`pnpm release` 全过；线上抽听至少 3 段，
     确认语音、地图、音乐同步。做不完就继续做，不得交付半成品，不得以「数据量大」降标准。

14. **讲解要有国民党军/对手的路线**：旁白讲到国民党军行动时，画面上必须能看到对应的事件或路线。
   改动讲解或国民党军数据后必须运行：

   ```bash
   pnpm check:kmt    # 逐句核对提及国民党军的句子；缺口必须为 0，非军事句登记在脚本 NO_ROUTE_SENTENCES
   pnpm check:story  # 字幕 × 地图全量对齐审计；J1/J2/J3 必须 0
   ```

## 5. 文档铁律

- 每轮对话：`docs/conversations/`
- 计划与方案：`docs/plans/`
- 架构决策：`docs/decisions/`
- 变更记录：`docs/changelog/CHANGELOG.md`
- 发布说明：`docs/releases/`
- 文档与代码同一次提交，不允许事后补文档。

## 6. 线上访问与临时通道（备案已通过）

> **ICP 备案于 2026-11-23 通过**，备案号 `粤ICP备2026058093号-2`（页脚已展示，链接工信部查询页）。
> 「备案前不得启用 80/443」的红线**已解除**，80/443 转为正式对外端口，走 HTTPS。
> 切换动作在 QuizGo 侧（容器 + conf 正源），Atlas 提请求：`/srv/ops/requests/2026-11-23-atlas-to-quizgo-enable-443-tls.md`。

### 环境

| 项 | 值 |
| --- | --- |
| 服务器 | 阿里云 华南3（广州）`ecs.e-c1m1.large` 2C2G / 40G |
| 公网 IP | `8.163.122.39` |
| Tailscale IP | `100.65.110.80`（hostname `quizgo-ecs`） |
| SSH | `ssh quizgo`（走 Tailscale，**唯一长期通道**）；`ssh quizgo-pub`（走公网，仅 `TCP 22 → 223.73.119.15/32` 临时放行，2026-11-21 复核后删除） |
| Atlas 部署目录 | `/srv/atlas`（nginx 只读挂载） |
| nginx 配置 | `/srv/nginx/conf.d/atlas.conf`（仓库 `OpenQuizGo/deploy/nginx/`） |
| 正式入口 | `https://atlas.openapp.asia`（443）；`http://` 一律 301 |
| 调试入口 | `http://quizgo-ecs:8081` / `http://100.65.110.80:8081`（tailnet） |
| TLS 证书 | `/srv/nginx/certs/{atlas,quiz}.openapp.asia.{pem,key}`，DigiCert DV，**到期 2027-02-21 07:59 CST** |
| 备案 | ICP `粤ICP备2026058093号-2`（已上线）；公安联网备案 2026-11-24 已提交，出号后 30 日内挂页脚 |

### 访问方式

```bash
open https://atlas.openapp.asia     # 正式入口（TLS）
open http://quizgo-ecs:8081         # tailnet 调试口，无 TLS，仅供排障
```

- 正式入口要求证书就位；证书在 `/srv/nginx/certs/`，由 QuizGo 的 web 容器只读挂载
- **证书不得放进 `conf.d/`**：`--with-nginx` 的 `rsync --delete` 会删掉
- 证书 SAN 含 `www.atlas.openapp.asia` / `www.quiz.openapp.asia`，`server_name` 也写了两条；
  但 **`www.*` 没有 A 记录**（2026-11-24 实测 `dig` 为空），`https://www.atlas…` 解析失败。
  **用户决定于 2026-11-24 明确不加解析**（主域名够用），所以这是既知且接受的状态，
  不要误判成配置错误，也不要「顺手补一条记录」。真要启用时：云解析加 A → `8.163.122.39` 即可，证书与 conf 都已就绪
- 调试口只放行 `127.0.0.1` 与 `100.64.0.0/10`，安全组也未放行 8081
- 深链（`/atlas/*`、`/search`）由 nginx 做 SPA 回退，可直接访问
- **网页版不使用 Service Worker**（2026-12-04 起）：PWA 与离线缓存已移除，`/sw.js` 仅保留一个清理旧版缓存的 kill switch；
  `dist` 不再生成 workbox 产物，断网时专题数据加载失败

### Tailscale 还要不要（2026-11-24 复核结论：**要，且是刚需**）

站点本身与 Tailscale 无关——访客走公网 https。但**运维面完全依赖它**：

| 用途 | 为什么离不开 |
| --- | --- |
| `ssh quizgo` | 公网 22 已于 2026-11-24 永久关闭，这是**唯一**的 SSH 通道 |
| `pnpm release` | 备份 + `rsync` 同步 `/srv/atlas` 全走这条 SSH；断开就发不了版 |
| 排障回环 | `http://quizgo-ecs:8081`（origin 直连，绕开 TLS/HSTS）、QuizGo 的 8082 |
| 应急 | TLS 出问题时，**上了 HSTS 就没法「关掉 https 看一眼」**，只能从 tailnet 进源站 |

也就是说：删掉 Tailscale 就必须重新开放公网 22 才能发布，那是用更差的安全换更少的依赖，不划算。

**它不是单点**（break-glass 路径，2026-11-24 实测 `aliyun.service` 为 `active`）：

1. 阿里云控制台 → ECS → 实例 → **远程连接 / Workbench**（走云助手，不需要任何入方向端口）；
2. 云助手「发送命令」可在实例内跑 shell，适合 `systemctl`、`nginx -t`、看日志这类只读排障；
3. 真要发布而 Tailscale 挂了：安全组临时加 `TCP 22 → 自己当前公网 IP/32`，发完**立刻删**。
   注意 `status.sh` 的 22 探针会亮 ⚠️，而 `pnpm release` 第 9 步把 ⚠️ 当失败——
   也就是说带着这条临时规则发布，会在同步完成之后被判「发布失败」（线上其实已更新）。这是设计如此：
   宁可误报，也不让公网 22 悄悄留着。做法是**发完立刻删规则，再跑一次 `status.sh` 确认全绿**。

**不要做的事**：重新长期开放 22、把 8081/8082 暴露到公网、或为了「少装一个软件」改成公网 SSH。

```bash
ssh quizgo 'tailscale status'   # 节点在线、直连还是中继
ssh quizgo 'systemctl is-active aliyun.service'   # break-glass 是否可用
```

### 安全组现状（2026-11-24 复核：入方向共 4 条）

| 规则 | 用途 | 期限 |
| --- | --- | --- |
| `TCP 80` / `TCP 443` | 正式对外（备案已通过） | 长期 |
| `UDP 41641` | Tailscale 直连打洞 | 长期 |
| `ICMP` | 排障 | 长期 |

- **2026-11-24：用户已删除过期的 `TCP 22 → 223.73.119.15/32`**。删除后实测公网 22 连接超时，
  控制台入方向规则数 4（`sg-7xvby4p7bmn6kx1cq9sg`，`cn-guangzhou`），无残留。
  **公网 22 此后永久关闭**，远程运维只走 `ssh quizgo`（Tailscale）。
- **80/443 于 2026-11-14 删除、2026-11-23 备案通过后加回、2026-11-24 实测公网可通**；
  两者必须与 `listen 80/443` 同步，只加安全组不切配置 = 80 超时，只切配置不加安全组 = 同样超时。

验收用服务器上的自探（`ssh quizgo '/srv/ops/bin/status.sh'` 的「公网暴露自探」段）：
判据来自 `/srv/ops/state/exposure.json`（缺失时按全部 `blocked`）。
现状（2026-11-24 切 TLS 时由 QuizGo 写入）：`80/443 = allowed`，`8080/8081/8082 = blocked`。

```text
✅ 22 blocked（期望 blocked）      ← 2026-11-24 加入探针：SSH 临时规则最容易忘删
✅ 80 allowed（期望 allowed）
✅ 443 allowed（期望 allowed）
✅ 8080 / 8081 / 8082 blocked（期望 blocked）
```

该探针只测安全组、不测监听。`22` 不在 `exposure.json` 里、按默认 `blocked` 判——
任何一天它变成 `allowed` 都说明有人又开了公网 SSH，会立刻亮 ⚠️ 并让发布脚本硬拦。

### 证书续期（90 天，必须写进日历）

免费 DV 证书只有 90 天，**一年要换 4 次**。这是最容易漏、漏了就是整站白屏的一项。

| 项 | 值 |
| --- | --- |
| 当前证书 | DigiCert DV 单域名 ×2（`atlas` / `quiz`），SAN 各含自己的 `www` |
| 到期 | **2027-02-21 07:59 CST**（`notAfter` Feb 20 23:59:59 GMT） |
| 监控 | `status.sh` 的「TLS 证书」段：剩 <14 天显示 ⏳，过期显示 ❌ |
| 重签动作 | 阿里云 → 数字证书管理服务 → 个人测试证书（免费版）→ 申请 → 自动 DNS 验证 → 签发后下载 Nginx 格式 |
| 落地 | 覆盖 `/srv/nginx/certs/<域名>.pem|.key`（`600`，属主 `ecs-user`，目录 `700`） |
| 生效 | 通知 QuizGo：`docker exec quizgo-web-1 nginx -t && docker exec quizgo-web-1 nginx -s reload` |
| 额度 | 免费额度 20 张/年，两个域名一年 8 张，够用 |

- **建议提前 30 天**（2027-01-22 前）申请；不要等到剩几天，CA 审核与 DNS 传播都有不确定性。
- 证书**归 Atlas**（申请、下载、上传、校验），QuizGo 只负责 `nginx -t` + `reload`。
- 改名或换路径必须提前提请求——`ssl_certificate` 在共享 conf 里，路径写错 443 直接起不来。
- 想改成 acme.sh 自动续期时另立议题（需改共享 nginx 的证书路径与 reload 钩子），不要临时起意。

### 本地开发

```bash
pnpm dev                    # http://127.0.0.1:5180
VITE_DEV_PORT=5181 pnpm dev # 临时换端口
```

- Atlas 固定使用 **5180**，避免与本机其他 Vite 项目争 5173；
- `strictPort: true`：端口被占用时直接报错，不静默换号；
- 本机 8081 可能属于其他项目（如 Expo）；Atlas 线上预览是 `http://quizgo-ecs:8081`，不是本机 8081。

### 构建与部署

```bash
# 本地构建（不要在服务器上构建，服务器只有 2G 内存）
pnpm build

# 同步到服务器（静态文件，nginx 只读挂载，无需重启）
rsync -az --delete apps/web/dist/ quizgo:/srv/atlas/
```

部署后自检（`pnpm release` 的第 7 步已包含，手工排查时用）：

```bash
curl -s -o /dev/null -w "首页 %{http_code}\n" https://atlas.openapp.asia/
curl -s -o /dev/null -w "深链 %{http_code}\n" https://atlas.openapp.asia/search
curl -s -o /dev/null -w "专题 %{http_code}\n" https://atlas.openapp.asia/atlas/three-kingdoms
curl -s -o /dev/null -w "http→https %{http_code}\n" http://atlas.openapp.asia/     # 期望 301
curl -sI https://atlas.openapp.asia/sw.js | grep -i cache-control                # 应为 no-cache
```

> 2026-11-24 起自检一律走 https 正式入口。`http://quizgo-ecs:8081` 只用于排障：
> 它不校验证书、也没有 Service Worker，不能作为「发布成功」的判据。

### 给外部看效果

**2026-11-24 起站点已公网可访问**（`https://atlas.openapp.asia`），直接把链接发给对方即可，
不再需要 Tailscale 共享节点或临时放开 8081。

| 场景 | 做法 |
| --- | --- |
| 普通分享 | 直接给 `https://atlas.openapp.asia` |
| 未上线前的预览 | tailnet 的 `http://quizgo-ecs:8081`（仅限已在 tailnet 内的设备） |
| 公网隧道（ngrok / Cloudflare Tunnel） | ⚠️ 不推荐，有合规风险；既已备案上线，没有理由再用 |

### 硬性约束

1. `atlas.conf` 的正文在 **OpenQuizGo 仓库**，Atlas 不直接改服务器文件，一律提请求（见第 8 节耦合点）
2. 不要把任何密钥、`.env`、证书写入仓库
3. 数据改动仍走 `pnpm validate:data` → `build:search-index`（移动端走远端，`build:mobile-data` 已为空操作）
4. 服务器上的 `/srv/atlas` 是构建产物，**不要**在服务器上改内容，改动一律走仓库 → 构建 → rsync
5. 安全组、Tailscale、iptables 属**人工**，AI 不得自行修改；只可读、可提请求、可自探
6. 除 80/443 外不得新增公网端口；临时对外演示只加非标端口 + 对方 IP `/32`，用完立刻删
7. 证书放 `/srv/nginx/certs/`（700，文件 600），**不得**放进 `conf.d/`（会被 `rsync --delete` 删掉）
8. HSTS **已于 2026-11-24 开启**（`max-age=31536000`，未含 `preload`）。回滚成本高（浏览器缓存一年），
   彻底放弃 TLS 前先想清楚：降级只能靠同域 https 继续可用，改回 http 不再可行
9. TLS 只覆盖 `openapp.asia` 的两个子域；新增域名要重签证书 + 改共享 conf，两者都得走请求

## 7. 发布与线上更新（Web 静态站）

> 服务器只承载 **Web 静态站**；移动端与桌面端走 GitHub Release，不涉及服务器发布。

### 7.1 什么时候必须更新服务器

**自 v1.0.14 起，每次提交都必须跟随一次服务器更新（见第 2 节提交铁律）。** 不再按「用户能不能看出区别」攒发布；只 commit / push 视为未完成。

数据更新与代码版本分离：纯数据提交（新增专题、主体、事件、路线等）**不升 `1.0.X`**，
只更新 `dataVersion`；Web 仍然要发布，用户端只收到「数据已更新」提示，不会看到 APP 新版本。

| 变更类型 | 是否发布 | 代码版本 | 说明 |
| --- | --- | --- | --- |
| 页面 / 交互 / 文案 / 样式（`apps/web/**`） | ✅ 必须 | 不升 | Web 直接部署，不需要用户安装 |
| `data/atlases/**`（事件、专题、封面、路线、索引） | ✅ 必须 | 不升 | 只更新 `dataVersion` |
| 移动端 / 桌面端 / `packages/shared/**` | ✅ 必须 | 升 `1.0.X` | 需要新安装包 |
| bug 修复、安全修复 | ✅ 必须（安全类立刻发） | 按路径判断 | |
| 只改文档、注释、测试 | ✅ 必须 | 不升 | 按提交铁律，每次提交都发 |
| 纯重构且行为不变 | ✅ 必须 | 按路径判断 | 按提交铁律，每次提交都发 |
| feature 分支、本地实验 | ❌ 不发 | 不升 | 未合并不发 |

### 7.2 发布流程（6 步，可停机为零）

```bash
pnpm release                 # 第 6 节的检查 + 备份 + 同步 + 自检 + 登记，一步到底
pnpm release --dry-run       # 只打印将执行的动作
pnpm release --ack-open      # 已知 /srv/ops 有给 atlas 的请求，仍要发布
```

脚本 `scripts/deploy.sh` 就是本节的可执行实现：**改流程先改脚本，再改本节**。
它会在两个地方硬拦：工作区不干净、有未处理的跨项目请求、共享面有漂移告警。

手工执行的等价步骤（仅用于理解，不要替代脚本）：

```bash
# 0. 前置检查（提交前必须通过）
pnpm typecheck && pnpm lint && pnpm validate:data
pnpm check:versions            # 必须输出 ✅ 版本一致

# 1. 数据变了才需要（build 已包含 search-index，但不含移动端数据）
pnpm build:mobile-data

# 2. 先提交，再构建。顺序不能反：
#    钩子只在影响安装包时升 1.0.X；数据提交只更新 dataVersion。
#    About 页嵌的是构建那一刻的 package.json version；
#    先构建后提交 = 线上显示旧版本号。
git add -A && git commit ...

# 3. 构建（本地构建，禁止在服务器构建）
pnpm build

# 4. 保留上一版，便于秒级回滚
#    /srv 属 root，这里必须 sudo；没有回滚点就不要往下走。
ssh quizgo 'sudo rm -rf /srv/atlas.prev && sudo cp -a /srv/atlas /srv/atlas.prev && test -f /srv/atlas.prev/index.html && echo "回滚点 OK"'
#    必须先看到「回滚点 OK」，否则中止发布。

# 5. 同步（--delete 清掉旧 hash 资源；nginx 只读挂载，无需重启）
rsync -az --delete apps/web/dist/ quizgo:/srv/atlas/

# 6. 登记（第 8 节）：写 state + journal，再确认无漂移
ssh quizgo 'cat > /srv/ops/state/atlas.json' <<'JSON'
{
  "project": "atlas",
  "updatedAt": "2026-11-14T18:20:00+08:00",
  "release": { "version": "1.0.7", "commit": "61e7b9b", "dataVersion": "2026-11-14-abcdef123456" },
  "verify": { "indexMd5": "<md5 apps/web/dist/index.html>", "events": 719 }
}
JSON
ssh quizgo "echo '$(date '+%Y-%m-%dT%H:%M%z') [atlas] deploy | atlas 1.0.7 (2026-11-14-abcdef123456) | 719 events | ok' >> /srv/ops/journal/\$(date +%Y-%m).log"
ssh quizgo '/srv/ops/bin/status.sh'   # 漂移检测必须全绿
```

### 7.3 发布后自检

```bash
curl -s -o /dev/null -w "首页 %{http_code}\n" https://atlas.openapp.asia/
curl -s -o /dev/null -w "深链 %{http_code}\n" https://atlas.openapp.asia/search
curl -s -o /dev/null -w "专题 %{http_code}\n" https://atlas.openapp.asia/atlas/three-kingdoms
curl -s -o /dev/null -w "http→https %{http_code}\n" http://atlas.openapp.asia/    # 期望 301
curl -sI https://atlas.openapp.asia/sw.js | grep -i cache-control               # 应为 no-cache
curl -s https://atlas.openapp.asia/ | grep -c '粤ICP备2026058093号-2'            # 页脚备案号，应 ≥1
```

六条全过才算发布成功，`pnpm release` 第 7 步会逐条跑并打印。
网页版不提供离线浏览：断网时专题数据加载失败；旧 PWA 用户首次打开新版会由 `/sw.js` 清空旧缓存并注销，之后刷新即最新。

### 7.4 回滚

```bash
ssh quizgo 'sudo rsync -a --delete /srv/atlas.prev/ /srv/atlas/'
```

静态站回滚是**秒级且无损**的，这也是必须先备份上一版的原因。

### 7.5 红线

1. `atlas.conf` 与 `quiz.conf` 的正源在 OpenQuizGo 仓库；Atlas 改配置一律走 `requests/`，不直接改服务器文件
2. 不在服务器上构建、不直接修改 `/srv/atlas`
3. 不把密钥、证书、`.env` 提交进仓库
4. 数据与生成物必须同一次提交（见第 4 节）
5. 网页版不注册 Service Worker；`/sw.js` 只用于清理旧版 PWA 缓存，改动后必须在 `https://atlas.openapp.asia` 验证旧缓存被清空且页面正常加载（调试口验证不算）

## 8. 与 OpenQuizGo 的跨项目协作

Atlas 与 OpenQuizGo 共用一台 ECS、一个 nginx 容器、一份磁盘。协调**不靠人传话**，
全部走服务器上的 `/srv/ops/`，两个项目的 AI 都能读写。

| 要做什么 | 命令 |
| --- | --- |
| 读契约（归属表 / 四步流程 / 红线） | `ssh quizgo 'cat /srv/ops/CONTRACT.md'` |
| 看有没有人找我 | `pnpm ops:inbox` |
| 看双方真实状态与漂移 | `ssh quizgo '/srv/ops/bin/status.sh'` |
| 要对方做事 | 在 `/srv/ops/requests/` 新建文件，格式见该目录 `README.md` |
| 记一笔 | 追加到 `/srv/ops/journal/YYYY-MM.log` |
| 登记本次发布 | `pnpm release` 自动完成 |

### 必须遵守

1. **开工先看**：任何涉及服务器的任务，先跑一次 `status.sh`，末尾有 `⬜` 就先读请求文件。
2. **改共享面先拿锁**：`/srv/nginx/**` 归两个项目共有，改动前
   `ssh quizgo 'flock /srv/ops/locks/nginx.lock -c "<命令>"'`。拿不到锁说明对方正在动，等。
3. **nginx 容器归 QuizGo**：`quizgo-web-1` 只读，**不得** restart / recreate。
   需要重启（例如改证书、动挂载）走 `requests/` 请对方做。
4. **只写自己的东西**：`state/atlas.json` 只有 Atlas 写，`state/quizgo.json` 只有 QuizGo 写；
   `state/exposure.json` 由**执行切换**的一方写（切换公网端口时）。
5. **发布必登记**：第 7 节第 6 步，写 state + journal，且 `status.sh` 漂移检测全绿才算完成。
6. **漂移告警不许忽略**：`status.sh` 报 drift 说明有改动没登记，先查 journal 再动手。

### 为什么不会漏

「写进 AGENTS.md 要求自己记得」不可靠。所以把「读」挂到三条**自动会发生**的路径上：

| 触点 | 时机 | 强度 |
| --- | --- | --- |
| `.githooks/pre-commit` | 每次提交 | 提示（不阻塞；见下方说明） |
| `pnpm release` | 每次发布 | **硬拦**：有未处理请求必须显式 `--ack-open` |
| `status.sh` | 任何服务器操作前后 | 一次性看到版本、漂移、待办 |
| 交互式登录提示 | `ssh quizgo` 登录时 | 一行计数：`[/srv/ops] 待办请求：atlas N 条 · quizgo M 条` |

登录提示位于服务器 `~/.bashrc.d/ops-inbox.sh`，**只在交互式 shell** 生效（`$-` 含 `i`），
所以 `ssh quizgo '命令'`、`rsync` 等非交互路径完全不受影响（已实测）。删该文件即关闭。

> sshd 的 `Banner` 方案已评估并**否决**：Banner 在认证前发送，公网可见，只能放计数；
> 且需改 `sshd_config` 并 reload sshd。同样的可见性用一个 `~/.bashrc.d` 文件就能拿到，风险为零。

提交钩子只提示、不拦截，是因为请求可能长期挂在对方那里——不能让它堵住本仓库的正常提交。
真正拦人的是发布脚本：那次动作会改变线上，值得停下来看一眼。

**它防不住什么**：AI 完全不碰 git、不发布、也不看服务器时，仍然看不到请求。
这种情况只能靠对方在 journal 里写 `incident`，或由用户直接指派。机制提供可见性，不提供强制。

### 共享面归属（摘要，完整见 CONTRACT.md）

| 资源 | 所有者 |
| --- | --- |
| `quizgo-web-1` 容器、`/srv/nginx/nginx.conf`、`conf.d/quiz.conf` | QuizGo |
| `conf.d/atlas.conf` | **源文件在 OpenQuizGo 仓库**，Atlas 提请求修改（见下） |
| `/srv/atlas`、`/srv/atlas.prev` | **Atlas** |
| 端口 8081 / 8082 | Atlas / QuizGo（tailnet 调试口） |
| 端口 80 / 443 | **QuizGo 配置**（`quizgo-web-1`）；备案已通过，正式对外走 TLS |
| `/srv/nginx/certs` | QuizGo 容器挂载；证书由用户提供，不进仓库 |
| `/srv/ops` | 共同（写入规则见 CONTRACT.md 第 4 节） |

> **耦合点**：QuizGo 的 `--with-nginx` 用 `rsync --delete` 同步 `deploy/nginx/conf.d/`，
> 会覆盖甚至删除不在其仓库里的 conf。所以 Atlas 要改 `atlas.conf`（备案后换域名、加证书）
> 时，**必须把新内容写进 `requests/` 交给 QuizGo 提交同步**，直接改服务器文件会被下次发布覆盖。
