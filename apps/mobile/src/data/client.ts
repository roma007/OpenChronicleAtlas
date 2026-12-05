import { HttpDataSource, loadAtlas, loadAtlasIndex, loadSearchIndex, type DataSource } from '@atlas/shared';
import type { ImageSourcePropType } from 'react-native';

/**
 * 数据策略：三端统一只读远端数据（atlas.openapp.asia）。
 * 不写本地缓存、不提供离线回退；网络失败时直接提示加载失败。
 */
const REMOTE_BASE = (process.env.EXPO_PUBLIC_DATA_BASE_URL ?? '').replace(/\/+$/, '');

if (!REMOTE_BASE) {
  // 开发期忘记配 .env.local 时尽早暴露，避免静默走旧路径
  console.warn('[atlas] EXPO_PUBLIC_DATA_BASE_URL 未配置，远端数据不可用');
}

export const DATA_BASE = REMOTE_BASE;

const dataSource: DataSource = new HttpDataSource();

/** 数据包内相对路径转远端绝对地址（音频、故事 JSON 都走这里）。 */
export function dataUrl(relativePath: string): string {
  return `${REMOTE_BASE}/${relativePath.replace(/^\/+/, '')}`;
}

export async function fetchDataJson<T>(relativePath: string): Promise<T> {
  return JSON.parse(await dataSource.readText(dataUrl(relativePath))) as T;
}

/**
 * 解析数据包内的图片路径：远端模式返回 HTTP URL。
 */
export function resolveDataImage(
  relativePath: string | undefined,
  atlasId?: string,
): ImageSourcePropType | null {
  if (!relativePath) return null;
  if (/^https?:\/\//i.test(relativePath)) return { uri: relativePath };

  const key = relativePath.replace(/^\/+/, '');
  const fullKey = atlasId && !key.startsWith(`${atlasId}/`) ? `${atlasId}/${key}` : key;

  return { uri: `${REMOTE_BASE}/${fullKey}` };
}

export const fetchAtlasIndex = () =>
  loadAtlasIndex(`${DATA_BASE}/index.json`, { dataSource });

export const fetchAtlas = (atlasId: string) =>
  loadAtlas(`${DATA_BASE}/${atlasId}/manifest.json`, { dataSource });

export const fetchSearchIndex = () =>
  loadSearchIndex(`${DATA_BASE}/search-index.json`, { dataSource });

/**
 * 拉取远端最新 dataVersion，用于和当前打开的专题版本对比提示用户更新。
 * 网络异常时向上抛出，调用方忽略本次检查。
 */
export async function fetchLatestDataVersion(): Promise<string | undefined> {
  if (!REMOTE_BASE) return undefined;
  const response = await fetch(`${REMOTE_BASE}/index.json?t=${Date.now()}`);
  if (!response.ok) return undefined;
  const raw = (await response.json()) as { dataVersion?: string };
  return raw.dataVersion;
}
