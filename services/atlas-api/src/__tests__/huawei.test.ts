import { createSign, generateKeyPairSync } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const publicKeyBase64 = publicKey
  .export({ type: 'spki', format: 'der' })
  .toString('base64');

type HuaweiModule = typeof import('../huawei.js');
let huawei: HuaweiModule;

function sign(payload: string): string {
  const signer = createSign('RSA-SHA256');
  signer.update(payload, 'utf8');
  signer.end();
  return signer.sign(privateKey).toString('base64');
}

const purchaseData = JSON.stringify({
  orderId: 'ORDER-123',
  productId: 'com.openchronicle.atlas.member.monthly',
  packageName: 'com.openchronicle.atlas',
  purchaseTime: 1765000000000,
  purchaseState: 0,
  consumptionState: 1,
  currency: 'CNY',
  price: 990,
});

beforeAll(async () => {
  process.env.HUAWEI_IAP_PUBLIC_KEY = publicKeyBase64;
  huawei = await import('../huawei.js');
});

describe('华为 IAP 验签', () => {
  it('接受用支付公钥对应的私钥签出的 purchaseData', () => {
    expect(huawei.verifyHuaweiSignature(purchaseData, sign(purchaseData))).toBe(true);
  });

  it('拒绝被篡改的 purchaseData', () => {
    const signature = sign(purchaseData);
    const tampered = purchaseData.replace('990', '1');
    expect(huawei.verifyHuaweiSignature(tampered, signature)).toBe(false);
  });

  it('拒绝伪造签名', () => {
    const other = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const signer = createSign('RSA-SHA256');
    signer.update(purchaseData, 'utf8');
    signer.end();
    const forged = signer.sign(other.privateKey).toString('base64');
    expect(huawei.verifyHuaweiSignature(purchaseData, forged)).toBe(false);
  });

  it('解析订单字段', () => {
    const parsed = huawei.parseHuaweiPurchase(purchaseData);
    expect(parsed.orderId).toBe('ORDER-123');
    expect(parsed.productId).toBe('com.openchronicle.atlas.member.monthly');
    expect(parsed.packageName).toBe('com.openchronicle.atlas');
    expect(parsed.purchaseState).toBe(0);
  });

  it('缺少 orderId 时报错', () => {
    expect(() =>
      huawei.parseHuaweiPurchase(JSON.stringify({ productId: 'x' })),
    ).toThrow('缺少 orderId');
  });
});
