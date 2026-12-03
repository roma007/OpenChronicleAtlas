# 部署指南（Vercel / Cloudflare Pages）

- **日期**：2026-11-04
- **关联**：[ADR-0008](../decisions/ADR-0008-静态部署与资源托管方案.md)
- **目标**：把 Web 与 `/data/atlases` 部署为同一域名下的静态站点，供 Web 与移动端共用。

---

## 1. 构建产物

```bash
pnpm install --frozen-lockfile
pnpm --filter @atlas/web build
```

产物：

```
apps/web/dist/
├── index.html
├── assets/
└── data/atlases/        # Vite 插件从仓库根 data/ 拷贝
    ├── index.json
    ├── long-march/
    └── zheng-he/
```

---

## 2. Vercel

1. 导入仓库 `roma007/OpenChronicleAtlas`。
2. Framework Preset：Vite（`vercel.json` 已声明）。
3. Build Command：`pnpm --filter @atlas/web build`。
4. Output Directory：`apps/web/dist`。
5. 环境变量：

```
VITE_AMAP_KEY=...
VITE_AMAP_SECURITY_CODE=...
VITE_AMAP_STYLE_ID=（可选）
```

6. 当前生产部署（已认领）：

```
https://open-chronicle-atlas-mengfeng007-7858.vercel.app
```

> 中国大陆网络可能对 `*.vercel.app` 存在 DNS 污染或不可达；建议在 Vercel 绑定自定义域名后使用自有域名访问。

7. 无账号时可先创建临时预览（60 分钟，需 claim）：

```bash
npx vercel deploy --temporary --yes \
  --build-env VITE_AMAP_KEY=... \
  --build-env VITE_AMAP_SECURITY_CODE=...
```

8. 部署后访问：
   - `https://<domain>/`
   - `https://<domain>/search`
   - `https://<domain>/privacy`
   - `https://<domain>/data/atlases/index.json`

> 国内访问 Vercel 可能较慢，可绑定自定义域名或使用 Cloudflare Pages。

---

## 3. Cloudflare Pages（备选）

1. 连接仓库，构建命令：`pnpm --filter @atlas/web build`。
2. 输出目录：`apps/web/dist`。
3. 环境变量同上。
4. `wrangler.toml` 已提供 `pages_build_output_dir`，也可用：

```bash
pnpm --filter @atlas/web build
npx wrangler pages deploy apps/web/dist --project-name openchronicle-atlas
```

---

## 4. 移动端配置

移动端自 v1.0.289 起为「仅远端数据」：运行时读取 `EXPO_PUBLIC_DATA_BASE_URL` 指向的
`https://atlas.openapp.asia/data/atlases`；**不写本地缓存、不提供离线回退**，网络失败直接提示加载失败。
不再内置 `data/atlases` 副本，`pnpm build:mobile-data` 仅作管道占位。

```bash
# apps/mobile/.env.local（CI 用 Secrets）
EXPO_PUBLIC_DATA_BASE_URL=https://atlas.openapp.asia/data/atlases
EXPO_PUBLIC_PRIVACY_URL=https://atlas.openapp.asia/privacy
```

- 每次打开专题都需要联网；断网时无法浏览。
- 不在本机缓存专题文本、封面或地图瓦片；仅保存语言、底图、地图视角偏好。
- 生产必须 HTTPS；Android 的 `usesCleartextTraffic` 仅用于开发。
- iOS 真机/IPA 仍需 Apple Developer 账号。

## 5. 桌面端配置

桌面端不内置数据，构建不拷贝 `apps/web/dist/data`；运行时通过 Tauri HTTP 插件读取
`https://atlas.openapp.asia/data/atlases`（capability 只允许该域名），需要保持网络连接。
断网时专题页显示加载失败与重试，不提供离线浏览。

## 6. 网页版离线策略

网页版不注册 Service Worker，不使用 PWA 缓存，也不缓存专题数据或图片；断网时无法浏览。
`apps/web/public/sw.js` 仅是清理旧版 PWA 缓存的 kill switch，不提供任何离线能力。

---

## 7. 常见问题

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 打开旧 `*.tmp.now` 显示「应用配置错误」 | 旧别名指向匿名空部署 | 使用新的 production URL |
| 页面要求 Vercel 登录 | Deployment Protection / SSO | `vercel project protection disable --sso` |
| 中国大陆无法解析 `*.vercel.app` | DNS 污染/网络限制 | 绑定自定义域名，或使用 Cloudflare Pages / VPN |
| 构建报 100MB 文件限制 | 上传了 APK/原生目录 | 保留 `.vercelignore`（已排除 apps/mobile、docs、dist、APK） |

## 8. 校验清单

- [ ] `/data/atlases/index.json` 返回 200，包含两个专题。
- [ ] 首页显示两张卡片。
- [ ] `/search` 可跨专题搜索。
- [ ] `/privacy` 可访问。
- [ ] 高德 Key 未出现在仓库；仅平台环境变量。
- [ ] 移动端能读取部署域名数据。
- [ ] `Cache-Control` 对 `/data/*` 生效。
