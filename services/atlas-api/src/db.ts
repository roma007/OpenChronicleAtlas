import { createHash, randomBytes, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';

/** 与 packages/shared/src/membership.ts 保持一致；服务端只下发当前启用的收费功能。 */
const MEMBERSHIP_FEATURES = ['voice'] as const;
export type MembershipPlan = 'monthly' | 'yearly';

const PLAN_DAYS: Record<MembershipPlan, number> = {
  monthly: 30,
  yearly: 365,
};

export interface UserRow {
  id: string;
  phone: string | null;
  email: string | null;
  display_name: string | null;
  apple_sub: string | null;
  huawei_sub: string | null;
  created_at: string;
  deleted_at: string | null;
}

export interface MembershipSnapshot {
  status: 'active' | 'grace' | 'expired' | 'none';
  plan?: MembershipPlan;
  startsAt?: string;
  expiresAt?: string;
  autoRenew?: boolean;
  features: readonly string[];
}

export interface SessionContext {
  user: UserRow;
  sessionId: string;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  phone TEXT UNIQUE,
  email TEXT UNIQUE,
  display_name TEXT,
  apple_sub TEXT,
  huawei_sub TEXT,
  created_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id TEXT,
  platform TEXT,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  last_seen TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS memberships (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan TEXT NOT NULL CHECK (plan IN ('monthly', 'yearly')),
  source TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'grace', 'expired', 'revoked')),
  starts_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  auto_renew INTEGER NOT NULL DEFAULT 0,
  external_id TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS memberships_user_expiry
  ON memberships(user_id, expires_at DESC);

CREATE INDEX IF NOT EXISTS sessions_user
  ON sessions(user_id);

CREATE TABLE IF NOT EXISTS apple_transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  transaction_id TEXT NOT NULL UNIQUE,
  original_transaction_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  environment TEXT NOT NULL,
  app_account_token TEXT,
  purchase_at TEXT,
  expires_at TEXT,
  revocation_at TEXT,
  signed_transaction TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS apple_transactions_user
  ON apple_transactions(user_id);

CREATE INDEX IF NOT EXISTS apple_transactions_original
  ON apple_transactions(original_transaction_id);

-- App Store Server Notifications V2 幂等记录
CREATE TABLE IF NOT EXISTS apple_notifications (
  uuid TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  subtype TEXT,
  original_transaction_id TEXT,
  received_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS huawei_transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  order_id TEXT NOT NULL UNIQUE,
  product_id TEXT NOT NULL,
  purchase_token TEXT,
  purchase_time TEXT,
  amount TEXT,
  currency TEXT,
  raw TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS huawei_transactions_user
  ON huawei_transactions(user_id);

-- 跨端账号绑定码：一端生成，另一端输入后把「输入方」并入「生成方」
CREATE TABLE IF NOT EXISTS link_codes (
  code TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  consumed_by TEXT
);
`;

let database: DatabaseSync | null = null;

export function openDatabase(): DatabaseSync {
  if (database) return database;
  fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
  const db = new DatabaseSync(config.dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  migrate(db);
  database = db;
  return db;
}

/**
 * 轻量迁移：`CREATE TABLE IF NOT EXISTS` 不会给已存在的表补列，
 * 所以新增字段要单独判断一次。只做加法，不改已有数据。
 */
function migrate(db: DatabaseSync): void {
  const columns = db.prepare('PRAGMA table_info(users)').all() as { name: string }[];
  if (!columns.some((column) => column.name === 'apple_sub')) {
    db.exec('ALTER TABLE users ADD COLUMN apple_sub TEXT');
  }
  db.exec(
    'CREATE UNIQUE INDEX IF NOT EXISTS users_apple_sub ON users(apple_sub) WHERE apple_sub IS NOT NULL',
  );
  if (!columns.some((column) => column.name === 'huawei_sub')) {
    db.exec('ALTER TABLE users ADD COLUMN huawei_sub TEXT');
  }
  db.exec(
    'CREATE UNIQUE INDEX IF NOT EXISTS users_huawei_sub ON users(huawei_sub) WHERE huawei_sub IS NOT NULL',
  );
  const txColumns = db.prepare('PRAGMA table_info(huawei_transactions)').all() as {
    name: string;
  }[];
  if (!txColumns.some((column) => column.name === 'purchase_token')) {
    db.exec('ALTER TABLE huawei_transactions ADD COLUMN purchase_token TEXT');
  }
  db.exec(
    'CREATE INDEX IF NOT EXISTS huawei_transactions_token ON huawei_transactions(purchase_token)',
  );
}

export function closeDatabase(): void {
  database?.close();
  database = null;
}

function nowIso(): string {
  return new Date().toISOString();
}

function addDaysIso(base: Date, days: number): string {
  return new Date(base.getTime() + days * 86_400_000).toISOString();
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function newToken(): string {
  return randomBytes(32).toString('hex');
}

export function normalizePhone(value: string): string {
  const digits = value.replace(/[^\d+]/g, '');
  if (!digits) throw new Error('手机号为空');
  return digits.startsWith('+') ? digits : `+86${digits}`;
}

export function getOrCreateUserByPhone(phoneInput: string, displayName?: string): UserRow {
  const db = openDatabase();
  const phone = normalizePhone(phoneInput);
  const existing = db
    .prepare('SELECT * FROM users WHERE phone = ? AND deleted_at IS NULL')
    .get(phone) as UserRow | undefined;
  if (existing) return existing;

  const now = nowIso();
  const user: UserRow = {
    id: randomUUID(),
    phone,
    email: null,
    display_name: displayName ?? null,
    apple_sub: null,
    huawei_sub: null,
    created_at: now,
    deleted_at: null,
  };
  db.prepare(
    'INSERT INTO users (id, phone, email, display_name, created_at, deleted_at) VALUES (?, ?, ?, ?, ?, NULL)',
  ).run(user.id, user.phone, user.email, user.display_name, user.created_at);
  return user;
}

/** 华为帐号登录：以 open_id 作为稳定主键。 */
export function getOrCreateUserByHuaweiOpenId(
  openId: string,
  displayName?: string | null,
  email?: string | null,
): UserRow {
  const db = openDatabase();
  const linked = db
    .prepare('SELECT * FROM users WHERE huawei_sub = ? AND deleted_at IS NULL')
    .get(openId) as UserRow | undefined;
  if (linked) return linked;

  const user: UserRow = {
    id: randomUUID(),
    phone: null,
    email: email ?? null,
    display_name: displayName ?? null,
    apple_sub: null,
    huawei_sub: openId,
    created_at: nowIso(),
    deleted_at: null,
  };
  db.prepare(
    `INSERT INTO users (id, phone, email, display_name, apple_sub, huawei_sub, created_at, deleted_at)
     VALUES (?, ?, ?, ?, NULL, ?, ?, NULL)`,
  ).run(user.id, user.phone, user.email, user.display_name, user.huawei_sub, user.created_at);
  return user;
}

/**
 * Sign in with Apple 登录：以 Apple `sub` 作为稳定主键。
 * Apple 已验证邮箱时，若该邮箱已有账号则直接绑定到同一用户，避免同一个人出现两个会员账号。
 */
export function getOrCreateUserByAppleSub(
  appleSub: string,
  email: string | null,
  displayName?: string | null,
): UserRow {
  const db = openDatabase();
  const linked = db
    .prepare('SELECT * FROM users WHERE apple_sub = ? AND deleted_at IS NULL')
    .get(appleSub) as UserRow | undefined;
  if (linked) return linked;

  const byEmail = email
    ? (db
        .prepare('SELECT * FROM users WHERE email = ? AND deleted_at IS NULL')
        .get(email) as UserRow | undefined)
    : undefined;
  if (byEmail) {
    db.prepare('UPDATE users SET apple_sub = ? WHERE id = ?').run(appleSub, byEmail.id);
    return { ...byEmail, apple_sub: appleSub };
  }

  const user: UserRow = {
    id: randomUUID(),
    phone: null,
    email,
    display_name: displayName ?? null,
    apple_sub: appleSub,
    huawei_sub: null,
    created_at: nowIso(),
    deleted_at: null,
  };
  db.prepare(
    `INSERT INTO users (id, phone, email, display_name, apple_sub, huawei_sub, created_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, NULL)`,
  ).run(
    user.id,
    user.phone,
    user.email,
    user.display_name,
    user.apple_sub,
    user.huawei_sub,
    user.created_at,
  );
  return user;
}

/**
 * 跨端账号绑定码：已登录设备生成，另一台设备输入后把「输入方」并入「生成方」。
 * 目的：iPhone 上买的会员，在华为/安卓账号登录后并入同一人，不必重复购买。
 */
const LINK_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomLinkCode(): string {
  const bytes = randomBytes(8);
  let code = '';
  for (const byte of bytes) code += LINK_CODE_ALPHABET[byte % LINK_CODE_ALPHABET.length];
  return code;
}

export function createLinkCode(
  userId: string,
  ttlMinutes = 10,
): { code: string; expiresAt: string } {
  const db = openDatabase();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlMinutes * 60_000).toISOString();
  // 清理过期码，避免表膨胀
  db.prepare('DELETE FROM link_codes WHERE expires_at < ?').run(now.toISOString());

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = randomLinkCode();
    try {
      db.prepare(
        'INSERT INTO link_codes (code, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)',
      ).run(code, userId, now.toISOString(), expiresAt);
      return { code, expiresAt };
    } catch {
      // code 冲突，重试
    }
  }
  throw new Error('绑定码生成失败，请重试');
}

/** 把 source 账号并入 target：会员、交易、会话转移，身份字段补全，然后删除 source。 */
export function mergeUsers(sourceId: string, targetId: string): UserRow {
  if (sourceId === targetId) throw new Error('不能绑定到本机账号');
  const db = openDatabase();
  const source = db
    .prepare('SELECT * FROM users WHERE id = ? AND deleted_at IS NULL')
    .get(sourceId) as UserRow | undefined;
  const target = db
    .prepare('SELECT * FROM users WHERE id = ? AND deleted_at IS NULL')
    .get(targetId) as UserRow | undefined;
  if (!source) throw new Error('当前账号不存在');
  if (!target) throw new Error('目标账号不存在');

  db.exec('BEGIN');
  try {
    db.prepare('UPDATE memberships SET user_id = ? WHERE user_id = ?').run(targetId, sourceId);
    db.prepare('UPDATE apple_transactions SET user_id = ? WHERE user_id = ?').run(
      targetId,
      sourceId,
    );
    db.prepare('UPDATE huawei_transactions SET user_id = ? WHERE user_id = ?').run(
      targetId,
      sourceId,
    );
    db.prepare('UPDATE sessions SET user_id = ? WHERE user_id = ?').run(targetId, sourceId);

    const patch: Record<string, string> = {};
    if (!target.email && source.email) patch.email = source.email;
    if (!target.phone && source.phone) patch.phone = source.phone;
    if (!target.apple_sub && source.apple_sub) patch.apple_sub = source.apple_sub;
    if (!target.huawei_sub && source.huawei_sub) patch.huawei_sub = source.huawei_sub;
    if (!target.display_name && source.display_name) patch.display_name = source.display_name;

    const columns = Object.keys(patch);
    if (columns.length > 0) {
      db.prepare(
        `UPDATE users SET ${columns.map((column) => `${column} = ?`).join(', ')} WHERE id = ?`,
      ).run(...columns.map((column) => patch[column] as string), targetId);
    }

    db.prepare('DELETE FROM users WHERE id = ?').run(sourceId);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  return db.prepare('SELECT * FROM users WHERE id = ?').get(targetId) as unknown as UserRow;
}

/**
 * 用绑定码「登录」：不需要已有会话，直接把码所属账号的会话发给新设备。
 * 与 consumeLinkCode 的区别：不做账号合并，只做跨设备登录授权。
 */
export function consumeLinkCodeForLogin(code: string): string {
  const db = openDatabase();
  const row = db
    .prepare('SELECT * FROM link_codes WHERE code = ?')
    .get(code.toUpperCase()) as
    | { code: string; user_id: string; expires_at: string; consumed_at: string | null }
    | undefined;
  if (!row) throw new Error('绑定码不存在');
  if (row.consumed_at) throw new Error('绑定码已被使用');
  if (row.expires_at < new Date().toISOString()) throw new Error('绑定码已过期，请重新生成');

  db.prepare('UPDATE link_codes SET consumed_at = ?, consumed_by = ? WHERE code = ?').run(
    new Date().toISOString(),
    'login',
    row.code,
  );
  return row.user_id;
}

/** 消费绑定码：返回生成方 user id；码一次性、10 分钟有效。 */
export function consumeLinkCode(code: string, currentUserId: string): string {
  const db = openDatabase();
  const row = db
    .prepare('SELECT * FROM link_codes WHERE code = ?')
    .get(code.toUpperCase()) as
    | { code: string; user_id: string; expires_at: string; consumed_at: string | null }
    | undefined;
  if (!row) throw new Error('绑定码不存在');
  if (row.consumed_at) throw new Error('绑定码已被使用');
  if (row.expires_at < new Date().toISOString()) throw new Error('绑定码已过期，请重新生成');
  if (row.user_id === currentUserId) throw new Error('不能绑定到本机账号');

  db.prepare('UPDATE link_codes SET consumed_at = ?, consumed_by = ? WHERE code = ?').run(
    new Date().toISOString(),
    currentUserId,
    row.code,
  );
  return row.user_id;
}

/**
 * 记录华为订单并延长会员。
 *
 * 华为侧是「消耗型商品」，没有到期日，所以我们按购买时长累加：
 * 新的到期日 = max(now, 当前到期日) + 30/365 天。
 * 同一 orderId 重复上报只记一次（幂等）。
 */
export function applyHuaweiPurchase(params: {
  userId: string;
  orderId: string;
  purchaseToken?: string | null;
  productId: string;
  plan: MembershipPlan;
  purchaseTime: string | null;
  amount: string | null;
  currency: string | null;
  raw: string;
}): { duplicate: boolean; membership: MembershipSnapshot } {
  const db = openDatabase();
  const existing = db
    .prepare('SELECT id FROM huawei_transactions WHERE order_id = ?')
    .get(params.orderId) as { id: string } | undefined;
  if (existing) {
    return { duplicate: true, membership: getMembershipSnapshot(params.userId) };
  }

  const now = new Date();
  const current = db
    .prepare(
      `SELECT expires_at FROM memberships
       WHERE user_id = ? AND status IN ('active', 'grace')
       ORDER BY expires_at DESC LIMIT 1`,
    )
    .get(params.userId) as { expires_at: string } | undefined;

  const currentExpiry = current ? Date.parse(current.expires_at) : Number.NaN;
  const base = Number.isFinite(currentExpiry) && currentExpiry > now.getTime() ? currentExpiry : now.getTime();
  const expiresAt = new Date(base + PLAN_DAYS[params.plan] * 86_400_000).toISOString();

  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO huawei_transactions
         (id, user_id, order_id, product_id, purchase_token, purchase_time, amount, currency, raw, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      randomUUID(),
      params.userId,
      params.orderId,
      params.productId,
      params.purchaseToken ?? null,
      params.purchaseTime,
      params.amount,
      params.currency,
      params.raw,
      now.toISOString(),
    );

    db.prepare(
      `INSERT INTO memberships
         (id, user_id, plan, source, status, starts_at, expires_at, auto_renew, external_id, created_at)
       VALUES (?, ?, ?, 'huawei', 'active', ?, ?, 0, ?, ?)`,
    ).run(
      randomUUID(),
      params.userId,
      params.plan,
      now.toISOString(),
      expiresAt,
      params.orderId,
      now.toISOString(),
    );

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  return { duplicate: false, membership: getMembershipSnapshot(params.userId) };
}

/** 通知幂等：同一个 notificationUUID 只处理一次。 */
export function hasAppleNotification(uuid: string): boolean {
  const row = openDatabase()
    .prepare('SELECT uuid FROM apple_notifications WHERE uuid = ?')
    .get(uuid) as { uuid: string } | undefined;
  return Boolean(row);
}

export function recordAppleNotification(params: {
  uuid: string;
  type: string;
  subtype: string | null;
  originalTransactionId: string | null;
}): void {
  openDatabase()
    .prepare(
      `INSERT OR IGNORE INTO apple_notifications
         (uuid, type, subtype, original_transaction_id, received_at)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(
      params.uuid,
      params.type,
      params.subtype,
      params.originalTransactionId,
      new Date().toISOString(),
    );
}

/** 通过原始交易号反查用户（用于没有 appAccountToken 的通知）。 */
export function findUserIdByOriginalTransaction(originalTransactionId: string): string | null {
  const row = openDatabase()
    .prepare(
      'SELECT user_id FROM apple_transactions WHERE original_transaction_id = ? ORDER BY created_at DESC LIMIT 1',
    )
    .get(originalTransactionId) as { user_id: string } | undefined;
  return row?.user_id ?? null;
}

/** 把某条订阅标为 expired / revoked（退款、过期、撤销时用）。 */
export function updateStoreMembershipStatus(
  userId: string,
  source: string,
  externalId: string,
  status: 'expired' | 'revoked',
): void {
  openDatabase()
    .prepare(
      `UPDATE memberships SET status = ? WHERE user_id = ? AND source = ? AND external_id = ?`,
    )
    .run(status, userId, source, externalId);
}

/** 按 id 取用户（绑定码登录、通知处理等场景用）。 */
export function findUserById(id: string): UserRow | null {
  const row = openDatabase()
    .prepare('SELECT * FROM users WHERE id = ? AND deleted_at IS NULL')
    .get(id) as UserRow | undefined;
  return row ?? null;
}

/** 华为退款/撤销：按订单号收回会员。 */
export function revokeHuaweiOrder(orderId: string): { revoked: boolean; userId: string | null } {
  const db = openDatabase();
  const row = db
    .prepare('SELECT user_id FROM huawei_transactions WHERE order_id = ?')
    .get(orderId) as { user_id: string } | undefined;
  if (!row) return { revoked: false, userId: null };
  db.prepare(
    `UPDATE memberships SET status = 'revoked'
     WHERE user_id = ? AND source = 'huawei' AND external_id = ?`,
  ).run(row.user_id, orderId);
  return { revoked: true, userId: row.user_id };
}

/** 华为退款/撤销（v2 通知只带 purchaseToken）：按令牌收回会员。 */
export function revokeHuaweiByPurchaseToken(purchaseToken: string): {
  revoked: boolean;
  userId: string | null;
} {
  const db = openDatabase();
  const row = db
    .prepare('SELECT user_id, order_id FROM huawei_transactions WHERE purchase_token = ?')
    .get(purchaseToken) as { user_id: string; order_id: string } | undefined;
  if (!row) return { revoked: false, userId: null };
  db.prepare(
    `UPDATE memberships SET status = 'revoked'
     WHERE user_id = ? AND source = 'huawei' AND external_id = ?`,
  ).run(row.user_id, row.order_id);
  return { revoked: true, userId: row.user_id };
}

export function createSession(
  userId: string,
  deviceId: string | null,
  platform: string | null,
): { token: string; expiresAt: string } {
  const db = openDatabase();
  const token = newToken();
  const now = new Date();
  const expiresAt = addDaysIso(now, config.sessionTtlDays);
  db.prepare(
    `INSERT INTO sessions (id, token_hash, user_id, device_id, platform, created_at, expires_at, last_seen)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    randomUUID(),
    hashToken(token),
    userId,
    deviceId,
    platform,
    now.toISOString(),
    expiresAt,
    now.toISOString(),
  );
  return { token, expiresAt };
}

export function findSession(token: string): SessionContext | null {
  const db = openDatabase();
  const row = db
    .prepare(
      `SELECT s.id AS session_id, u.*
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ? AND u.deleted_at IS NULL`,
    )
    .get(hashToken(token), nowIso()) as (UserRow & { session_id: string }) | undefined;
  if (!row) return null;

  const { session_id: sessionId, ...user } = row;
  db.prepare('UPDATE sessions SET last_seen = ? WHERE id = ?').run(nowIso(), sessionId);
  return { user, sessionId };
}

export function revokeSession(sessionId: string): void {
  openDatabase().prepare('DELETE FROM sessions WHERE id = ?').run(sessionId);
}

export function revokeAllSessions(userId: string): void {
  openDatabase().prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
}

/**
 * 删除账号（App Store 5.1.1(v)）：把用户与所有关联数据一并物理删除。
 * 订阅本身由 Apple 管理，删除账号不会自动退订，前端已提示用户自行取消。
 */
export function deleteUserAccount(userId: string): void {
  const db = openDatabase();
  db.exec('BEGIN');
  try {
    db.prepare('DELETE FROM apple_transactions WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM huawei_transactions WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM memberships WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM users WHERE id = ?').run(userId);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function getMembershipSnapshot(userId: string): MembershipSnapshot {
  const db = openDatabase();
  const row = db
    .prepare(
      `SELECT plan, status, starts_at, expires_at, auto_renew
       FROM memberships
       WHERE user_id = ? AND status IN ('active', 'grace')
       ORDER BY expires_at DESC
       LIMIT 1`,
    )
    .get(userId) as
    | {
        plan: MembershipPlan;
        status: 'active' | 'grace';
        starts_at: string;
        expires_at: string;
        auto_renew: number;
      }
    | undefined;

  if (!row) {
    return { status: 'none', features: [] };
  }

  const active = Date.parse(row.expires_at) > Date.now();
  if (!active) {
    return {
      status: 'expired',
      plan: row.plan,
      startsAt: row.starts_at,
      expiresAt: row.expires_at,
      autoRenew: Boolean(row.auto_renew),
      features: [],
    };
  }

  return {
    status: row.status,
    plan: row.plan,
    startsAt: row.starts_at,
    expiresAt: row.expires_at,
    autoRenew: Boolean(row.auto_renew),
    features: MEMBERSHIP_FEATURES,
  };
}

export function isMember(userId: string): boolean {
  const snapshot = getMembershipSnapshot(userId);
  return snapshot.status === 'active' || snapshot.status === 'grace';
}

/** 后台赠送/测试发放：从当前到期日顺延，过期则从今天起算。 */
export function grantMembership(
  userId: string,
  plan: MembershipPlan,
  source: string,
  externalId?: string,
): MembershipSnapshot {
  const db = openDatabase();
  const current = getMembershipSnapshot(userId);
  const base =
    current.expiresAt && Date.parse(current.expiresAt) > Date.now()
      ? new Date(current.expiresAt)
      : new Date();
  const startsAt = new Date().toISOString();
  const expiresAt = addDaysIso(base, PLAN_DAYS[plan]);

  db.prepare(
    `INSERT INTO memberships
       (id, user_id, plan, source, status, starts_at, expires_at, auto_renew, external_id, created_at)
     VALUES (?, ?, ?, ?, 'active', ?, ?, 0, ?, ?)`,
  ).run(
    randomUUID(),
    userId,
    plan,
    source,
    startsAt,
    expiresAt,
    externalId ?? null,
    new Date().toISOString(),
  );

  return getMembershipSnapshot(userId);
}

/**
 * 商店订阅：以商店返回的到期日为准，不自行加天数。
 * 同一 originalTransactionId 重复验单时更新到期日，保证续费/恢复购买幂等。
 */
export function applyStoreMembership(
  userId: string,
  plan: MembershipPlan,
  source: string,
  externalId: string,
  expiresAt: string,
  autoRenew: boolean,
): MembershipSnapshot {
  const db = openDatabase();
  const existing = db
    .prepare(
      `SELECT id FROM memberships
       WHERE user_id = ? AND source = ? AND external_id = ?
       ORDER BY created_at DESC LIMIT 1`,
    )
    .get(userId, source, externalId) as { id: string } | undefined;

  const now = new Date().toISOString();
  if (existing) {
    db.prepare(
      `UPDATE memberships
       SET plan = ?, status = 'active', expires_at = ?, auto_renew = ?
       WHERE id = ?`,
    ).run(plan, expiresAt, autoRenew ? 1 : 0, existing.id);
  } else {
    db.prepare(
      `INSERT INTO memberships
         (id, user_id, plan, source, status, starts_at, expires_at, auto_renew, external_id, created_at)
       VALUES (?, ?, ?, ?, 'active', ?, ?, ?, ?, ?)`,
    ).run(
      randomUUID(),
      userId,
      plan,
      source,
      now,
      expiresAt,
      autoRenew ? 1 : 0,
      externalId,
      now,
    );
  }

  return getMembershipSnapshot(userId);
}

export interface AppleTransactionRecord {
  userId: string;
  transactionId: string;
  originalTransactionId: string;
  productId: string;
  environment: string;
  appAccountToken: string | null;
  purchaseAt: string | null;
  expiresAt: string | null;
  revocationAt: string | null;
  signedTransaction: string;
}

export function recordAppleTransaction(record: AppleTransactionRecord): void {
  openDatabase()
    .prepare(
      `INSERT INTO apple_transactions
         (id, user_id, transaction_id, original_transaction_id, product_id, environment,
          app_account_token, purchase_at, expires_at, revocation_at, signed_transaction, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(transaction_id) DO UPDATE SET
         user_id = excluded.user_id,
         original_transaction_id = excluded.original_transaction_id,
         product_id = excluded.product_id,
         environment = excluded.environment,
         app_account_token = excluded.app_account_token,
         purchase_at = excluded.purchase_at,
         expires_at = excluded.expires_at,
         revocation_at = excluded.revocation_at,
         signed_transaction = excluded.signed_transaction`,
    )
    .run(
      randomUUID(),
      record.userId,
      record.transactionId,
      record.originalTransactionId,
      record.productId,
      record.environment,
      record.appAccountToken,
      record.purchaseAt,
      record.expiresAt,
      record.revocationAt,
      record.signedTransaction,
      new Date().toISOString(),
    );
}

export function listSessions(userId: string): Array<{
  id: string;
  deviceId: string | null;
  platform: string | null;
  createdAt: string;
  lastSeen: string;
  expiresAt: string;
}> {
  const rows = openDatabase()
    .prepare(
      `SELECT id, device_id, platform, created_at, last_seen, expires_at
       FROM sessions WHERE user_id = ? AND expires_at > ?
       ORDER BY last_seen DESC`,
    )
    .all(userId, nowIso()) as Array<{
    id: string;
    device_id: string | null;
    platform: string | null;
    created_at: string;
    last_seen: string;
    expires_at: string;
  }>;
  return rows.map((row) => ({
    id: row.id,
    deviceId: row.device_id,
    platform: row.platform,
    createdAt: row.created_at,
    lastSeen: row.last_seen,
    expiresAt: row.expires_at,
  }));
}
