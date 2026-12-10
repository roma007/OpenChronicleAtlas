import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import path from 'node:path';
import { URL, fileURLToPath } from 'node:url';
import { config, assertProductionSecrets } from './config.js';
import {
  applyHuaweiPurchase,
  applyStoreMembership,
  consumeLinkCode,
  consumeLinkCodeForLogin,
  createLinkCode,
  createSession,
  deleteUserAccount,
  findSession,
  findUserById,
  getMembershipSnapshot,
  getOrCreateUserByAppleSub,
  getOrCreateUserByHuaweiOpenId,
  getOrCreateUserByPhone,
  grantMembership,
  listSessions,
  mergeUsers,
  openDatabase,
  recordAppleTransaction,
  revokeAllSessions,
  revokeSession,
  type MembershipPlan,
  type SessionContext,
} from './db.js';
import { applePlanForProduct, isoFromAppleMs, verifyAppleTransaction } from './apple.js';
import { verifyAppleIdentityToken } from './apple-auth.js';
import { handleAppleNotification, verifyAppleNotification } from './apple-notifications.js';
import { exchangeAppleWebCode } from './apple-web.js';
import { verifyHuaweiAccessToken } from './huawei-auth.js';
import { verifyHuaweiPurchase } from './huawei.js';
import { handleHuaweiNotification, huaweiNotifyAuthorized } from './huawei-notify.js';
import { createMediaUrl, serveMedia } from './media.js';
import { getStorySegmentAccess } from './story-access.js';

const MAX_BODY_BYTES = 1024 * 1024;

interface JsonBody {
  [key: string]: unknown;
}

function json(res: ServerResponse, status: number, body: unknown): void {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(text);
}

function fail(res: ServerResponse, status: number, code: string, message: string): void {
  json(res, status, { error: { code, message } });
}

function cors(req: IncomingMessage, res: ServerResponse): boolean {
  const origin = req.headers.origin;
  if (origin && config.corsOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Authorization, Content-Type, X-Admin-Token, X-Device-Id, X-Platform',
  );
  res.setHeader('Access-Control-Max-Age', '86400');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return true;
  }
  return false;
}

async function readJson(req: IncomingMessage): Promise<JsonBody> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > MAX_BODY_BYTES) throw new Error('请求体过大');
    chunks.push(buffer);
  }
  if (size === 0) return {};
  const text = Buffer.concat(chunks).toString('utf8');
  const parsed: unknown = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('请求体必须是 JSON 对象');
  }
  return parsed as JsonBody;
}

function stringField(body: JsonBody, key: string): string {
  const value = body[key];
  if (typeof value !== 'string' || !value.trim()) throw new Error(`缺少 ${key}`);
  return value.trim();
}

function optionalString(body: JsonBody, key: string): string | null {
  const value = body[key];
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function bearer(req: IncomingMessage): string | null {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

function requireSession(req: IncomingMessage, res: ServerResponse): SessionContext | null {
  const token = bearer(req);
  if (!token) {
    fail(res, 401, 'UNAUTHORIZED', '请先登录');
    return null;
  }
  const session = findSession(token);
  if (!session) {
    fail(res, 401, 'UNAUTHORIZED', '登录已过期');
    return null;
  }
  return session;
}

function requireAdmin(req: IncomingMessage, res: ServerResponse): boolean {
  const token = req.headers['x-admin-token'];
  if (typeof token !== 'string' || token !== config.adminToken) {
    fail(res, 403, 'FORBIDDEN', '需要管理员令牌');
    return false;
  }
  return true;
}

function publicUser(user: SessionContext['user']) {
  return {
    id: user.id,
    phoneMasked: user.phone ? `${user.phone.slice(0, 3)}****${user.phone.slice(-4)}` : null,
    email: user.email,
    displayName: user.display_name,
    createdAt: user.created_at,
  };
}

function mePayload(user: SessionContext['user']) {
  return {
    user: publicUser(user),
    membership: getMembershipSnapshot(user.id),
    serverNow: new Date().toISOString(),
  };
}

function parsePlan(value: unknown): MembershipPlan {
  if (value === 'monthly' || value === 'yearly') return value;
  throw new Error('plan 必须是 monthly 或 yearly');
}

async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (cors(req, res)) return;

  const url = new URL(req.url ?? '/', config.publicBaseUrl);
  const pathname = decodeURIComponent(url.pathname);

  if (req.method === 'GET' && pathname === '/api/health') {
    json(res, 200, {
      ok: true,
      service: 'atlas-api',
      time: new Date().toISOString(),
      media: 'local',
    });
    return;
  }

  if (req.method === 'GET' && pathname === '/api/v1/plans') {
    json(res, 200, {
      plans: [
        { id: 'monthly', durationDays: 30, features: ['voice'] },
        { id: 'yearly', durationDays: 365, features: ['voice'] },
      ],
      currentFeatures: ['voice'],
    });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/v1/link/code') {
    // 已登录设备生成一次性绑定码（10 分钟），供另一平台账号并入
    const session = requireSession(req, res);
    if (!session) return;
    const { code, expiresAt } = createLinkCode(session.user.id);
    json(res, 200, { code, expiresAt });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/v1/link/login') {
    // 网页/新设备：拿手机生成的绑定码直接换会话（无需已登录）
    const body = await readJson(req);
    const code = stringField(body, 'code');
    const userId = consumeLinkCodeForLogin(code);
    const user = findUserById(userId);
    if (!user) {
      fail(res, 404, 'NOT_FOUND', '账号不存在');
      return;
    }
    const session = createSession(
      user.id,
      optionalString(body, 'deviceId'),
      optionalString(body, 'platform') ?? 'web',
    );
    json(res, 200, {
      token: session.token,
      expiresAt: session.expiresAt,
      ...mePayload(user),
    });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/v1/link/consume') {
    // 输入绑定码：把当前账号并入生成方，当前会话自动跟过去
    const session = requireSession(req, res);
    if (!session) return;
    const body = await readJson(req);
    const code = stringField(body, 'code');
    const targetId = consumeLinkCode(code, session.user.id);
    const merged = mergeUsers(session.user.id, targetId);
    json(res, 200, mePayload(merged));
    return;
  }

  if (req.method === 'POST' && pathname === '/api/v1/auth/apple') {
    const body = await readJson(req);
    const identityToken = stringField(body, 'identityToken');
    const identity = await verifyAppleIdentityToken(identityToken, optionalString(body, 'nonce'));
    const user = getOrCreateUserByAppleSub(
      identity.sub,
      identity.email,
      optionalString(body, 'displayName'),
    );
    const session = createSession(
      user.id,
      optionalString(body, 'deviceId'),
      optionalString(body, 'platform') ?? 'ios',
    );
    json(res, 200, {
      token: session.token,
      expiresAt: session.expiresAt,
      ...mePayload(user),
    });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/v1/auth/huawei') {
    // 安卓/华为：Account Kit 的 accessToken 交给华为校验，换 open_id 后建会话
    const body = await readJson(req);
    const accessToken = stringField(body, 'accessToken');
    const identity = await verifyHuaweiAccessToken(accessToken);
    const user = getOrCreateUserByHuaweiOpenId(
      identity.openId,
      optionalString(body, 'displayName') ?? identity.displayName,
      identity.email,
    );
    const session = createSession(
      user.id,
      optionalString(body, 'deviceId'),
      optionalString(body, 'platform') ?? 'android',
    );
    json(res, 200, {
      token: session.token,
      expiresAt: session.expiresAt,
      ...mePayload(user),
    });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/v1/auth/apple/web') {
    // 网页/桌面版：Apple JS popup 拿到的 authorization code 换成 id_token
    const body = await readJson(req);
    const code = stringField(body, 'code');
    const idToken = await exchangeAppleWebCode(code);
    const identity = await verifyAppleIdentityToken(idToken, null, config.appleWebClientId);
    const user = getOrCreateUserByAppleSub(identity.sub, identity.email, null);
    const session = createSession(
      user.id,
      optionalString(body, 'deviceId'),
      optionalString(body, 'platform') ?? 'web',
    );
    json(res, 200, {
      token: session.token,
      expiresAt: session.expiresAt,
      ...mePayload(user),
    });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/v1/dev/login') {
    if (!config.devLoginEnabled) {
      fail(res, 404, 'NOT_FOUND', '接口不存在');
      return;
    }
    const body = await readJson(req);
    const phone = stringField(body, 'phone');
    const user = getOrCreateUserByPhone(phone, optionalString(body, 'displayName') ?? undefined);
    const session = createSession(
      user.id,
      optionalString(body, 'deviceId'),
      optionalString(body, 'platform'),
    );
    json(res, 200, {
      token: session.token,
      expiresAt: session.expiresAt,
      ...mePayload(user),
    });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/v1/dev/grant') {
    if (!config.devLoginEnabled) {
      fail(res, 404, 'NOT_FOUND', '接口不存在');
      return;
    }
    if (!requireAdmin(req, res)) return;
    const body = await readJson(req);
    const phone = stringField(body, 'phone');
    const plan = parsePlan(body.plan);
    const user = getOrCreateUserByPhone(phone, optionalString(body, 'displayName') ?? undefined);
    const membership = grantMembership(user.id, plan, 'admin', optionalString(body, 'note') ?? undefined);
    const session = createSession(
      user.id,
      optionalString(body, 'deviceId'),
      optionalString(body, 'platform'),
    );
    json(res, 200, {
      token: session.token,
      expiresAt: session.expiresAt,
      user: publicUser(user),
      membership,
    });
    return;
  }

  if (req.method === 'GET' && pathname === '/api/v1/me') {
    const session = requireSession(req, res);
    if (!session) return;
    json(res, 200, mePayload(session.user));
    return;
  }

  if (req.method === 'DELETE' && pathname === '/api/v1/me') {
    const session = requireSession(req, res);
    if (!session) return;
    deleteUserAccount(session.user.id);
    json(res, 200, { deleted: true });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/v1/iap/huawei/notifications') {
    // 华为订单/订阅关键事件通知：URL 上带共享密钥，只允许「降级」（回收会员）
    if (!huaweiNotifyAuthorized(url.searchParams.get('token'))) {
      fail(res, 401, 'UNAUTHORIZED', '通知密钥不匹配');
      return;
    }
    const body = await readJson(req);
    const result = await handleHuaweiNotification(body);
    console.log('[huawei-notify]', JSON.stringify({ type: body.purchaseState, result }));
    json(res, 200, { ok: true, handled: result.handled });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/v1/iap/apple/notifications') {
    // App Store Server Notifications V2：Apple 主动推送续费/退款/取消
    const body = await readJson(req);
    const signedPayload = stringField(body, 'signedPayload');
    const notification = await verifyAppleNotification(signedPayload);
    const result = await handleAppleNotification(notification);
    json(res, 200, { ok: true, handled: result.handled });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/v1/iap/huawei/verify') {
    const session = requireSession(req, res);
    if (!session) return;
    const body = await readJson(req);
    const purchaseToken = stringField(body, 'purchaseToken');

    const verified = await verifyHuaweiPurchase(purchaseToken);
    const plan =
      verified.productId === config.huaweiYearlyProductId
        ? 'yearly'
        : verified.productId === config.huaweiMonthlyProductId
          ? 'monthly'
          : null;
    if (!plan) {
      fail(res, 400, 'UNKNOWN_PRODUCT', '未知的华为商品');
      return;
    }

    const result = applyHuaweiPurchase({
      userId: session.user.id,
      orderId: verified.orderId,
      purchaseToken,
      productId: verified.productId,
      plan,
      purchaseTime: verified.purchaseTime
        ? new Date(verified.purchaseTime).toISOString()
        : null,
      amount: verified.price === undefined ? null : String(verified.price),
      currency: verified.currency ?? null,
      raw: verified.raw,
    });

    json(res, 200, { ...mePayload(session.user), membership: result.membership });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/v1/iap/apple/verify') {
    const session = requireSession(req, res);
    if (!session) return;
    const body = await readJson(req);
    const signedTransaction = stringField(body, 'jws');

    const transaction = await verifyAppleTransaction(signedTransaction);
    const plan = applePlanForProduct(transaction.productId);
    if (!plan) {
      fail(res, 400, 'UNKNOWN_PRODUCT', '未知的 Apple 商品');
      return;
    }
    if (transaction.revocationDate) {
      fail(res, 403, 'REVOKED', '该交易已退款或撤销');
      return;
    }
    const expiresAt = isoFromAppleMs(transaction.expiresDate);
    if (!expiresAt) {
      fail(res, 400, 'NO_EXPIRY', '订阅交易缺少到期时间');
      return;
    }
    if (
      transaction.appAccountToken &&
      transaction.appAccountToken !== session.user.id
    ) {
      fail(res, 403, 'ACCOUNT_MISMATCH', '该购买属于其他账号');
      return;
    }

    const originalTransactionId =
      transaction.originalTransactionId ?? transaction.transactionId;
    if (!transaction.transactionId || !originalTransactionId) {
      fail(res, 400, 'BAD_TRANSACTION', '交易缺少 transactionId');
      return;
    }

    const membership = applyStoreMembership(
      session.user.id,
      plan,
      'apple',
      originalTransactionId,
      expiresAt,
      true,
    );
    recordAppleTransaction({
      userId: session.user.id,
      transactionId: transaction.transactionId,
      originalTransactionId,
      productId: transaction.productId ?? '',
      environment: transaction.environment ?? '',
      appAccountToken: transaction.appAccountToken ?? null,
      purchaseAt: isoFromAppleMs(transaction.purchaseDate),
      expiresAt,
      revocationAt: null,
      signedTransaction,
    });
    json(res, 200, {
      membership,
      transaction: {
        transactionId: transaction.transactionId,
        originalTransactionId,
        productId: transaction.productId,
        environment: transaction.environment,
        expiresAt,
      },
    });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/v1/auth/logout') {
    const session = requireSession(req, res);
    if (!session) return;
    revokeSession(session.sessionId);
    json(res, 200, { ok: true });
    return;
  }

  if (req.method === 'GET' && pathname === '/api/v1/sessions') {
    const session = requireSession(req, res);
    if (!session) return;
    json(res, 200, { sessions: listSessions(session.user.id) });
    return;
  }

  if (req.method === 'DELETE' && pathname.startsWith('/api/v1/sessions/')) {
    const session = requireSession(req, res);
    if (!session) return;
    const id = pathname.slice('/api/v1/sessions/'.length);
    if (!id) {
      fail(res, 400, 'BAD_REQUEST', '缺少会话 id');
      return;
    }
    revokeSession(id);
    json(res, 200, { ok: true });
    return;
  }

  if (req.method === 'DELETE' && pathname === '/api/v1/sessions') {
    const session = requireSession(req, res);
    if (!session) return;
    revokeAllSessions(session.user.id);
    json(res, 200, { ok: true });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/v1/playback') {
    const body = await readJson(req);
    const atlasId = stringField(body, 'atlasId');
    const segmentId = stringField(body, 'segmentId');
    const access = getStorySegmentAccess(atlasId, segmentId);
    if (!access) {
      fail(res, 404, 'NOT_FOUND', '讲解段不存在');
      return;
    }

    if (!access.free) {
      const session = requireSession(req, res);
      if (!session) return;
      const membership = getMembershipSnapshot(session.user.id);
      if (!membership.features.includes(access.requiredFeature)) {
        fail(res, 403, 'MEMBERSHIP_REQUIRED', '该段需要会员');
        return;
      }
    }

    json(res, 200, {
      url: createMediaUrl(access.atlasId, access.audio),
      expiresIn: config.mediaTokenTtlSeconds,
      free: access.free,
      requiredFeature: access.requiredFeature,
    });
    return;
  }

  if ((req.method === 'GET' || req.method === 'HEAD') && pathname.startsWith('/media/')) {
    const parts = pathname
      .slice('/media/'.length)
      .split('/')
      .filter(Boolean);
    const atlasId = parts.shift();
    const audio = parts.join('/');
    if (!atlasId || !audio) {
      fail(res, 400, 'BAD_REQUEST', '媒体路径不完整');
      return;
    }
    serveMedia(req, res, atlasId, audio, url.searchParams);
    return;
  }

  fail(res, 404, 'NOT_FOUND', '接口不存在');
}

export function createServer() {
  return http.createServer((req, res) => {
    void handle(req, res).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : '服务器错误';
      if (!res.headersSent) {
        fail(res, 400, 'BAD_REQUEST', message);
      } else {
        res.destroy();
      }
    });
  });
}

export function startServer(): ReturnType<typeof createServer> {
  assertProductionSecrets();
  openDatabase();
  const server = createServer();
  server.listen(config.port, config.host, () => {
    console.log(
      `[atlas-api] listening on http://${config.host}:${config.port} (${config.nodeEnv})`,
    );
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
  return server;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  startServer();
}
