#!/usr/bin/env tsx
/**
 * 判断一次提交是否需要升「安装包/客户端代码版本」。
 *
 * 规则（AGENTS.md 第 1 节）：
 * - 只有 apps/mobile、apps/desktop、packages/shared 以及影响构建的根配置才升 1.0.X；
 * - data/**、apps/web/**、docs/**、scripts/**、.github/** 等不进入安装包，不升版本；
 * - 数据内容由 build:search-index 生成的 dataVersion 标识。
 *
 * 用法：
 *   tsx scripts/version-scope.ts
 *   tsx scripts/version-scope.ts --paths data/atlases/foo/events/events.json
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export type VersionScope = 'bump' | 'no-bump';

const APP_PREFIXES = ['apps/mobile/', 'apps/desktop/', 'packages/shared/', 'patches/'];

const APP_ROOT_FILES = new Set([
  'package.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  'tsconfig.base.json',
]);

/** 会进入安装包的路径 → 需要升代码版本。 */
export function classifyVersionScope(paths: string[]): VersionScope {
  for (const raw of paths) {
    const path = raw.trim().replace(/\\/g, '/');
    if (!path) continue;
    if (APP_ROOT_FILES.has(path)) return 'bump';
    if (APP_PREFIXES.some((prefix) => path.startsWith(prefix))) return 'bump';
  }
  return 'no-bump';
}

function readStagedPaths(): string[] {
  const output = execFileSync('git', ['diff', '--cached', '--name-only', '-z'], {
    encoding: 'utf8',
  });
  return output.split('\0').filter(Boolean);
}

function parseArgs(argv: string[]): string[] | null {
  const index = argv.indexOf('--paths');
  if (index === -1) return null;
  const values: string[] = [];
  for (const arg of argv.slice(index + 1)) {
    if (arg.startsWith('--')) break;
    values.push(arg);
  }
  return values;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    const explicit = parseArgs(process.argv.slice(2));
    const paths = explicit ?? readStagedPaths();
    process.stdout.write(`${classifyVersionScope(paths)}\n`);
  } catch (error) {
    console.error(`❌ 无法判断提交范围：${(error as Error).message}`);
    process.exit(2);
  }
}
