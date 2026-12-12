import { useEffect } from 'react';

const SITE_TITLE = '史迹时空';
/**
 * 默认分享图：1200×630 的品牌卡（`apps/web/public/og/atlas-share.png`）。
 * 以前用方形图标，朋友圈/微信卡片会缩成一个很小的正方形，点击率明显吃亏。
 */
const FALLBACK_IMAGE = '/og/atlas-share.png';
const FALLBACK_DESCRIPTION =
  '拖动时间轴，看长征、郑和下西洋、丝绸之路、抗日战争等 14 个历史专题的路线在地图上生长，每个事件都附史料来源。';

export interface DocumentMeta {
  title?: string;
  description?: string;
  image?: string;
  url?: string;
}

function upsertMeta(selector: string, attr: 'name' | 'property', key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(selector);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attr, key);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

function absoluteUrl(value: string): string {
  if (/^https?:\/\//i.test(value)) return value;
  return new URL(value, window.location.origin).toString();
}

/**
 * 更新分享卡片所需的 title / description / og 标签。
 *
 * 微信内置浏览器在「发送给朋友」时读取当前文档的 title 与页面图片；
 * 动态更新 title 和 og:image，可以让分享出去的卡片显示专题名与封面，
 * 而不是站点默认标题。没有 JS-SDK 也能生效。
 */
export function useDocumentMeta(meta: DocumentMeta) {
  const { title, description, image, url } = meta;

  useEffect(() => {
    const nextTitle = title?.trim() || SITE_TITLE;
    const nextDescription =
      description?.trim() || FALLBACK_DESCRIPTION;
    const nextImage = absoluteUrl(image?.trim() || FALLBACK_IMAGE);
    const nextUrl = url?.trim() || window.location.href;

    document.title = nextTitle;
    document.documentElement.lang = document.documentElement.lang || 'zh-CN';

    upsertMeta('meta[name="description"]', 'name', 'description', nextDescription);
    upsertMeta('meta[property="og:type"]', 'property', 'og:type', 'website');
    upsertMeta('meta[property="og:site_name"]', 'property', 'og:site_name', SITE_TITLE);
    upsertMeta('meta[property="og:title"]', 'property', 'og:title', nextTitle);
    upsertMeta('meta[property="og:description"]', 'property', 'og:description', nextDescription);
    upsertMeta('meta[property="og:image"]', 'property', 'og:image', nextImage);
    upsertMeta('meta[property="og:url"]', 'property', 'og:url', nextUrl);
    upsertMeta('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image');
    upsertMeta('meta[name="twitter:title"]', 'name', 'twitter:title', nextTitle);
    upsertMeta(
      'meta[name="twitter:description"]',
      'name',
      'twitter:description',
      nextDescription,
    );
    upsertMeta('meta[name="twitter:image"]', 'name', 'twitter:image', nextImage);

    // 部分微信/旧版 WebView 仍读 image_src 作为分享缩略图
    let imageSrc = document.head.querySelector<HTMLLinkElement>('link[rel="image_src"]');
    if (!imageSrc) {
      imageSrc = document.createElement('link');
      imageSrc.rel = 'image_src';
      document.head.appendChild(imageSrc);
    }
    imageSrc.href = nextImage;
  }, [title, description, image, url]);
}
