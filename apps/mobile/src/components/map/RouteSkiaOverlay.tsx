import {
  BlurMask,
  Canvas,
  Circle,
  LinearGradient,
  Path,
  Skia,
  usePathValue,
} from '@shopify/react-native-skia';
import type { SkPath, SkPoint } from '@shopify/react-native-skia';
import type { MapViewRef } from 'expo-gaode-map';
import {
  forwardRef,
  Fragment,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Easing,
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
  withTiming,
  type FrameInfo,
  type SharedValue,
} from 'react-native-reanimated';
import { wgs84ToGcj02, type RouteGeometry } from '@atlas/shared';
import { useAtlasStore } from '../../stores/useAtlasStore';
import { withAlpha } from '../../theme';
import {
  mercator,
  pointAtDistance,
  projectGcj,
  projectRoute,
  solveHomography,
  type Homography,
  type ProjectedRoute,
  type ScreenPoint,
} from './skia-projection';

export interface SkiaRoute {
  key: string;
  geometry: RouteGeometry;
  startDate: number;
  endDate: number;
  color: string;
  strokeWidth: number;
}

export interface SkiaRouteHead {
  key: string;
  /** GCJ-02 经度 */
  lng: number;
  /** GCJ-02 纬度 */
  lat: number;
  color: string;
}

export interface RouteSkiaHandle {
  /** 相机移动/尺寸变化时请求重新反推投影。内部会节流并合并请求。 */
  requestProjection: () => void;
}

interface Props {
  mapRef: React.RefObject<MapViewRef | null>;
  mapSize: { width: number; height: number };
  route: SkiaRoute | null;
  /** 其它进行中路线的线头小圆点（当前事件路线由金色线头单独绘制） */
  heads: SkiaRouteHead[];
}

const SAMPLE_MARGIN = 0.12;
const TRAIL_PIXELS = 150;
const TRAIL_STEP = 4;
const PROJECTION_MIN_GAP_MS = 90;

const GOLD = '#ffcf6e';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function toGcj(lng: number, lat: number): { lng: number; lat: number } {
  const gcj = wgs84ToGcj02(lng, lat);
  return { lng: gcj.lng, lat: gcj.lat };
}

function makeLinePath(points: ScreenPoint[]) {
  const builder = Skia.PathBuilder.Make();
  const first = points[0];
  if (!first) return builder.build();
  builder.moveTo(first.x, first.y);
  for (let index = 1; index < points.length; index += 1) {
    const point = points[index]!;
    builder.lineTo(point.x, point.y);
  }
  return builder.build();
}

function useParticle(
  phase: SharedValue<number>,
  index: number,
  projected: SharedValue<ProjectedRoute | null>,
  progress: SharedValue<number>,
) {
  const x = useDerivedValue(() => {
    const route = projected.value;
    if (!route) return -1000;
    const walked = progress.value * route.total;
    const distance = ((phase.value + index / 3) % 1) * walked;
    return pointAtDistance(route, distance).x;
  });
  const y = useDerivedValue(() => {
    const route = projected.value;
    if (!route) return -1000;
    const walked = progress.value * route.total;
    const distance = ((phase.value + index / 3) % 1) * walked;
    return pointAtDistance(route, distance).y;
  });
  return { x, y };
}

/**
 * Skia 金色光效层：叠在原生高德地图上方。
 *
 * 投影不是每帧算：相机移动时节流调用高德 `getLatLng` 取 4 个屏幕采样点，
 * 反推出单应矩阵；路线点在矩阵变化时才重新投影。拖尾/线头用 Skia 在
 * UI 层绘制，不触发地图覆盖物重建。
 */
export const RouteSkiaOverlay = forwardRef<RouteSkiaHandle, Props>(
  function RouteSkiaOverlay({ mapRef, mapSize, route, heads }, ref) {
    const currentTime = useAtlasStore((state) => state.currentTime);
    const tint = route?.color ?? GOLD;
    const [homography, setHomography] = useState<Homography | null>(null);
    const inFlightRef = useRef(false);
    const pendingRef = useRef(false);
    const lastAtRef = useRef(0);
    const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const updateProjection = useCallback(() => {
      const map = mapRef.current;
      const { width, height } = mapSize;
      if (!map || width <= 0 || height <= 0) return;
      if (inFlightRef.current) {
        pendingRef.current = true;
        return;
      }
      const now = Date.now();
      if (now - lastAtRef.current < PROJECTION_MIN_GAP_MS) {
        pendingRef.current = true;
        return;
      }
      inFlightRef.current = true;
      lastAtRef.current = now;

      const samples: ScreenPoint[] = [
        { x: width * SAMPLE_MARGIN, y: height * SAMPLE_MARGIN },
        { x: width * (1 - SAMPLE_MARGIN), y: height * SAMPLE_MARGIN },
        { x: width * (1 - SAMPLE_MARGIN), y: height * (1 - SAMPLE_MARGIN) },
        { x: width * SAMPLE_MARGIN, y: height * (1 - SAMPLE_MARGIN) },
      ];

      void Promise.all(
        samples.map((point) => map.getLatLng(point).catch(() => null)),
      )
        .then((geos) => {
          if (geos.some((geo) => !geo)) return;
          const source = geos.map((geo) =>
            mercator(geo!.longitude, geo!.latitude),
          ) as Array<[number, number]>;
          const next = solveHomography(source, samples);
          if (next) setHomography(next);
        })
        .finally(() => {
          inFlightRef.current = false;
          if (pendingRef.current) {
            pendingRef.current = false;
            retryTimerRef.current = setTimeout(updateProjection, 120);
          }
        });
    }, [mapRef, mapSize.width, mapSize.height]);

    useImperativeHandle(
      ref,
      () => ({ requestProjection: updateProjection }),
      [updateProjection],
    );

    useEffect(() => {
      retryTimerRef.current = setTimeout(updateProjection, 350);
      const retry = setTimeout(updateProjection, 1400);
      return () => {
        if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
        clearTimeout(retry);
      };
    }, [updateProjection]);

    useEffect(() => {
      updateProjection();
    }, [updateProjection, mapSize.width, mapSize.height, route?.key]);

    const projected = useMemo<ProjectedRoute | null>(() => {
      if (!homography || !route) return null;
      return projectRoute(homography, route.geometry.coordinates, toGcj);
    }, [homography, route?.key]);

    const projectedShared = useSharedValue<ProjectedRoute | null>(null);
    useEffect(() => {
      projectedShared.value = projected;
    }, [projected]);

    const span = route ? route.endDate - route.startDate : 0;
    const progress =
      !route || span <= 0
        ? 0
        : clamp((currentTime - route.startDate) / span, 0, 1);
    const visible = Boolean(
      projected && route && progress > 0.0005 && progress < 0.9995,
    );

    // UI 线程平滑：store 的 currentTime 可能只有 10–30Hz，线头用 withTiming
    // 追到目标进度，Skia 在 UI 线程按 60fps 绘制。
    const progressShared = useSharedValue(progress);
    useEffect(() => {
      progressShared.value = withTiming(progress, {
        duration: 140,
        easing: Easing.linear,
      });
    }, [progress, route?.key]);

    const headX = useDerivedValue(() => {
      const route = projectedShared.value;
      if (!route) return -1000;
      return pointAtDistance(route, progressShared.value * route.total).x;
    });
    const headY = useDerivedValue(() => {
      const route = projectedShared.value;
      if (!route) return -1000;
      return pointAtDistance(route, progressShared.value * route.total).y;
    });

    // 沿线漂移的小光点：phase 在 UI 线程按 60fps 推进
    const phase = useSharedValue(0);
    const pulse = useSharedValue(0);
    const onFrame = useCallback(
      (frame: FrameInfo) => {
        'worklet';
        const dt = frame.timeSincePreviousFrame ?? 16;
        phase.value = (phase.value + dt / 2800) % 1;
        pulse.value = (pulse.value + dt / 2200) % 1;
      },
      [phase, pulse],
    );
    useFrameCallback(onFrame, true);

    // 呼吸环：和拖尾头共用 headX/headY，避免原生 Circle/500ms 进度造成的错位
    const pulseRadius = useDerivedValue(() => 10 + pulse.value * 12);
    const pulseOpacity = useDerivedValue(() => 0.35 * (1 - pulse.value));

    // 拖尾 Path 也在 UI 线程重建，不再依赖 React 的 currentTime 节拍
    const trailPath = usePathValue((builder) => {
      'worklet';
      const route = projectedShared.value;
      if (!route) return;
      const headDistance = progressShared.value * route.total;
      const startDistance = Math.max(0, headDistance - TRAIL_PIXELS);
      const start = pointAtDistance(route, startDistance);
      builder.moveTo(start.x, start.y);
      for (
        let distance = startDistance + TRAIL_STEP;
        distance < headDistance;
        distance += TRAIL_STEP
      ) {
        const point = pointAtDistance(route, distance);
        builder.lineTo(point.x, point.y);
      }
      const end = pointAtDistance(route, headDistance);
      builder.lineTo(end.x, end.y);
    });

    const trailStartVec = useDerivedValue(() => {
      const route = projectedShared.value;
      if (!route) return { x: 0, y: 0 };
      const headDistance = progressShared.value * route.total;
      const start = pointAtDistance(
        route,
        Math.max(0, headDistance - TRAIL_PIXELS),
      );
      return { x: start.x, y: start.y };
    });
    const trailEndVec = useDerivedValue(() => {
      const route = projectedShared.value;
      if (!route) return { x: 0, y: 0 };
      const end = pointAtDistance(route, progressShared.value * route.total);
      return { x: end.x, y: end.y };
    });

    const particle1 = useParticle(phase, 0, projectedShared, progressShared);
    const particle2 = useParticle(phase, 1, projectedShared, progressShared);
    const particle3 = useParticle(phase, 2, projectedShared, progressShared);

    const scene = useMemo(() => {
      if (!projected || !visible) return null;
      return { full: makeLinePath(projected.points) };
    }, [projected, visible]);

    // 所有进行中路线的小线头：按颜色合并成 Path，一组颜色一次 draw call。
    const headPaths = useMemo(() => {
      if (!homography || heads.length === 0) return [];
      const { width, height } = mapSize;
      const groups = new Map<string, ScreenPoint[]>();
      for (const head of heads) {
        const point = projectGcj(homography, head.lng, head.lat);
        if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
        if (
          point.x < -24 ||
          point.y < -24 ||
          point.x > width + 24 ||
          point.y > height + 24
        ) {
          continue;
        }
        const group = groups.get(head.color);
        if (group) group.push(point);
        else groups.set(head.color, [point]);
      }
      return Array.from(groups.entries()).map(([color, points]) => {
        const halo = Skia.PathBuilder.Make();
        const core = Skia.PathBuilder.Make();
        const ring = Skia.PathBuilder.Make();
        for (const point of points) {
          halo.addCircle(point.x, point.y, 5);
          core.addCircle(point.x, point.y, 3.4);
          ring.addCircle(point.x, point.y, 6.2);
        }
        return {
          color,
          halo: halo.build(),
          core: core.build(),
          ring: ring.build(),
        };
      });
    }, [homography, heads, mapSize.height, mapSize.width]);

    const hasHeads = headPaths.length > 0;
    if (!scene && !hasHeads) return null;

    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Canvas style={StyleSheet.absoluteFill}>
          {scene ? (
            /* 已走路线的同色柔光 */
            <Path
              path={scene.full}
              style="stroke"
              strokeWidth={14}
              strokeCap="round"
              strokeJoin="round"
              color={withAlpha(tint, 0.13)}
            >
              <BlurMask blur={8} style="normal" />
            </Path>
          ) : null}

          {/* 其它进行中路线的线头小圆点（当前事件路线由主体色线头单独绘制） */}
          {headPaths.map(({ color, halo, core, ring }) => (
            <Fragment key={color}>
              <Path path={halo} style="fill" color="#f3ead9" opacity={0.92} />
              <Path path={core} style="fill" color={color} />
              <Path
                path={ring}
                style="stroke"
                strokeWidth={1.4}
                color={color}
                opacity={0.55}
              />
            </Fragment>
          ))}

          {scene ? (
            <>
              {/* 主体色拖尾：从线头往回约 150px，透明度向前增强 */}
              <Path
                path={trailPath as unknown as SkPath}
                style="stroke"
                strokeWidth={5}
                strokeCap="round"
                strokeJoin="round"
              >
                <LinearGradient
                  start={trailStartVec as unknown as SkPoint}
                  end={trailEndVec as unknown as SkPoint}
                  colors={[withAlpha(tint, 0), withAlpha(tint, 0.92)]}
                />
                <BlurMask blur={2.2} style="normal" />
              </Path>

              {/* 沿线漂移的小光点，暂停时也能读出方向 */}
              <Circle
                cx={particle1.x}
                cy={particle1.y}
                r={2.4}
                color={withAlpha(tint, 0.6)}
              />
              <Circle
                cx={particle2.x}
                cy={particle2.y}
                r={2.4}
                color={withAlpha(tint, 0.6)}
              />
              <Circle
                cx={particle3.x}
                cy={particle3.y}
                r={2.4}
                color={withAlpha(tint, 0.6)}
              />

              {/* 呼吸环：圆心锁在拖尾头，半径/透明度在 UI 线程推进 */}
              <Circle
                cx={headX}
                cy={headY}
                r={pulseRadius}
                style="stroke"
                strokeWidth={2}
                color={tint}
                opacity={pulseOpacity}
              />

              {/* 线头：外层光晕 + 主体色核心 + 纸色高光 */}
              <Circle
                cx={headX}
                cy={headY}
                r={11}
                color={withAlpha(tint, 0.22)}
              >
                <BlurMask blur={7} style="normal" />
              </Circle>
              <Circle cx={headX} cy={headY} r={5} color={tint} />
              <Circle cx={headX} cy={headY} r={2.6} color={tint} />
            </>
          ) : null}
        </Canvas>
      </View>
    );
  },
);
