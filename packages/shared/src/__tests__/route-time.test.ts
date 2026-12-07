import { describe, expect, it } from 'vitest';
import type { AtlasDataset, AtlasEvent, AtlasRouteFeature } from '../types';
import { checkDatasetRouteTime, closestRouteApproaches } from '../qa/route-time';

function makeRoute(
  coordinates: [number, number][],
  overrides: Partial<AtlasRouteFeature['properties']> = {},
): AtlasRouteFeature {
  return {
    type: 'Feature',
    geometry: { type: 'LineString', coordinates },
    properties: {
      entityId: 'force',
      startDate: '1935-01-01',
      endDate: '1935-01-11',
      order: 1,
      name: { zh: '测试路线', en: 'Test route' },
      ...overrides,
    },
  };
}

function makeEvent(overrides: Partial<AtlasEvent> = {}): AtlasEvent {
  return {
    id: 'e1',
    atlasId: 'demo',
    name: { zh: '测试事件', en: 'Test event' },
    date: '1935-01-01',
    location: { lng: 0, lat: 0 },
    entityIds: ['force'],
    category: '行军',
    summary: { zh: '摘要', en: 'Summary' },
    ...overrides,
  };
}

function makeDataset(
  routes: AtlasRouteFeature[],
  events: AtlasEvent[],
): AtlasDataset {
  const entity = { id: 'force', name: { zh: '部队', en: 'Force' }, color: '#000000' };
  return {
    manifest: {
      schemaVersion: '1.1.0',
      id: 'demo',
      title: { zh: '示例', en: 'Demo' },
      timeRange: { start: '1935-01-01', end: '1935-12-31' },
      defaultView: { center: [0, 0], zoom: 4 },
      routes: [],
      events: [],
      entities: [entity],
    },
    routes,
    events,
    territories: [],
    regions: [],
    regionIndex: null,
    regionsById: new Map(),
    eventsById: new Map(events.map((event) => [event.id, event])),
    entitiesById: new Map([[entity.id, entity]]),
    eventsByEntity: new Map([['force', events]]),
    warnings: [],
  } as AtlasDataset;
}

describe('closestRouteApproaches', () => {
  it('按弧长把最近点换算成日期', () => {
    const route = makeRoute([
      [0, 0],
      [0, 1],
    ]);
    const [approach] = closestRouteApproaches(route, [0, 0.5], 10);
    expect(approach?.date).toBe('1935-01-06');
    expect(approach?.distanceKm).toBeCloseTo(0, 3);
  });
});

describe('checkDatasetRouteTime', () => {
  it('路线晚于事件日期到达时报出', () => {
    const route = makeRoute([
      [0, 0],
      [0, 1],
    ]);
    const event = makeEvent({
      id: 'late',
      date: '1935-01-06',
      location: { lng: 0, lat: 1 },
    });
    const issues = checkDatasetRouteTime(makeDataset([route], [event]), {
      toleranceDays: 3,
    });
    expect(issues).toHaveLength(1);
    expect(issues[0]?.direction).toBe('late');
    expect(issues[0]?.gapDays).toBe(5);
    expect(issues[0]?.approachDate).toBe('1935-01-11');
  });

  it('路线早于事件日期经过时报出', () => {
    const route = makeRoute([
      [0, 0],
      [0, 1],
    ]);
    const event = makeEvent({
      id: 'early',
      date: '1935-01-11',
      location: { lng: 0, lat: 0.5 },
    });
    const issues = checkDatasetRouteTime(makeDataset([route], [event]), {
      toleranceDays: 3,
    });
    expect(issues).toHaveLength(1);
    expect(issues[0]?.direction).toBe('early');
    expect(issues[0]?.gapDays).toBe(5);
  });

  it('事件落在日期区间内不报', () => {
    const route = makeRoute([
      [0, 0],
      [0, 1],
    ]);
    const event = makeEvent({
      id: 'match',
      date: '1935-01-06',
      location: { lng: 0, lat: 0.5 },
    });
    expect(checkDatasetRouteTime(makeDataset([route], [event]))).toEqual([]);
  });

  it('事件不在路线附近时不报', () => {
    const route = makeRoute([
      [0, 0],
      [0, 1],
    ]);
    const event = makeEvent({ location: { lng: 10, lat: 10 } });
    expect(checkDatasetRouteTime(makeDataset([route], [event]))).toEqual([]);
  });

  it('同一实体另一条路线按时经过时不报', () => {
    const route = makeRoute([
      [0, 0],
      [0, 1],
    ]);
    const alternate = makeRoute(
      [
        [0, 0],
        [0, 1],
      ],
      {
        order: 2,
        startDate: '1935-01-06',
        endDate: '1935-01-06',
      },
    );
    const event = makeEvent({
      id: 'alternate',
      date: '1935-01-06',
      location: { lng: 0, lat: 1 },
    });
    expect(
      checkDatasetRouteTime(makeDataset([route, alternate], [event])),
    ).toEqual([]);
  });

  it('月精度事件按 31 天容忍', () => {
    const route = makeRoute([
      [0, 0],
      [0, 1],
    ]);
    const event = makeEvent({
      id: 'month',
      date: '1935-01-31',
      location: { lng: 0, lat: 1 },
      extensions: { datePrecision: 'month' },
    });
    // 路线 1 月 11 日到达，事件只写到月，20 天的差在月精度内。
    expect(checkDatasetRouteTime(makeDataset([route], [event]))).toEqual([]);
  });

  it('area 路线不参与时间插值', () => {
    const route = makeRoute(
      [
        [0, 0],
        [0, 1],
      ],
      { extensions: { area: true } },
    );
    const event = makeEvent({
      id: 'area',
      date: '1935-01-31',
      location: { lng: 0, lat: 1 },
    });
    expect(checkDatasetRouteTime(makeDataset([route], [event]))).toEqual([]);
  });

  it('跨度超过一个月的战役事件按 30 天容忍', () => {
    const route = makeRoute([
      [0, 0],
      [0, 1],
    ]);
    const event = makeEvent({
      id: 'campaign',
      date: '1935-01-21',
      endDate: '1935-02-20',
      location: { lng: 0, lat: 1 },
    });
    // 路线 1 月 11 日到达，事件 1 月 21 日开始，差 10 天；仍在 30 天战役容忍内。
    expect(checkDatasetRouteTime(makeDataset([route], [event]))).toEqual([]);
  });

  it('路线日期与事件完全不相交时不报', () => {
    const route = makeRoute(
      [
        [0, 0],
        [0, 1],
      ],
      { startDate: '1935-06-01', endDate: '1935-06-11' },
    );
    const event = makeEvent({
      id: 'different-year',
      date: '1935-01-06',
      location: { lng: 0, lat: 1 },
    });
    expect(checkDatasetRouteTime(makeDataset([route], [event]))).toEqual([]);
  });
});
