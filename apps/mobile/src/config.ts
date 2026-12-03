/**
 * 线上 Web 站点地址（用于分享链接与隐私政策外链）。
 *
 * 说明：
 * - 专题数据走远端接口（见 src/data/client.ts），站点地址只用于分享落地页；
 * - 官网是 https://www.openapp.asia，Atlas Web 应用是 https://atlas.openapp.asia；
 * - 分享链接应落到 Atlas 页面，因此默认使用 atlas.openapp.asia，不要改成官网首页。
 */
export const SITE_URL =
  process.env.EXPO_PUBLIC_SITE_URL ?? 'https://atlas.openapp.asia';

export const PRIVACY_URL = (
  process.env.EXPO_PUBLIC_PRIVACY_URL ?? `${SITE_URL}/privacy`
).replace(/\/+$/, '');

/** App 内隐私政策章节（与 Web `/privacy` 共用 i18n 文案）。 */
export const PRIVACY_SECTIONS = [
  ['privacy.s1.title', 'privacy.s1.body'],
  ['privacy.s2.title', 'privacy.s2.body'],
  ['privacy.s3.title', 'privacy.s3.body'],
  ['privacy.s4.title', 'privacy.s4.body'],
  ['privacy.s5.title', 'privacy.s5.body'],
  ['privacy.s6.title', 'privacy.s6.body'],
  ['privacy.s7.title', 'privacy.s7.body'],
  ['privacy.s8.title', 'privacy.s8.body'],
  ['privacy.s9.title', 'privacy.s9.body'],
  ['privacy.s10.title', 'privacy.s10.body'],
  ['privacy.s11.title', 'privacy.s11.body'],
] as const;
