import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildSearchIndex,
  loadAtlas,
  loadPinyinProvider,
  type DataSource,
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

const root = path.resolve('data/atlases');
const ids = fs
  .readdirSync(root, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

const dataSource = new FsDataSource();
const datasets = await Promise.all(
  ids.map(async (id) => ({
    id,
    dataset: await loadAtlas(path.join(root, id, 'manifest.json'), { dataSource }),
  })),
);

/** 故事与音频也是数据：改动后必须让 dataVersion 变化，客户端才会提示更新。 */
function sha256File(file: string): string {
  return createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function assetDigests(dir: string): Array<{ name: string; sha256: string }> {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => ({
      name: entry.name,
      sha256: sha256File(path.join(dir, entry.name)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

const fingerprint = createHash('sha256')
  .update(
    JSON.stringify(
      datasets.map(({ id, dataset }) => ({
        id,
        manifest: dataset.manifest,
        routes: dataset.routes,
        events: dataset.events,
        territories: dataset.territories,
        regions: dataset.regions,
        regionIndex: dataset.regionIndex,
        stories: assetDigests(path.join(root, id, 'stories')),
        audio: assetDigests(path.join(root, id, 'audio')),
      })),
    ),
  )
  .digest('hex')
  .slice(0, 12);

const latestUpdatedAt = datasets
  .map(({ dataset }) => dataset.manifest.updatedAt ?? '')
  .sort()
  .at(-1);
const dataVersion = `${latestUpdatedAt || new Date().toISOString().slice(0, 10)}-${fingerprint}`;

const provider = await loadPinyinProvider();
const index = buildSearchIndex(
  datasets.map(({ dataset }) => dataset),
  provider,
);
const output = {
  schemaVersion: '1.0.0',
  generatedAt: new Date().toISOString(),
  dataVersion,
  entries: index.entries,
};
const file = path.join(root, 'search-index.json');
const text = `${JSON.stringify(output)}\n`;
await fs.promises.writeFile(file, text, 'utf8');
const indexPath = path.join(root, 'index.json');
const atlasIndex = JSON.parse(await fs.promises.readFile(indexPath, 'utf8')) as Record<
  string,
  unknown
>;
atlasIndex.dataVersion = dataVersion;
await fs.promises.writeFile(
  indexPath,
  `${JSON.stringify(atlasIndex, null, 2)}\n`,
  'utf8',
);

console.log(
  `✅ 搜索索引：${datasets.length} 个专题 / ${index.entries.length} 条事件 / ${(Buffer.byteLength(text) / 1024).toFixed(1)} KB`,
);
console.log(`✅ 数据版本：${dataVersion}`);
