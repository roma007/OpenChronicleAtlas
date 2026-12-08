# atlas-api

会员、权益与媒体签名的轻量服务。当前先实现可本地跑通的最小闭环：

- 账号（开发期手机号登录）与会话；
- 会员期限与 feature 权益（目前 `voice`）；
- 讲解段读取与会员校验；
- 本地媒体短时签名 URL（支持 Range，后续可替换为 OSS 签名）。

## 本地运行

```bash
cp services/atlas-api/.env.example services/atlas-api/.env
pnpm --filter @atlas/api dev
```

默认监听 `http://127.0.0.1:8090`。

## 开发测试

```bash
# 登录（仅 DEV_LOGIN_ENABLED=1 时存在）
curl -s -X POST http://127.0.0.1:8090/api/v1/dev/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13800138000","deviceId":"dev-1","platform":"web"}'

# 后台发放一个月会员（仅开发期）
curl -s -X POST http://127.0.0.1:8090/api/v1/dev/grant \
  -H 'X-Admin-Token: dev-only-admin-token-change-me' \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13800138000","plan":"monthly"}'

# 取播放地址（免费段无需 token；会员段需要 Bearer）
curl -s -X POST http://127.0.0.1:8090/api/v1/playback \
  -H 'Content-Type: application/json' \
  -d '{"atlasId":"long-march","segmentId":"s01a"}'
```

## 接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/health` | 健康检查 |
| GET | `/api/v1/plans` | 计划与功能 |
| POST | `/api/v1/dev/login` | 开发期手机号登录 |
| POST | `/api/v1/dev/grant` | 开发期后台发会员 |
| GET | `/api/v1/me` | 当前用户与会员 |
| POST | `/api/v1/auth/logout` | 退出当前会话 |
| GET | `/api/v1/sessions` | 当前账号会话 |
| DELETE | `/api/v1/sessions/:id` | 踢掉指定会话 |
| POST | `/api/v1/playback` | 校验权益并签发媒体 URL |
| GET/HEAD | `/media/...` | 本地媒体，短时签名 |

## 生产注意

- `NODE_ENV=production` 时必须设置 `MEDIA_SECRET`、`ADMIN_TOKEN`；
- 生产关闭 `DEV_LOGIN_ENABLED`，接手机号/邮箱/微信/Apple 登录；
- `MEDIA_DIR` 后续切换为 OSS 私有桶，`/playback` 返回 OSS 签名 URL；
- `data/atlases/<id>/stories/<id>.json` 中的 `access: "members"` 与 `preview` 决定是否收费；
- 数据库目前为 SQLite（WAL），部署时挂载持久化目录并做备份。
