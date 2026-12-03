import { loadAtlas, loadAtlasIndex, loadSearchIndex, type DataSource } from '@atlas/shared';

const isDesktop = import.meta.env.MODE === 'desktop';

/** 桌面端不内置数据包，运行时直接从官网数据源加载。 */
const DESKTOP_REMOTE_BASE = 'https://atlas.openapp.asia/data/atlases';

const RAW_BASE =
  import.meta.env.VITE_DATA_BASE_URL ?? (isDesktop ? DESKTOP_REMOTE_BASE : '/data/atlases');

/** 数据包根路径，如 /data/atlases */
export const DATA_BASE = RAW_BASE.replace(/\/+$/, '');

/** 把数据包内相对路径转为可访问 URL */
export function dataUrl(relativePath: string): string {
  return `${DATA_BASE}/${relativePath.replace(/^\/+/, '')}`;
}

let desktopDataSource: Promise<DataSource> | null = null;

/**
 * Web 用默认 fetch（同源）；桌面端用 Tauri HTTP 插件绕开同源限制。
 * 动态引入桌面模块，避免把 Tauri 依赖打进 Web 产物。
 */
function resolveDataSource(): Promise<DataSource | undefined> {
  if (!isDesktop) return Promise.resolve(undefined);
  desktopDataSource ??= import('./desktopSource').then(({ createDesktopDataSource }) =>
    createDesktopDataSource(),
  );
  return desktopDataSource;
}

export async function fetchAtlasIndex() {
  return loadAtlasIndex(`${dataUrl('index.json')}?v=${__APP_VERSION__}`, {
    dataSource: await resolveDataSource(),
  });
}

export async function fetchAtlas(atlasId: string) {
  return loadAtlas(dataUrl(`${atlasId}/manifest.json`), {
    dataSource: await resolveDataSource(),
  });
}

export async function fetchSearchIndex() {
  return loadSearchIndex(`${dataUrl('search-index.json')}?v=${__APP_VERSION__}`, {
    dataSource: await resolveDataSource(),
  });
}
