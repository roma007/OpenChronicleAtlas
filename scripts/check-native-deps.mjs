#!/usr/bin/env node
/**
 * 原生依赖自检：`Podfile.lock` 是否覆盖了当前所有需要 autolink 的 pod。
 *
 * 为什么需要它：`apps/mobile/ios/` 与 `android/` 是 gitignore 的生成目录，
 * 新增原生模块（例如 expo-store-review）后，别人的机器、或直接复用旧 `ios/` 目录时，
 * Pods 里没有这个模块 —— 打包能过，装到手机上却会在启动时报
 * `Cannot find native module 'ExpoXxx'`，而且往往到用户手里才发现。
 *
 * `expo run:ios` 与 EAS 构建一般会自动补 `pod install`，但这个自检不依赖 CLI 的启发式：
 * 它直接比对「现在应该链接哪些 pod」与「Podfile.lock 里实际锁了哪些 pod」。
 *
 * 用法：
 *   pnpm --filter @atlas/mobile native:doctor
 *   node scripts/check-native-deps.mjs            # 等价
 *
 * 退出码：0 一致 / 1 存在未安装的原生模块 / 0（无法判断时只警告，不误拦）
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mobileDir = path.join(root, 'apps/mobile');
const iosDir = path.join(mobileDir, 'ios');
const lockPath = path.join(iosDir, 'Podfile.lock');
const podsDir = path.join(iosDir, 'Pods');

function warn(message) {
  console.warn(`⚠️  ${message}`);
}

if (!existsSync(iosDir) || !existsSync(lockPath)) {
  console.log('✅ 没有 ios/ 工程（未 prebuild 或纯 Web 环境），跳过原生依赖自检。');
  console.log('   造 iOS 包前先跑：pnpm --filter @atlas/mobile prebuild');
  process.exit(0);
}

let expected;
try {
  const bin = path.join(mobileDir, 'node_modules/.bin/expo-modules-autolinking');
  const raw = execFileSync(bin, ['resolve', '--platform', 'ios', '--json'], {
    cwd: mobileDir,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const parsed = JSON.parse(raw);
  expected = parsed.modules
    .flatMap((module) => (module.pods ?? []).map((pod) => pod.podName))
    .filter((name) => typeof name === 'string' && name.length > 0);
} catch (error) {
  warn(`无法解析 autolinking 结果，跳过自检：${error instanceof Error ? error.message : error}`);
  process.exit(0);
}

const lock = readFileSync(lockPath, 'utf8');
// Podfile.lock 的 PODS 段形如 `  - ExpoStoreReview (58.0.3):`，
// 子规格是 `  - ExpoModulesCore/SomeSubspec (...)`，比对时只取斜杠前的 pod 名。
const locked = new Set(
  [...lock.matchAll(/^ {2}- ([A-Za-z0-9_+-]+)(?:\/[^\s(]+)? \(/gm)].map((match) => match[1]),
);

const missing = [...new Set(expected)].filter((name) => !locked.has(name));
const podsFolderMissing = !existsSync(podsDir);

if (missing.length === 0 && !podsFolderMissing) {
  console.log(`✅ 原生依赖一致：autolink ${locked.size} 个 pod，Pods 已安装。`);
  process.exit(0);
}

console.error('❌ iOS 原生依赖没装好，直接打包会在运行时找不到原生模块。');
if (missing.length > 0) {
  console.error(`   缺少 pod（${missing.length}）：${missing.join(', ')}`);
}
if (podsFolderMissing) {
  console.error('   ios/Pods 目录不存在。');
}
console.error('');
console.error('   修复（二选一）：');
console.error('     pnpm --filter @atlas/mobile prebuild          # 重新生成原生工程并装 Pods');
console.error('     cd apps/mobile/ios && pod install             # 只补装 Pods');
console.error('');
console.error('   然后重新归档/打包；旧安装包不会被自动更新，发版前务必重新构建。');
process.exit(1);
