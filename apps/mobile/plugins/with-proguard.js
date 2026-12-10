const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

/**
 * R8 规则。
 *
 * 华为 HMS（iap / hwid / agconnect）与高德 SDK 里存在**可选依赖**：
 * iapfull、hianalytics、libcore、net.jafama 等在 AAR 中被引用但未随包提供，
 * release 全模式 minify 会当成 Missing class 直接失败，需要 keep + dontwarn。
 */
const RULES = `
# --- 华为 HMS ---
-keep class com.huawei.** { *; }
-keep class com.huawei.agconnect.** { *; }
-dontwarn com.huawei.**
-dontwarn com.huawei.hianalytics.**
-dontwarn com.huawei.hms.iapfull.**
-dontwarn com.huawei.libcore.**

# --- 高德 ---
-keep class com.amap.** { *; }
-keep class com.loc.** { *; }
-keep class com.autonavi.** { *; }
-dontwarn com.amap.**
-dontwarn com.loc.**
-dontwarn com.autonavi.**
-dontwarn net.jafama.**

# --- 反射/序列化（HMS 与 IAP 订单数据）---
-keepattributes Signature, *Annotation*, EnclosingMethod, InnerClasses
`;

function withProguard(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const file = path.join(cfg.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro');
      const existing = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
      if (!existing.includes('# --- 华为 HMS ---')) {
        fs.writeFileSync(file, `${existing}\n${RULES}`);
      }
      return cfg;
    },
  ]);
}

module.exports = withProguard;
