const { withAppBuildGradle } = require('expo/config-plugins');

/**
 * Android 正式签名。
 *
 * 凭据放在 `android/keystore.properties`（gitignore），密钥放在
 * `android/keystore/atlas-release.jks`（gitignore）。两者都不进仓库。
 * release 构建必须用这套签名：华为帐号服务与 IAP 会校验 AGC 里登记的 SHA256。
 */
module.exports = function withAndroidSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let contents = cfg.modResults.contents;

    // 1) 读取 keystore.properties
    if (!contents.includes('keystoreProperties')) {
      contents = contents.replace(
        /(android\s*\{)/,
        `$1
    def keystoreProperties = new Properties()
    // keystore 与凭据放在 android/ 之外：android/ 会被 expo prebuild 清空重建
    def keystorePropertiesFile = rootProject.projectDir.parentFile.toPath().resolve('keystore.properties').toFile()
    if (keystorePropertiesFile.exists()) {
        keystoreProperties.load(new FileInputStream(keystorePropertiesFile))
    }
`,
      );
    }

    // 2) signingConfigs 里补 release
    if (!contents.includes('signingConfigs.release')) {
      contents = contents.replace(
        /signingConfigs\s*\{/,
        `signingConfigs {
        release {
            if (keystorePropertiesFile.exists()) {
                storeFile rootProject.projectDir.parentFile.toPath().resolve(keystoreProperties['storeFile']).toFile()
                storePassword keystoreProperties['storePassword']
                keyAlias keystoreProperties['keyAlias']
                keyPassword keystoreProperties['keyPassword']
            }
        }`,
      );
    }

    // 3) buildTypes：debug 用 debug 签名，release 用正式签名。
    //    模板里 release 块的 signingConfig 前面固定有两行注释，用它精确定位，
    //    否则会误伤 signingConfigs 里的 release 定义。
    contents = contents.replace(
      /(buildTypes\s*\{[\s\S]*?)debug\s*\{\s*signingConfig\s*=\s*signingConfigs\.release/,
      '$1debug {\n            signingConfig = signingConfigs.debug',
    );
    contents = contents.replace(
      /(release\s*\{\s*\n(?:\s*\/\/[^\n]*\n){1,3}\s*)signingConfig\s*=\s*signingConfigs\.debug/,
      '$1signingConfig = signingConfigs.release',
    );

    cfg.modResults.contents = contents;
    return cfg;
  });
};
