const {
  withAndroidManifest,
  withAppBuildGradle,
  withDangerousMod,
  withProjectBuildGradle,
} = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

/**
 * 华为 HMS 接入（帐号服务 + 应用内支付）。
 *
 * 1. 把 `apps/mobile/huawei/agconnect-services.json` 复制到 android/app/
 *    （该文件含 client_secret，被 .gitignore 排除，构建前需本地放好）
 * 2. 根 build.gradle：加华为 maven 仓库 + agconnect 插件 classpath
 * 3. app/build.gradle：apply agconnect 插件 + 引入 hwid / iap 依赖
 */

const AGCP_VERSION = '1.9.1.300';
/** 与 Expo SDK 58 模板一致；agcp 需要显式版本号才能初始化 */
const AGP_VERSION = '9.2.1';
const HWID_VERSION = '6.14.0.300';
const IAP_VERSION = '6.16.6.306';
const HUAWEI_MAVEN = "maven { url 'https://developer.huawei.com/repo/' }";

function withHuaweiProjectGradle(config) {
  return withProjectBuildGradle(config, (cfg) => {
    let contents = cfg.modResults.contents;

    if (!contents.includes('developer.huawei.com/repo')) {
      // buildscript.repositories 与 allprojects.repositories 都要能解析华为依赖
      contents = contents.replace(
        /buildscript\s*\{[\s\S]*?repositories\s*\{/,
        (match) => `${match}\n        ${HUAWEI_MAVEN}`,
      );
      contents = contents.replace(
        /allprojects\s*\{[\s\S]*?repositories\s*\{/,
        (match) => `${match}\n        ${HUAWEI_MAVEN}`,
      );
    }

    if (!contents.includes('com.huawei.agconnect:agcp')) {
      // agcp 启动时会去找「带版本号」的 com.android.tools.build:gradle，
      // 而 Expo 模板写的是不带版本的形式，因此这里显式钉住 AGP 版本。
      contents = contents.replace(
        "classpath('com.android.tools.build:gradle')",
        `classpath('com.android.tools.build:gradle:${AGP_VERSION}')`,
      );
      if (!/com\.android\.tools\.build:gradle:\d/.test(contents)) {
        console.warn(
          '[with-huawei] 未找到 AGP classpath 声明，agcp 可能无法加载；请检查 android/build.gradle 模板',
        );
      }
      contents = contents.replace(
        /(buildscript\s*\{[\s\S]*?dependencies\s*\{)/,
        `$1\n        classpath 'com.huawei.agconnect:agcp:${AGCP_VERSION}'`,
      );
    }

    cfg.modResults.contents = contents;
    return cfg;
  });
}

function withHuaweiAppGradle(config) {
  return withAppBuildGradle(config, (cfg) => {
    let contents = cfg.modResults.contents;

    if (!contents.includes("apply plugin: 'com.huawei.agconnect'") && !contents.includes('com.huawei.agconnect')) {
      contents = `${contents}\napply plugin: 'com.huawei.agconnect'\n`;
    }

    if (!contents.includes('com.huawei.hms:hwid')) {
      contents = contents.replace(
        /dependencies\s*\{/,
        `dependencies {\n    implementation 'com.huawei.hms:hwid:${HWID_VERSION}'\n    implementation 'com.huawei.hms:iap:${IAP_VERSION}'`,
      );
    }

    cfg.modResults.contents = contents;
    return cfg;
  });
}

function withHuaweiConfigFile(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const projectRoot = cfg.modRequest.projectRoot;
      const source = path.join(projectRoot, 'huawei', 'agconnect-services.json');
      const target = path.join(cfg.modRequest.platformProjectRoot, 'app', 'agconnect-services.json');
      if (fs.existsSync(source)) {
        fs.copyFileSync(source, target);
      } else {
        console.warn(
          '[with-huawei] 缺少 huawei/agconnect-services.json，华为帐号与支付将无法初始化',
        );
      }
      return cfg;
    },
  ]);
}

/**
 * 华为 IAP 的 AAR 里写死 `android:allowBackup=false`，与 Expo 模板的 true 冲突。
 * 统一改成 false 并用 tools:replace 声明覆盖（支付类 SDK 都要求关闭备份）。
 */
function withHuaweiManifest(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    manifest.$ = manifest.$ ?? {};
    if (!manifest.$['xmlns:tools']) {
      manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
    }
    const application = manifest.application?.[0];
    if (application) {
      application.$ = application.$ ?? {};
      application.$['android:allowBackup'] = 'false';
      const existing = application.$['tools:replace'];
      application.$['tools:replace'] = existing
        ? `${existing},android:allowBackup`
        : 'android:allowBackup';
    }
    return cfg;
  });
}

module.exports = function withHuawei(config) {
  config = withHuaweiProjectGradle(config);
  config = withHuaweiAppGradle(config);
  config = withHuaweiConfigFile(config);
  config = withHuaweiManifest(config);
  return config;
};
