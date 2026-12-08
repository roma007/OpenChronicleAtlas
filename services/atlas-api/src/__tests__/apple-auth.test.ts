import { createSign, generateKeyPairSync } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { verifyAppleIdentityToken } from '../apple-auth.js';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const publicJwk = publicKey.export({ format: 'jwk' }) as { kty: string; n: string; e: string };
const KID = 'test-key-1';

function base64url(value: string | Buffer): string {
  const buffer = typeof value === 'string' ? Buffer.from(value) : value;
  return buffer.toString('base64url');
}

function signToken(payload: Record<string, unknown>, header: Record<string, unknown> = {}): string {
  const encodedHeader = base64url(JSON.stringify({ alg: 'RS256', kid: KID, ...header }));
  const encodedPayload = base64url(JSON.stringify(payload));
  const signature = createSign('RSA-SHA256')
    .update(`${encodedHeader}.${encodedPayload}`)
    .sign(privateKey);
  return `${encodedHeader}.${encodedPayload}.${base64url(signature)}`;
}

function jwksResponse(): Response {
  return new Response(
    JSON.stringify({
      keys: [{ kid: KID, kty: publicJwk.kty, n: publicJwk.n, e: publicJwk.e, alg: 'RS256', use: 'sig' }],
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
}

function validClaims(overrides: Record<string, unknown> = {}) {
  const now = Math.floor(Date.now() / 1000);
  return {
    iss: 'https://appleid.apple.com',
    aud: 'com.openchronicle.atlas',
    sub: 'apple-user-1',
    iat: now - 10,
    exp: now + 300,
    email: 'someone@privaterelay.appleid.com',
    email_verified: 'true',
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('verifyAppleIdentityToken', () => {
  it('接受 Apple 签发的合法身份令牌', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jwksResponse()));
    const identity = await verifyAppleIdentityToken(signToken(validClaims()));
    expect(identity.sub).toBe('apple-user-1');
    expect(identity.email).toBe('someone@privaterelay.appleid.com');
    expect(identity.emailVerified).toBe(true);
  });

  it('拒绝受众不匹配的令牌', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jwksResponse()));
    const token = signToken(validClaims({ aud: 'com.example.other' }));
    await expect(verifyAppleIdentityToken(token)).rejects.toThrow('受众不匹配');
  });

  it('拒绝已过期的令牌', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jwksResponse()));
    const now = Math.floor(Date.now() / 1000);
    const token = signToken(validClaims({ iat: now - 900, exp: now - 600 }));
    await expect(verifyAppleIdentityToken(token)).rejects.toThrow('已过期');
  });

  it('拒绝签发方不匹配的令牌', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jwksResponse()));
    const token = signToken(validClaims({ iss: 'https://evil.example.com' }));
    await expect(verifyAppleIdentityToken(token)).rejects.toThrow('签发方不匹配');
  });

  it('拒绝签名被篡改的令牌', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jwksResponse()));
    const token = signToken(validClaims());
    const [header, payload, signature] = token.split('.');
    const tampered = `${header}.${payload}.${signature?.slice(0, -4)}AAAA`;
    await expect(verifyAppleIdentityToken(tampered)).rejects.toThrow();
  });

  it('校验 nonce 的 sha256', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jwksResponse()));
    const nonce = 'nonce-123';
    const hashed = await import('node:crypto').then(({ createHash }) =>
      createHash('sha256').update(nonce).digest('hex'),
    );
    const token = signToken(validClaims({ nonce: hashed }));
    await expect(verifyAppleIdentityToken(token, nonce)).resolves.toMatchObject({
      sub: 'apple-user-1',
    });
    await expect(verifyAppleIdentityToken(token, 'wrong-nonce')).rejects.toThrow('nonce');
  });
});
