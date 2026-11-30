/**
 * Web 端地图使用的路线进度与采样。
 * 实现已下沉到 `@atlas/shared`，与移动端共用同一套判定。
 */
export { routeProgress, sampleRouteAt } from '@atlas/shared';
export type { RouteSample } from '@atlas/shared';
