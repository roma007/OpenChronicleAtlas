/**
 * 下载渠道 —— 上架状态变化时只改这里。
 *
 * 网页版自己不需要安装，但用户在网页上第一次看到这个产品时，
 * 需要一个明确的「装到手机上」入口；`/download` 页与页头按钮都读这份配置。
 *
 * 变更上架状态时同步更新：
 * - 商店链接（App Store / 华为应用市场）
 * - `docs/releases/store-metadata.md` 的状态行
 * - 官网产品页 ../OpenApp 的平台表
 */

/** App Store 数字 ID（`apps.apple.com/.../id` 后面的数字）。 */
const APP_STORE_ID = '6833958182';

export const APP_STORE = {
  name: 'App Store',
  href: `https://apps.apple.com/cn/app/id${APP_STORE_ID}`,
} as const;

/** 华为应用市场（唯一已上架的国内安卓市场）。 */
export const APP_GALLERY = {
  name: '华为应用市场',
  href: 'https://appgallery.huawei.com/app/C120126109',
} as const;

/**
 * 官网产品页：桌面安装包与安卓 APK 直下都在这里。
 *
 * 国内其它安卓市场（小米 / OPPO / vivo / 应用宝）要求软件著作权登记，
 * 目前没有，所以安卓只上架了华为市场，其余用户走官网 APK。
 */
export const OFFICIAL_PRODUCT_URL = 'https://www.openapp.asia/products/openchronicle-atlas/';

/** 移动端最低系统版本，与 apps/mobile 的 app.json 保持一致。 */
export const MIN_IOS_VERSION = '16.4';
