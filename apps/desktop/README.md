# 史迹时空 桌面端

macOS / Windows 桌面端，使用 [Tauri 2](https://v2.tauri.app/) 复用 `apps/web` 的构建产物。

## 开发

```bash
pnpm install
pnpm --filter @atlas/desktop dev
```

`dev` 会启动 Vite（`apps/web`）并打开 Tauri 窗口。

## 构建

```bash
# 当前平台
pnpm --filter @atlas/desktop bundle

# 仅 macOS（需在 macOS 上执行）
pnpm --filter @atlas/desktop bundle:mac

# 仅 Windows（需在 Windows 上执行）
pnpm --filter @atlas/desktop bundle:win
```

产物位于 `src-tauri/target/release/bundle/`：

- macOS：`macos/史迹时空.app`、`dmg/史迹时空_*.dmg`
- Windows：`nsis/史迹时空_*_x64-setup.exe`（NSIS 支持中文；WiX MSI 在中文 productName 下会触发代码页错误）

## 图标

```bash
pnpm --filter @atlas/desktop icon
```

图标源为 `apps/mobile/assets/icon.png`（1024×1024）。

## 商店

- Apple / 华为 / 微软的提交步骤见 [`docs/guides/store-submission.md`](../../docs/guides/store-submission.md)；
- macOS 已启用 App Sandbox 与出网权限，供 Mac App Store 使用；
- Windows 商店暂无 Partner Center 账号，先产出 NSIS `.exe`；Partner Center 支持 Win32 EXE 提交。

## 注意

- 桌面端优先读取 `VITE_AMAP_DESKTOP_KEY` / `VITE_AMAP_DESKTOP_SECURITY_CODE`，未配置时回退 `VITE_AMAP_KEY`；
- 上线前需在高德控制台确认桌面 Key 的来源限制与商用许可；
- **不内置专题数据**：运行时通过 Tauri HTTP 插件从 `https://atlas.openapp.asia/data/atlases` 加载，需要联网；桌面构建不拷贝 `apps/web/dist/data`；
- 桌面构建使用 HashRouter，不注册 Service Worker（Web 端同样不提供离线缓存）；
- 不包含自动更新与遥测。
