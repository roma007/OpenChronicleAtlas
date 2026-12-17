import type { AtlasEvent, AtlasTime } from '../types';
import { DAY_MS, parseDateString } from '../time/date';

export function eventStart(event: { date: string }): AtlasTime {
  return parseDateString(event.date);
}

/** 无 endDate 的事件视为持续一天 */
export function eventEnd(event: { date: string; endDate?: string }): AtlasTime {
  return event.endDate ? parseDateString(event.endDate) : eventStart(event) + DAY_MS;
}

export function isEventActive(event: AtlasEvent, time: AtlasTime): boolean {
  return eventStart(event) <= time && time <= eventEnd(event);
}

/** 该时间点之前已经发生的事件（含持续事件） */
export function visibleEventsAt(events: AtlasEvent[], time: AtlasTime): AtlasEvent[] {
  return events.filter((event) => eventStart(event) <= time);
}

export interface LatestEventOptions {
  /**
   * 同一开始日有多个事件时，优先结束时间更晚的事件（仍持续更久的一段）。
   * 文字模式的时间轴/跟随相机启用；语音讲解按本段焦点选取，保持默认的稳定顺序。
   */
  preferOngoing?: boolean;
}

/**
 * 时间点之前最近发生的事件；用于高亮与气泡。
 * 默认同一开始日保留传入顺序里的第一个；传入 `preferOngoing` 时改为更晚结束者优先。
 */
export function latestEventAt(
  events: AtlasEvent[],
  time: AtlasTime,
  options: LatestEventOptions = {},
): AtlasEvent | undefined {
  const preferOngoing = options.preferOngoing === true;
  let latest: AtlasEvent | undefined;
  let latestStart = Number.NEGATIVE_INFINITY;
  let latestEnd = Number.NEGATIVE_INFINITY;

  for (const event of events) {
    const start = eventStart(event);
    if (start > time) continue;
    const end = preferOngoing ? eventEnd(event) : start;
    if (
      start > latestStart ||
      (preferOngoing && start === latestStart && end > latestEnd)
    ) {
      latest = event;
      latestStart = start;
      latestEnd = end;
    }
  }

  return latest;
}
