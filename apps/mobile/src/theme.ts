export const colors = {
  ink: '#231c15',
  inkSoft: '#4a3d30',
  parchment: '#f3ead9',
  parchmentDeep: '#e6d8c0',
  cinnabar: '#8c2f24',
  ochre: '#b8863b',
  moss: '#5b7f6b',
  white: '#ffffff',
  overlay: 'rgba(35, 28, 21, 0.45)',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
};

export const radii = {
  sm: 8,
  md: 12,
  lg: 18,
  pill: 999,
};

/** 动效时长（毫秒），与 Web 端 globals.css 的 120ms / 200ms 过渡基准对齐。 */
export const motion = {
  fast: 120,
  base: 200,
  slow: 320,
  pressScale: 0.97,
};

/** 十六进制色 + 透明度转成 rgba，高德覆盖物只认单一颜色值。 */
export function withAlpha(hex: string, alpha: number): string {
  const match = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return hex;
  const value = Number.parseInt(match[1]!, 16);
  return `rgba(${(value >> 16) & 255},${(value >> 8) & 255},${value & 255},${alpha})`;
}

type Rgb = [number, number, number];

const PAPER_RGB: Rgb = [250, 246, 238];
const INK_RGB: Rgb = [43, 36, 29];

function toRgb(hex: string): Rgb {
  const match = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return [140, 47, 36];
  const value = Number.parseInt(match[1]!, 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function mixRgb(a: Rgb, b: Rgb, ratio: number): Rgb {
  return [
    Math.round(a[0] + (b[0] - a[0]) * ratio),
    Math.round(a[1] + (b[1] - a[1]) * ratio),
    Math.round(a[2] + (b[2] - a[2]) * ratio),
  ];
}

function rgba(rgb: Rgb, alpha = 1): string {
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;
}

function luminance([r, g, b]: Rgb): number {
  const channel = (value: number) => {
    const v = value / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export interface LabelPalette {
  /** 非当前事件的浅染底 */
  tint: string;
  border: string;
  /** 非当前事件的主体名颜色 */
  accent: string;
  /** 当前事件的实底 */
  solid: string;
  onSolid: string;
  onSolidSub: string;
}

/** 与 Web 的 labelPalette 同一套算法：标签底色跟随主体，浅色主体自动换深字。 */
export function labelPalette(hex: string): LabelPalette {
  const rgb = toRgb(hex);
  const light = luminance(rgb) > 0.2;
  return {
    tint: rgba(mixRgb(rgb, PAPER_RGB, 0.86), 0.96),
    border: rgba(rgb, 0.5),
    accent: light ? rgba(mixRgb(rgb, INK_RGB, 0.55)) : rgba(rgb),
    solid: rgba(rgb),
    onSolid: light ? '#2b241d' : '#faf6ee',
    onSolidSub: light
      ? rgba(mixRgb(rgb, INK_RGB, 0.45), 0.9)
      : rgba(mixRgb(rgb, [255, 255, 255], 0.55), 0.95),
  };
}

/** Web 墨卡托下 1 像素对应的地面米数，用于把屏幕上的动画尺寸换算成高德圆的半径。 */
export function metersPerPixel(latitude: number, zoom: number): number {
  return (156_543.03392 * Math.cos((latitude * Math.PI) / 180)) / 2 ** zoom;
}
