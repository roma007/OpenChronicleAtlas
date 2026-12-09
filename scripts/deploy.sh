#!/usr/bin/env bash
# Atlas Web 静态站发布 —— AGENTS.md 第 7 节的可执行版本
#
#   pnpm deploy              # 正式发布
#   pnpm deploy --dry-run    # 只打印将执行的动作
#   pnpm deploy --ack-open   # 已知 /srv/ops 有给 atlas 的请求，仍然发布
#   pnpm deploy --skip-checks# 跳过 typecheck/lint（不建议）
#
# 设计与红线见 AGENTS.md 第 6、7、8 节。改流程时：先改本脚本，再改那一节。
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

HOST="${OPS_SSH_HOST:-quizgo}"
# 正式入口（2026-11-24 起 https）。改域名时同步 AGENTS.md 第 6 节与 site.ts。
SITE="${ATLAS_SITE:-https://atlas.openapp.asia}"
DRY=0
ACK_OPEN=0
SKIP_CHECKS=0

for arg in "$@"; do
  case "$arg" in
    --dry-run)     DRY=1 ;;
    --ack-open)    ACK_OPEN=1 ;;
    --skip-checks) SKIP_CHECKS=1 ;;
    -h|--help)     sed -n '2,12p' "$0"; exit 0 ;;
    *) echo "未知参数：$arg" >&2; exit 2 ;;
  esac
done

run() {
  if [ "$DRY" = 1 ]; then
    printf '[dry-run] %s\n' "$*"
  else
    eval "$@"
  fi
}

fail() {
  echo "❌ $*" >&2
  exit 2
}

echo "== 0. 工作区 =="
if [ -n "$(git status --porcelain)" ]; then
  git status --porcelain | sed 's/^/  /' >&2
  fail "工作区不干净。发布必须对应一个 commit：About 页的版本来自构建那一刻的 package.json。"
fi
echo "  ✅ 干净，HEAD=$(git rev-parse --short HEAD)  version=$(node -p "require('./package.json').version")"

echo
echo "== 1. /srv/ops 待办 =="
inbox="$(ssh -o BatchMode=yes -o ConnectTimeout=5 "$HOST" "/srv/ops/bin/inbox.sh atlas" 2>/dev/null || true)"
if [ -z "$inbox" ]; then
  echo "  （连不上 ${HOST}，跳过）"
else
  printf '%s\n' "$inbox" | sed 's/^/  /'
  if printf '%s' "$inbox" | grep -q '⬜'; then
    if [ "$ACK_OPEN" = 1 ]; then
      echo "  ↷ 已用 --ack-open 放行（请确认这些请求与本次发布无关）"
    else
      fail "有发给 atlas 的未处理请求。处理完再发布，或确认无关后加 --ack-open。"
    fi
  fi
fi

echo
echo "== 2. 共享面漂移 =="
status="$(ssh -o BatchMode=yes -o ConnectTimeout=5 "$HOST" "/srv/ops/bin/status.sh" 2>/dev/null || true)"
if [ -z "$status" ]; then
  echo "  （连不上 ${HOST}，跳过）"
else
  printf '%s\n' "$status" | sed -n '/漂移检测/,/待处理请求/p' | sed '$d' | sed 's/^/  /'
  if printf '%s' "$status" | grep -q '⚠️'; then
    fail "存在漂移告警。先弄清谁改了服务器（看 /srv/ops/journal），再发布。"
  fi
fi

if [ "$SKIP_CHECKS" = 0 ]; then
  echo
  echo "== 3. 前置检查 =="
  run pnpm -s check:versions
  run pnpm -s build:mobile-data --check
  run pnpm -s validate:data
  run pnpm -s check:heads
  # 讲解对齐审计：只提示，不阻塞。长段的线性时钟还有已登记的例外（见 docs/research 的“不可表现项登记”）。
  if [ "$DRY" = 1 ]; then
    echo "[dry-run] pnpm -s check:story"
  else
    echo "  -- 讲解对齐（只提示） --"
    pnpm -s check:story 2>&1 | sed -n '3,12p' | sed 's/^/  /' || true
  fi
fi

echo
echo "== 4. 构建 =="
run pnpm -s build
run pnpm -s --filter @atlas/api build
if [ "$DRY" = 0 ]; then
  # build:search-index 会重写 generatedAt 与 dataVersion，属于构建副产物，还原成提交里的版本
  git checkout -- data/atlases/search-index.json data/atlases/index.json 2>/dev/null || true
fi

echo
echo "== 5. 回滚点 =="
run "ssh -o BatchMode=yes $HOST 'sudo rm -rf /srv/atlas.prev && sudo cp -a /srv/atlas /srv/atlas.prev && test -f /srv/atlas.prev/index.html && echo \"  回滚点 OK\"'"

echo
echo "== 6. 同步 =="
run "rsync -az --delete apps/web/dist/ $HOST:/srv/atlas/"
# atlas-api 依赖 @apple/app-store-server-library：先 deploy 成自包含 node_modules，
# 再连同 dist/certs 一起同步；保留服务器上的 .env 和 data。
if [ "$DRY" = 0 ]; then
  API_STAGE="$(mktemp -d "${TMPDIR:-/tmp}/atlas-api.XXXXXX")"
  pnpm -s --filter @atlas/api deploy --legacy --prod "$API_STAGE" >/dev/null
  rsync -az services/atlas-api/dist/ "$API_STAGE/dist/"
  # certs/AuthKey_*.p8 是只在服务器上的 Apple 私钥，不能被仓库产物覆盖删除
  rsync -az --delete --exclude=.env --exclude=data --exclude=node --exclude='certs/AuthKey_*.p8' "$API_STAGE/" "$HOST:/srv/atlas-api/"
  rm -rf "$API_STAGE"
else
  echo "  [dry-run] atlas-api: pnpm deploy --legacy --prod + rsync dist/certs/node_modules"
fi
run "ssh -o BatchMode=yes $HOST 'sudo systemctl restart atlas-api && sleep 1 && curl -fsS http://127.0.0.1:8090/api/health >/dev/null && echo \"  atlas-api OK\"'"

echo
echo "== 7. 自检 =="
if [ "$DRY" = 1 ]; then
  echo "  [dry-run] 跳过"
else
  ok=1
  # 2026-11-24 起正式入口走 https（备案通过、TLS 上线）。tailnet 的 8081 只作排障，
  # 不作发布判据：它不校验证书、也不是用户看到的那个站。
  for path in "/" "/search" "/atlas/three-kingdoms" "/membership"; do
    code="$(curl -s -o /dev/null -w '%{http_code}' "$SITE$path" || echo 000)"
    printf '  %-24s %s\n' "$path" "$code"
    [ "$code" = "200" ] || ok=0
  done
  cc="$(curl -sI "$SITE/sw.js" | grep -i '^cache-control' | tr -d '\r' || true)"
  printf '  %-24s %s\n' "/sw.js" "${cc:-<无>}"
  printf '%s' "$cc" | grep -qi 'no-cache' || ok=0
  # http 必须 301 到 https，否则搜索外链与老用户会停在明文
  rc="$(curl -s -o /dev/null -w '%{http_code}' "http://atlas.openapp.asia/" || echo 000)"
  printf '  %-24s %s\n' "http→https" "$rc"
  [ "$rc" = "301" ] || ok=0
  # 备案号必须在页脚可见（合规项，漏了会被通报）
  icp="$(curl -s "$SITE/" | grep -c '粤ICP备2026058093号-2' || true)"
  printf '  %-24s %s\n' "ICP 备案号" "$([ "${icp:-0}" -gt 0 ] && echo 可见 || echo 缺失)"
  [ "${icp:-0}" -gt 0 ] || ok=0
  # 会员 API 只监听本机 8090；公网 /api 由 nginx 反代（见 /srv/ops requests）
  api_code="$(ssh -o BatchMode=yes "$HOST" "curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8090/api/health" || echo 000)"
  printf '  %-24s %s\n' "/api/health (local)" "$api_code"
  [ "$api_code" = "200" ] || ok=0
  [ "$ok" = 1 ] || fail "自检未通过。回滚：ssh $HOST 'sudo rsync -a --delete /srv/atlas.prev/ /srv/atlas/'"
fi

echo
echo "== 8. 登记 =="
if [ "$DRY" = 1 ]; then
  echo "  [dry-run] 跳过"
else
  INDEX_MD5="$(python3 -c "import hashlib;print(hashlib.md5(open('apps/web/dist/index.html','rb').read()).hexdigest())")"
  EVENTS="$(python3 -c "import json;print(len(json.load(open('apps/web/dist/data/atlases/search-index.json'))['entries']))" 2>/dev/null ||
            python3 -c "import json;print(len(json.load(open('data/atlases/search-index.json'))['entries']))")"
  VERSION="$(node -p "require('./package.json').version")"
  DATA_VERSION="$(node -p "require('./data/atlases/index.json').dataVersion || ''")"
  COMMIT="$(git rev-parse HEAD)"
  NOW="$(date '+%Y-%m-%dT%H:%M:%S%z')"

  ssh -o BatchMode=yes "$HOST" "cat > /srv/ops/state/atlas.json" <<JSON
{
  "project": "atlas",
  "updatedAt": "$NOW",
  "updatedBy": "atlas-ai",
  "release": { "version": "$VERSION", "commit": "$COMMIT", "dataVersion": "$DATA_VERSION" },
  "verify": { "indexMd5": "$INDEX_MD5", "events": $EVENTS }
}
JSON
  ssh -o BatchMode=yes "$HOST" "echo '$NOW [atlas]  deploy  | atlas $VERSION ($DATA_VERSION) -> /srv/atlas | $EVENTS events | self-check ok' >> /srv/ops/journal/\$(date +%Y-%m).log"
  echo "  已登记 state/atlas.json（$VERSION / $DATA_VERSION / $EVENTS events）并写入 journal"
fi

echo
echo "== 9. 收尾校验 =="
if [ "$DRY" = 1 ]; then
  echo "  [dry-run] 跳过"
else
  status2="$(ssh -o BatchMode=yes -o ConnectTimeout=5 "$HOST" "/srv/ops/bin/status.sh" 2>/dev/null || true)"
  printf '%s\n' "$status2" | sed -n '/漂移检测/,/待处理请求/p' | sed '$d' | sed 's/^/  /'
  if printf '%s' "$status2" | grep -q '⚠️'; then
    fail "登记后仍有漂移，请检查 state/atlas.json 是否与实际一致。"
  fi
fi

echo
if [ "$DRY" = 1 ]; then
  echo "✅ 演练完成：未构建、未备份、未同步、未登记"
else
  echo "✅ 发布完成：$(node -p "require('./package.json').version")"
fi
