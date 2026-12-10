import { describe, expect, it } from 'vitest';
import {
  buildRouteDisplayGeometry,
  isRouteSmoothable,
  smoothRouteCoordinates,
  type RouteCurveStrength,
} from '../timeline/route';
import type { AtlasRouteFeature } from '../types';

function route(
  coordinates: [number, number][],
  segmentType: AtlasRouteFeature['properties']['segmentType'] = 'advance',
  extensions: Record<string, unknown> = {},
): AtlasRouteFeature {
  return {
    type: 'Feature',
    geometry: { type: 'LineString', coordinates },
    properties: {
      entityId: 'test',
      startDate: '1935-01-01',
      endDate: '1935-01-02',
      order: 1,
      segmentType,
      extensions,
    },
  };
}

describe('route smoothing', () => {
  const line: [number, number][] = [
    [110, 30],
    [111, 31],
    [113, 31],
    [114, 29],
  ];

  it('keeps endpoints and adds intermediate points', () => {
    for (const strength of ['light', 'medium', 'strong'] as RouteCurveStrength[]) {
      const smoothed = smoothRouteCoordinates(line, strength);
      expect(smoothed[0]).toEqual(line[0]);
      expect(smoothed.at(-1)).toEqual(line.at(-1));
      expect(smoothed.length).toBeGreaterThan(line.length);
    }
  });

  it('off returns the original line', () => {
    expect(smoothRouteCoordinates(line, 'off')).toBe(line);
  });

  it('does not curve two-point routes', () => {
    const two: [number, number][] = [
      [110, 30],
      [111, 31],
    ];
    expect(smoothRouteCoordinates(two, 'strong')).toBe(two);
  });

  it('only smooths land movement lines', () => {
    expect(isRouteSmoothable(route(line))).toBe(true);
    expect(isRouteSmoothable(route(line, 'retreat'))).toBe(true);
    expect(isRouteSmoothable(route(line, 'counterattack'))).toBe(true);
    expect(isRouteSmoothable(route(line, 'detachment'))).toBe(true);
    expect(isRouteSmoothable(route(line, 'defense'))).toBe(false);
    expect(isRouteSmoothable(route(line, 'naval'))).toBe(false);
    expect(isRouteSmoothable(route(line, 'supply'))).toBe(false);
    expect(isRouteSmoothable(route(line, 'canal'))).toBe(false);
    expect(isRouteSmoothable(route(line, 'advance', { static: true }))).toBe(false);
    expect(isRouteSmoothable(route(line, 'advance', { area: true }))).toBe(false);
  });

  it('builds display geometry with the same endpoints', () => {
    const feature = route(line);
    for (const strength of ['light', 'medium', 'strong'] as RouteCurveStrength[]) {
      const geometry = buildRouteDisplayGeometry(feature, strength);
      expect(geometry.coordinates[0]).toEqual(line[0]);
      expect(geometry.coordinates.at(-1)).toEqual(line.at(-1));
      expect(geometry.totalLength).toBeGreaterThan(0);
      expect(geometry.cumulative).toHaveLength(geometry.coordinates.length);
    }
  });

  it('keeps defense geometry untouched', () => {
    const feature = route(line, 'defense');
    const geometry = buildRouteDisplayGeometry(feature, 'strong');
    expect(geometry.coordinates).toBe(feature.geometry.coordinates);
  });

  it('defaults to strong', () => {
    const feature = route(line);
    expect(buildRouteDisplayGeometry(feature).coordinates).toEqual(
      buildRouteDisplayGeometry(feature, 'strong').coordinates,
    );
  });
});
