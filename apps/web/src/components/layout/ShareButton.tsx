import {
  buildShareUrl,
  resolveLocalized,
  toDateString,
  type ShareState,
} from '@atlas/shared';
import { useAtlasStore } from '../../stores/useAtlasStore';

export interface ShareButtonProps {
  /** 分享指定事件；不传时使用当前选中的事件 */
  eventId?: string;
  /** 分享指定路线；不传时使用当前选中的路线 */
  route?: { entityId: string; order: number };
  className?: string;
  label?: string;
}

function notifyShare(message: string) {
  window.dispatchEvent(new CustomEvent('atlas-share-notice', { detail: message }));
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // 微信/非安全上下文可能禁用 clipboard，退回 execCommand
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  textarea.style.top = '0';
  document.body.appendChild(textarea);
  textarea.select();
  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  }
  textarea.remove();
  return copied;
}

/**
 * 专题分享按钮。
 *
 * 分享链接会带上当前时间、视角、图层、筛选与选中事件/路线，
 * 对方打开后能回到同一画面。手机优先调用系统分享面板；
 * 微信内置浏览器不支持时，退回复制链接并提示粘贴。
 */
export function ShareButton({ eventId, route, className, label }: ShareButtonProps) {
  const dataset = useAtlasStore((state) => state.dataset);
  const currentTime = useAtlasStore((state) => state.currentTime);
  const activeEntityIds = useAtlasStore((state) => state.activeEntityIds);
  const filters = useAtlasStore((state) => state.filters);
  const locale = useAtlasStore((state) => state.locale);
  const mapView = useAtlasStore((state) => state.mapView);
  const selectedEventId = useAtlasStore((state) => state.selectedEventId);
  const selectedRoute = useAtlasStore((state) => state.selectedRoute);
  const showTerritories = useAtlasStore((state) => state.showTerritories);
  const showAdminBoundaries = useAtlasStore((state) => state.showAdminBoundaries);
  const showRegionLabels = useAtlasStore((state) => state.showRegionLabels);
  const texts =
    locale === 'en'
      ? {
          share: 'Share',
          title: 'Share this atlas',
          copied: 'Link copied — paste it into WeChat to share.',
          failed: 'Copy failed — please copy the address bar link manually.',
          manual: 'Copy the link below to share',
        }
      : {
          share: '分享',
          title: '分享这个专题',
          copied: '链接已复制，可粘贴到微信分享',
          failed: '复制失败，请手动复制地址栏链接',
          manual: '复制下面的链接分享',
        };

  const share = async () => {
    if (!dataset) return;
    const { manifest } = dataset;
    const allEntities = manifest.entities.length;
    const state: ShareState = {
      time: toDateString(currentTime),
      eventId: eventId ?? selectedEventId ?? undefined,
      view: mapView ?? undefined,
      locale,
      entities:
        activeEntityIds.size === allEntities ? undefined : [...activeEntityIds],
      categories: filters.categories.length ? filters.categories : undefined,
      regions: filters.regionIds.length ? filters.regionIds : undefined,
      route: route ?? selectedRoute ?? undefined,
      regionLabels: showRegionLabels,
      adminBoundaries: showAdminBoundaries,
      territories: showTerritories,
      from: filters.from,
      to: filters.to,
    };

    const url = buildShareUrl(window.location.origin, manifest.id, state);
    const title = `${resolveLocalized(manifest.title, locale)} · 史迹时空`;
    const text = resolveLocalized(manifest.description ?? '', locale)
      .replace(/[>`]/g, '')
      .replace(/\s+/g, ' ')
      .slice(0, 80);

    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (error) {
        if ((error as Error).name === 'AbortError') return;
      }
    }

    const copied = await copyText(url);
    if (copied) {
      notifyShare(texts.copied);
      return;
    }
    notifyShare(texts.failed);
    window.prompt(texts.manual, url);
  };

  return (
    <button
      type="button"
      onClick={() => void share()}
      aria-label={texts.title}
      title={texts.title}
      className={
        className ??
        'shrink-0 rounded-full border border-ink/10 px-3 py-1.5 text-xs text-ink-soft transition hover:border-cinnabar/40 hover:text-cinnabar'
      }
    >
      {label ?? texts.share}
    </button>
  );
}
