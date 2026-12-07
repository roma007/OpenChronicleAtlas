import fs from 'node:fs';
import path from 'node:path';
import {
  AtlasDataError,
  checkDatasetRouteTime,
  loadAtlas,
  resolveLocalized,
  type DataSource,
  type RouteTimeIssue,
} from '../packages/shared/src/index.ts';

class FsDataSource implements DataSource {
  async readText(file: string): Promise<string> {
    return fs.promises.readFile(file, 'utf8');
  }

  resolve(baseDir: string, relative: string): string {
    return path.resolve(baseDir, relative);
  }

  dirname(file: string): string {
    return path.dirname(file);
  }
}

interface CliOptions {
  atlas?: string;
  thresholdKm: number;
  toleranceDays: number;
  json: boolean;
  fail: boolean;
}

interface AllowEntry {
  eventId: string;
  entityId: string;
  routeOrder: number;
  reason: string;
}

function allowKey(issue: RouteTimeIssue): string {
  return `${issue.eventId}:${issue.entityId}:${issue.routeOrder}`;
}

function loadAllowlist(atlasDir: string): Set<string> {
  const file = path.join(atlasDir, 'route-time.allow.json');
  if (!fs.existsSync(file)) return new Set();
  const entries = JSON.parse(fs.readFileSync(file, 'utf8')) as AllowEntry[];
  const keys = new Set<string>();
  for (const entry of entries) {
    if (!entry.reason?.trim()) {
      throw new Error(`${file} 中的例外必须写 reason：${JSON.stringify(entry)}`);
    }
    keys.add(`${entry.eventId}:${entry.entityId}:${entry.routeOrder}`);
  }
  return keys;
}

function printUsage(): void {
  console.log(`用法：pnpm check:route-time [选项]

检查「事件日期」与「路线到达日期」是否一致：
取路线与事件点最接近的位置，按弧长占比 = 时间占比换算出到达日期，
偏离事件日期区间超过容忍天数即报出。用于发现「线路过早/过晚经过事件」
以及把多段行动合成一条长线导致的时空错位。

选项：
  --atlas <id>       只检查指定专题；默认检查全部专题
  --threshold <km>   路线「经过」事件的判定距离，默认 30
  --days <n>         允许的日期偏差（天），默认 15
  --fail             存在时间错位时返回非零退出码（默认只报告，便于审计）
  --json             以 JSON 输出

已确认的误报或暂不修问题登记在专题目录的 route-time.allow.json：
[{ "eventId": "...", "entityId": "...", "routeOrder": 7, "reason": "..." }]
每条必须写 reason。
  -h, --help         显示帮助`);
}

function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = { thresholdKm: 30, toleranceDays: 15, json: false, fail: false };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--atlas') {
      options.atlas = argv[++i];
      if (!options.atlas) throw new Error('--atlas 需要专题 id');
    } else if (arg === '--threshold') {
      const value = Number(argv[++i]);
      if (!Number.isFinite(value) || value <= 0) {
        throw new Error('--threshold 需要大于 0 的数字（公里）');
      }
      options.thresholdKm = value;
    } else if (arg === '--days') {
      const value = Number(argv[++i]);
      if (!Number.isFinite(value) || value < 0) {
        throw new Error('--days 需要大于等于 0 的数字（天）');
      }
      options.toleranceDays = value;
    } else if (arg === '--fail') {
      options.fail = true;
    } else if (arg === '--json') {
      options.json = true;
    } else if (arg === '-h' || arg === '--help') {
      printUsage();
      process.exit(0);
    } else {
      throw new Error(`未知参数：${arg}`);
    }
  }

  return options;
}

function formatIssue(issue: RouteTimeIssue): string {
  const eventName = resolveLocalized(issue.eventName, 'zh');
  const routeName = issue.routeName ? resolveLocalized(issue.routeName, 'zh') : '(未命名路线)';
  const eventRange =
    issue.eventStartDate === issue.eventEndDate
      ? issue.eventStartDate
      : `${issue.eventStartDate} → ${issue.eventEndDate}`;
  const when = issue.direction === 'early' ? '早' : '晚';

  return (
    `${issue.atlasId} [${issue.entityId}] #${issue.routeOrder}「${routeName}」` +
    ` 事件 ${issue.eventId}「${eventName}」${eventRange}：` +
    `路线 ${issue.approachDate} 到达（${when} ${issue.gapDays} 天），` +
    `最近点 ${issue.distanceKm.toFixed(1)}km`
  );
}

const root = path.resolve('data/atlases');
const dataSource = new FsDataSource();
let options: CliOptions;

try {
  options = parseArgs(process.argv.slice(2));
} catch (error) {
  console.error(`❌ ${(error as Error).message}`);
  printUsage();
  process.exit(2);
}

const allIds = fs
  .readdirSync(root, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

const ids = options.atlas ? allIds.filter((id) => id === options.atlas) : allIds;

if (ids.length === 0) {
  console.error(`❌ 未找到专题：${options.atlas ?? '(全部)'}`);
  process.exit(2);
}

const summaries: Array<{
  id: string;
  events: number;
  routes: number;
  issues: number;
  suppressed: number;
}> = [];
const allIssues: RouteTimeIssue[] = [];
let failed = 0;

for (const id of ids) {
  try {
    const atlasDir = path.join(root, id);
    const dataset = await loadAtlas(path.join(atlasDir, 'manifest.json'), {
      dataSource,
    });
    const allowlist = loadAllowlist(atlasDir);
    const issues = checkDatasetRouteTime(dataset, {
      thresholdKm: options.thresholdKm,
      toleranceDays: options.toleranceDays,
    });
    const kept = issues.filter((issue) => !allowlist.has(allowKey(issue)));

    summaries.push({
      id,
      events: dataset.events.length,
      routes: dataset.routes.length,
      issues: kept.length,
      suppressed: issues.length - kept.length,
    });
    allIssues.push(...kept);
  } catch (error) {
    failed += 1;
    if (error instanceof AtlasDataError) {
      console.error(`❌ ${id}: ${error.message}`);
    } else {
      console.error(`❌ ${id}:`, error);
    }
  }
}

allIssues.sort(
  (a, b) => b.gapDays - a.gapDays || a.atlasId.localeCompare(b.atlasId),
);

if (options.json) {
  console.log(
    JSON.stringify(
      {
        thresholdKm: options.thresholdKm,
        toleranceDays: options.toleranceDays,
        atlases: summaries,
        issues: allIssues,
        failed,
      },
      null,
      2,
    ),
  );
} else {
  for (const summary of summaries) {
    const mark = summary.issues === 0 ? '✅' : '❌';
    const suppressed =
      summary.suppressed > 0 ? `，另有 ${summary.suppressed} 条已登记例外` : '';
    console.log(
      `${mark} ${summary.id}: ${summary.events} 事件 / ${summary.routes} 路线段，${summary.issues} 个时间错位${suppressed}`,
    );
  }

  if (allIssues.length > 0) {
    console.log('');
    for (const issue of allIssues) {
      console.log(`   - ${formatIssue(issue)}`);
    }
  }

  const totalEvents = summaries.reduce((sum, item) => sum + item.events, 0);
  const totalRoutes = summaries.reduce((sum, item) => sum + item.routes, 0);
  console.log(
    `\n共 ${summaries.length} 个专题，${totalEvents} 个事件，${totalRoutes} 段路线，` +
      `${allIssues.length} 个时间错位（阈值 ${options.thresholdKm}km，容忍 ${options.toleranceDays} 天）。`,
  );
  if (allIssues.length > 0 && !options.fail) {
    console.log('   加 --fail 可让该检查在存在时间错位时返回非零退出码。');
  }
}

process.exit(failed > 0 || (options.fail && allIssues.length > 0) ? 1 : 0);
