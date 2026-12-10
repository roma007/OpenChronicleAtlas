import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const serviceRoot = path.resolve(here, '..');
const repoRoot = path.resolve(serviceRoot, '../..');

function env(name: string, fallback: string): string {
  const value = process.env[name];
  return value && value.trim() ? value.trim() : fallback;
}

function envInt(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? Math.trunc(value) : fallback;
}

function envBool(name: string, fallback: boolean): boolean {
  const value = process.env[name];
  if (value === undefined) return fallback;
  return value === '1' || value.toLowerCase() === 'true';
}

const nodeEnv = env('NODE_ENV', 'development');

export const config = {
  nodeEnv,
  host: env('HOST', '127.0.0.1'),
  port: envInt('PORT', 8090),
  publicBaseUrl: env('PUBLIC_BASE_URL', 'http://127.0.0.1:8090').replace(/\/+$/, ''),
  dbPath: path.resolve(env('DB_PATH', path.join(serviceRoot, '.data', 'atlas.sqlite'))),
  dataDir: path.resolve(env('DATA_DIR', path.join(repoRoot, 'data', 'atlases'))),
  mediaDir: path.resolve(env('MEDIA_DIR', path.join(repoRoot, 'data', 'atlases'))),
  sessionTtlDays: envInt('SESSION_TTL_DAYS', 90),
  mediaTokenTtlSeconds: envInt('MEDIA_TOKEN_TTL_SECONDS', 600),
  mediaSecret: env('MEDIA_SECRET', 'dev-only-media-secret-change-me'),
  adminToken: env('ADMIN_TOKEN', 'dev-only-admin-token-change-me'),
  devLoginEnabled: envBool('DEV_LOGIN_ENABLED', nodeEnv !== 'production'),
  appleBundleId: env('APPLE_BUNDLE_ID', 'com.openchronicle.atlas'),
  appleAppId: envInt('APPLE_APP_ID', 6_833_958_182),
  appleRootCertDir: path.resolve(
    env('APPLE_ROOT_CERT_DIR', path.join(serviceRoot, 'certs')),
  ),
  appleOnlineChecks: envBool('APPLE_ONLINE_CHECKS', nodeEnv === 'production'),
  appleMonthlyProductId: env(
    'APPLE_MONTHLY_PRODUCT_ID',
    'com.openchronicle.atlas.member.monthly',
  ),
  appleYearlyProductId: env(
    'APPLE_YEARLY_PRODUCT_ID',
    'com.openchronicle.atlas.member.yearly',
  ),
  /** 华为 IAP：消耗型商品 + 服务端按天累加（华为自动续期订阅需联运商务，个人开发者不可用） */
  huaweiAppId: env('HUAWEI_APP_ID', ''),
  huaweiClientId: env('HUAWEI_CLIENT_ID', ''),
  huaweiClientSecret: env('HUAWEI_CLIENT_SECRET', ''),
  huaweiIapPublicKey: env('HUAWEI_IAP_PUBLIC_KEY', ''),
  huaweiMonthlyProductId: env(
    'HUAWEI_PRODUCT_MONTHLY',
    'com.openchronicle.atlas.member.monthly',
  ),
  huaweiYearlyProductId: env('HUAWEI_PRODUCT_YEARLY', 'com.openchronicle.atlas.member.yearly'),
  /** 华为订单/订阅关键事件通知：URL 上的共享密钥（华为不签名时用于鉴权） */
  huaweiNotifySecret: env('HUAWEI_NOTIFY_SECRET', ''),

  /** 网页版 Sign in with Apple：Service ID 的 Primary App ID 必须是 com.openchronicle.atlas */
  appleWebClientId: env('APPLE_WEB_CLIENT_ID', 'com.openchronicle.atlas.web'),
  appleWebTeamId: env('APPLE_WEB_TEAM_ID', 'R2TCRBA6NZ'),
  appleWebKeyId: env('APPLE_WEB_KEY_ID', ''),
  appleWebKeyPath: path.resolve(env('APPLE_WEB_KEY_PATH', path.join(serviceRoot, 'certs', 'AuthKey.p8'))),
  corsOrigins: env(
    'CORS_ORIGINS',
    'http://127.0.0.1:5180,http://localhost:5180,https://atlas.openapp.asia,tauri://localhost',
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
} as const;

export function assertProductionSecrets(): void {
  if (config.nodeEnv !== 'production') return;
  if (config.mediaSecret === 'dev-only-media-secret-change-me') {
    throw new Error('生产环境必须设置 MEDIA_SECRET');
  }
  if (config.adminToken === 'dev-only-admin-token-change-me') {
    throw new Error('生产环境必须设置 ADMIN_TOKEN');
  }
}
