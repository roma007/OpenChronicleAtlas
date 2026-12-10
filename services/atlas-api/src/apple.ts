import fs from 'node:fs';
import path from 'node:path';
import {
  Environment,
  SignedDataVerifier,
  type JWSTransactionDecodedPayload,
} from '@apple/app-store-server-library';
import { config } from './config.js';
import type { MembershipPlan } from './db.js';

function loadRootCertificates(): Buffer[] {
  const files = fs
    .readdirSync(config.appleRootCertDir)
    .filter((file) => file.endsWith('.der'))
    .sort();
  if (files.length === 0) {
    throw new Error(`未找到 Apple 根证书：${config.appleRootCertDir}`);
  }
  return files.map((file) => fs.readFileSync(path.join(config.appleRootCertDir, file)));
}

let verifiers: SignedDataVerifier[] | null = null;

export function getVerifiers(): SignedDataVerifier[] {
  if (verifiers) return verifiers;
  const roots = loadRootCertificates();
  verifiers = [
    new SignedDataVerifier(
      roots,
      config.appleOnlineChecks,
      Environment.SANDBOX,
      config.appleBundleId,
    ),
    new SignedDataVerifier(
      roots,
      config.appleOnlineChecks,
      Environment.PRODUCTION,
      config.appleBundleId,
      config.appleAppId,
    ),
  ];
  return verifiers;
}

/**
 * StoreKit 2 的 JWS 离线验签。
 * 先试 Sandbox，再试 Production；两者都会校验 bundleId / 环境 / Apple 证书链。
 */
export async function verifyAppleTransaction(
  signedTransaction: string,
): Promise<JWSTransactionDecodedPayload> {
  const errors: string[] = [];
  for (const verifier of getVerifiers()) {
    try {
      return await verifier.verifyAndDecodeTransaction(signedTransaction);
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
  }
  throw new Error(`Apple 交易验签失败：${errors.join(' | ')}`);
}

export function applePlanForProduct(productId: string | undefined): MembershipPlan | null {
  if (!productId) return null;
  if (productId === config.appleMonthlyProductId) return 'monthly';
  if (productId === config.appleYearlyProductId) return 'yearly';
  return null;
}

export function isoFromAppleMs(value: number | undefined): string | null {
  return typeof value === 'number' && Number.isFinite(value)
    ? new Date(value).toISOString()
    : null;
}
