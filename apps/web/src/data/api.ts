const isDesktop = import.meta.env.MODE === 'desktop';

/** Web 同源；桌面端页面在 tauri://localhost，必须走官网 API。 */
const API_BASE = (
  import.meta.env.VITE_API_BASE_URL ??
  (isDesktop ? 'https://atlas.openapp.asia/api' : '/api')
).replace(/\/+$/, '');

export function apiUrl(path: string): string {
  return `${API_BASE}/${path.replace(/^\/+/, '')}`;
}

let desktopFetch: Promise<typeof fetch> | null = null;

function resolveFetch(): Promise<typeof fetch> | undefined {
  if (!isDesktop) return undefined;
  desktopFetch ??= import('./desktopSource').then(({ createDesktopFetch }) =>
    createDesktopFetch(),
  );
  return desktopFetch;
}

/** 三端统一的 API fetch：Web 同源，桌面走 Tauri HTTP，移动端直接 fetch。 */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const impl = await resolveFetch();
  return (impl ?? fetch)(apiUrl(path), init);
}
