import {
  applyEventFilters,
  createViewport,
  eventStart,
  formatDate,
  generateTicks,
  latestEventAt,
  parseDateString,
  ratioToTime,
  resolveLocalized,
  timelineEventMarkers,
  timeToRatio,
  toDateString,
  wgs84ToGcj02,
} from '@atlas/shared';
import type { AtlasEvent, DatePrecision } from '@atlas/shared';
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { usePlayback } from '../../hooks/usePlayback';
import { useI18n } from '../../hooks/useI18n';
import { useAtlasStore, type PlaybackSpeed } from '../../stores/useAtlasStore';

const SPEEDS: PlaybackSpeed[] = [0.5, 1, 2, 4];

export function Timeline() {
  const dataset = useAtlasStore((state) => state.dataset);
  const timeline = useAtlasStore((state) => state.timeline);
  const datePrecision = useAtlasStore((state) => state.datePrecision);
  const currentTime = useAtlasStore((state) => state.currentTime);
  const playing = useAtlasStore((state) => state.playing);
  const speed = useAtlasStore((state) => state.speed);
  const activeEntityIds = useAtlasStore((state) => state.activeEntityIds);
  const filters = useAtlasStore((state) => state.filters);
  const selectEvent = useAtlasStore((state) => state.selectEvent);
  const togglePlay = useAtlasStore((state) => state.togglePlay);
  const pause = useAtlasStore((state) => state.pause);
  const setSpeed = useAtlasStore((state) => state.setSpeed);
  const stepDays = useAtlasStore((state) => state.stepDays);
  const setCurrentTime = useAtlasStore((state) => state.setCurrentTime);
  const setScrubbing = useAtlasStore((state) => state.setScrubbing);
  const setBubbleEvent = useAtlasStore((state) => state.setBubbleEvent);
  const bubbleEventId = useAtlasStore((state) => state.bubbleEventId);
  const requestView = useAtlasStore((state) => state.requestView);

  usePlayback();
  const { locale, t, dateLocale } = useI18n();

  /** 时间轴上的事件标签：主体名在前。圆点只靠颜色区分主体，标签必须自己说清是谁的事件。 */
  const eventLabel = (event: AtlasEvent) => {
    const entity = dataset?.entitiesById.get(event.entityIds[0] ?? '');
    const entityName = entity ? resolveLocalized(entity.name, locale) : '';
    const name = resolveLocalized(event.name, locale);
    return entityName ? `${entityName} · ${name}` : name;
  };

  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const [trackWidth, setTrackWidth] = useState(0);

  useEffect(() => {
    const element = trackRef.current;
    if (!element) return;

    const observer = new ResizeObserver((entries) => {
      setTrackWidth(entries[0]?.contentRect.width ?? 0);
    });
    observer.observe(element);
    setTrackWidth(element.getBoundingClientRect().width);

    return () => observer.disconnect();
  }, [timeline]);

  useEffect(
    () => () => {
      useAtlasStore.getState().setScrubbing(false);
    },
    [],
  );

  // 鼠标在进度条外松开、切走窗口或指针被取消时，也要结束拖动
  useEffect(() => {
    const stop = () => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      setScrubbing(false);
    };
    const stopIfHidden = () => {
      if (document.visibilityState === 'hidden') stop();
    };
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    window.addEventListener('blur', stop);
    document.addEventListener('visibilitychange', stopIfHidden);
    return () => {
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
      window.removeEventListener('blur', stop);
      document.removeEventListener('visibilitychange', stopIfHidden);
    };
  }, [setScrubbing]);

  const viewport = useMemo(
    () => (timeline ? createViewport(timeline, 0) : null),
    [timeline],
  );

  const ticks = useMemo(() => {
    if (!viewport) return [];
    const width = trackWidth || 800;
    return generateTicks(viewport, width, {
      minLabelPx: width < 640 ? 56 : 72,
      locale: dateLocale,
    });
  }, [viewport, trackWidth, dateLocale]);

  const currentEvent = useMemo(() => {
    if (!dataset) return undefined;
    const activeEvents = dataset.events.filter((event) =>
      event.entityIds.some((id) => activeEntityIds.has(id)),
    );
    return latestEventAt(activeEvents, currentTime);
  }, [dataset, activeEntityIds, currentTime]);

  const bubbleEvent = bubbleEventId ? dataset?.eventsById.get(bubbleEventId) : undefined;

  const eventNodes = useMemo(() => {
    if (!dataset || !timeline) return [];
    return applyEventFilters(dataset.events, filters)
      .filter((event) => {
        const start = eventStart(event);
        return (
          start >= timeline.start &&
          start <= timeline.end &&
          event.entityIds.some((id) => activeEntityIds.has(id))
        );
      })
      .sort(
        (a, b) => eventStart(a) - eventStart(b) || a.id.localeCompare(b.id),
      );
  }, [dataset, filters, activeEntityIds, timeline]);

  const { previousEvent, nextEvent } = useMemo(() => {
    let previous: AtlasEvent | undefined;
    let next: AtlasEvent | undefined;
    for (const event of eventNodes) {
      const start = eventStart(event);
      if (start < currentTime) {
        if (!previous || start > eventStart(previous)) previous = event;
      } else if (start > currentTime) {
        next = event;
        break;
      }
    }
    return { previousEvent: previous, nextEvent: next };
  }, [eventNodes, currentTime]);

  const jumpToEvent = (event: AtlasEvent | undefined) => {
    if (!event) return;
    pause();
    setCurrentTime(eventStart(event));
    // 关闭可能已打开的详情栏，改为在进度栏下方显示当前事件信息条
    selectEvent(null);
    const point = wgs84ToGcj02(event.location.lng, event.location.lat);
    const zoom = Math.max(useAtlasStore.getState().mapView?.zoom ?? 6, 6);
    requestView({ lng: point.lng, lat: point.lat, zoom });
    setBubbleEvent(event.id);
  };

  const markers = useMemo(() => {
    if (!dataset || !viewport) return [];
    const events = applyEventFilters(dataset.events, filters).filter((event) =>
      event.entityIds.some((id) => activeEntityIds.has(id)),
    );
    return timelineEventMarkers(events, viewport).filter(
      (marker) => marker.ratio >= 0 && marker.ratio <= 1,
    );
  }, [dataset, filters, activeEntityIds, viewport]);

  if (!dataset || !timeline) return null;

  const ratio = viewport ? timeToRatio(currentTime, viewport) : 0;
  const dateValue = toDateString(currentTime);
  const startYear = new Date(timeline.start).getUTCFullYear();
  const endYear = new Date(timeline.end).getUTCFullYear();
  const yearValue = new Date(currentTime).getUTCFullYear();

  const bubbleEntity = bubbleEvent
    ? dataset.entitiesById.get(bubbleEvent.entityIds[0] ?? '')
    : undefined;
  const bubbleEntityName = bubbleEntity ? resolveLocalized(bubbleEntity.name, locale) : '';
  const bubblePrecision =
    (bubbleEvent?.extensions?.datePrecision as DatePrecision | undefined) ?? datePrecision;

  const seekFromClientX = (clientX: number) => {
    const element = trackRef.current;
    if (!element || !viewport) return;
    const rect = element.getBoundingClientRect();
    if (rect.width === 0) return;
    setCurrentTime(ratioToTime((clientX - rect.left) / rect.width, viewport));
  };

  const stopDrag = () => {
    draggingRef.current = false;
    setScrubbing(false);
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    pause();
    setScrubbing(true);
    draggingRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    seekFromClientX(event.clientX);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    // 在窗口外松开时可能收不到 pointerup，回到条上时按键已经抬起，直接结束
    if (event.pointerType === 'mouse' && event.buttons === 0) {
      stopDrag();
      return;
    }
    seekFromClientX(event.clientX);
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    stopDrag();
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const days = event.shiftKey ? 7 : 1;

    switch (event.key) {
      case 'ArrowLeft':
        event.preventDefault();
        stepDays(-days);
        break;
      case 'ArrowRight':
        event.preventDefault();
        stepDays(days);
        break;
      case 'PageUp':
        event.preventDefault();
        stepDays(30);
        break;
      case 'PageDown':
        event.preventDefault();
        stepDays(-30);
        break;
      case 'Home':
        event.preventDefault();
        pause();
        setCurrentTime(timeline.start);
        break;
      case 'End':
        event.preventDefault();
        pause();
        setCurrentTime(timeline.end);
        break;
      case ' ':
      case 'Spacebar':
        event.preventDefault();
        togglePlay();
        break;
      default:
        break;
    }
  };

  const handleDateChange = (value: string) => {
    if (!value) return;
    try {
      pause();
      setCurrentTime(parseDateString(value));
    } catch {
      // 浏览器日期输入非法时忽略
    }
  };

  return (
    <section
      aria-label={t('timeline.label')}
      className="pointer-events-none absolute inset-x-0 bottom-0 z-30 px-3 pb-3 md:px-6 md:pb-5"
    >
      <div className="pointer-events-auto mx-auto max-w-4xl rounded-2xl border border-ink/10 bg-parchment/95 px-3 py-3 shadow-panel backdrop-blur md:px-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? t('timeline.pause') : t('timeline.play')}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-cinnabar text-parchment shadow-sm transition hover:bg-cinnabar/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cinnabar"
          >
            <span aria-hidden className="text-[13px] leading-none">
              {playing ? '❚❚' : '▶'}
            </span>
          </button>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              aria-label={t('event.previous')}
              title={
                previousEvent
                  ? `${t('event.previous')}：${eventLabel(previousEvent)}`
                  : t('event.previous')
              }
              disabled={!previousEvent}
              onClick={() => jumpToEvent(previousEvent)}
              className="grid h-7 w-7 place-items-center rounded-full border border-ink/15 text-sm leading-none text-ink-soft transition hover:bg-ink/5 disabled:cursor-not-allowed disabled:opacity-35"
            >
              ‹
            </button>
            <button
              type="button"
              aria-label={t('event.next')}
              title={
                nextEvent
                  ? `${t('event.next')}：${eventLabel(nextEvent)}`
                  : t('event.next')
              }
              disabled={!nextEvent}
              onClick={() => jumpToEvent(nextEvent)}
              className="grid h-7 w-7 place-items-center rounded-full border border-ink/15 text-sm leading-none text-ink-soft transition hover:bg-ink/5 disabled:cursor-not-allowed disabled:opacity-35"
            >
              ›
            </button>
          </div>

          <div className="min-w-0 flex-1">
            <div className="relative h-5 text-[11px]">
              <span
                className={`absolute left-0 top-0 -translate-x-1/2 whitespace-nowrap tabular-nums text-ink-soft/60 transition-opacity ${
                  ratio < 0.06 ? 'opacity-0' : 'opacity-100'
                }`}
              >
                {formatDate(viewport?.start ?? timeline.start, dateLocale, datePrecision)}
              </span>
              {/* 事件名改由进度栏下方的信息条提示，这里只保留读屏播报，避免重复 */}
              <span className="sr-only" aria-live="polite" aria-atomic="true">
                {currentEvent ? eventLabel(currentEvent) : ''}
              </span>
              <span
                className={`absolute left-full top-0 hidden -translate-x-1/2 whitespace-nowrap tabular-nums text-ink-soft/60 transition-opacity sm:block ${
                  ratio > 0.94 ? 'opacity-0' : 'opacity-100'
                }`}
              >
                {formatDate(viewport?.end ?? timeline.end, dateLocale, datePrecision)}
              </span>
              {/* 游标日期：跟着进度移动，到两端时与起点/终点日期重合 */}
              <span
                aria-hidden
                className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-full border border-ink/10 bg-parchment px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-ink shadow-sm"
                style={{ left: `${ratio * 100}%` }}
              >
                {formatDate(currentTime, dateLocale, datePrecision)}
              </span>
            </div>

            <div className="relative mt-1 h-4">
              {markers
                .filter((marker) => marker.endRatio > marker.ratio)
                .map((marker) => {
                  const active = marker.event.id === currentEvent?.id;
                  const past = eventStart(marker.event) <= currentTime;
                  return (
                    <div
                      key={`bar-${marker.event.id}`}
                      aria-hidden
                      className={`absolute top-1/2 h-1 -translate-y-1/2 rounded-full ${
                        active
                          ? 'bg-cinnabar/40'
                          : past
                            ? 'bg-cinnabar/20'
                            : 'bg-ink/10'
                      }`}
                      style={{
                        left: `${marker.ratio * 100}%`,
                        width: `${Math.max(0.2, (marker.endRatio - marker.ratio) * 100)}%`,
                      }}
                    />
                  );
                })}
              {markers.map((marker) => {
                const active = marker.event.id === currentEvent?.id;
                const past = eventStart(marker.event) <= currentTime;
                return (
                  <button
                    key={marker.event.id}
                    type="button"
                    aria-label={`${eventLabel(marker.event)}，${formatDate(
                      eventStart(marker.event),
                      dateLocale,
                      datePrecision,
                    )}`}
                    aria-current={active ? 'true' : undefined}
                    title={eventLabel(marker.event)}
                    onClick={() => {
                      pause();
                      setCurrentTime(eventStart(marker.event));
                      selectEvent(marker.event.id);
                    }}
                    className={`absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cinnabar ${
                      active
                        ? 'z-10 scale-150 bg-cinnabar ring-2 ring-cinnabar/20'
                        : past
                          ? 'bg-cinnabar/70 hover:scale-125'
                          : 'bg-ink/25 hover:bg-cinnabar/50'
                    }`}
                    style={{ left: `${marker.ratio * 100}%` }}
                  />
                );
              })}
            </div>

            <div
              ref={trackRef}
              role="slider"
              tabIndex={0}
              aria-label={t('timeline.label')}
              aria-valuemin={viewport?.start ?? timeline.start}
              aria-valuemax={viewport?.end ?? timeline.end}
              aria-valuenow={currentTime}
              aria-valuetext={formatDate(currentTime, dateLocale, datePrecision)}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onKeyDown={handleKeyDown}
              className="relative mt-1 h-10 cursor-pointer touch-none select-none rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cinnabar"
            >
              <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-ink/15" />
              <div
                className="absolute left-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-cinnabar/60"
                style={{ width: `${ratio * 100}%` }}
              />

              {ticks.map((tick) => (
                <div
                  key={tick.time}
                  className="pointer-events-none absolute top-1/2 h-3 -translate-y-1/2"
                  style={{ left: `${tick.ratio * 100}%` }}
                >
                  <span
                    className={`block w-px ${
                      tick.major ? 'h-3 bg-ink/40' : 'h-1.5 bg-ink/20'
                    }`}
                  />
                  {tick.major ? (
                    <span className="absolute bottom-full left-0 -translate-x-1/2 whitespace-nowrap pb-1 text-[10px] leading-none text-ink-soft/70">
                      {tick.label}
                    </span>
                  ) : null}
                </div>
              ))}

              <div
                className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-parchment bg-cinnabar shadow"
                style={{ left: `${ratio * 100}%` }}
              />
            </div>
          </div>

          <div className="hidden shrink-0 items-center gap-1 sm:flex">
            {SPEEDS.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={speed === value}
                onClick={() => setSpeed(value)}
                className={`rounded-full px-2 py-1 text-[11px] tabular-nums transition ${
                  speed === value
                    ? 'bg-cinnabar text-parchment'
                    : 'text-ink-soft hover:bg-ink/5'
                }`}
              >
                {value}x
              </button>
            ))}
          </div>
        </div>

        <div className="mt-2 grid grid-cols-2 items-center gap-x-3">
          <div className="flex min-w-0 items-center justify-end">
            {bubbleEvent ? (
              <div className="min-w-0 max-w-full text-right">
                <p className="truncate font-serif text-sm font-semibold text-ink">
                  {resolveLocalized(bubbleEvent.name, locale)}
                </p>
                <p className="mt-0.5 flex items-center justify-end gap-1.5 text-[10px] tabular-nums text-ink-soft/70">
                  {bubbleEntityName ? (
                    <span
                      className="inline-flex shrink-0 items-center gap-1 font-semibold"
                      style={{ color: bubbleEntity?.color }}
                    >
                      <span
                        aria-hidden
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: bubbleEntity?.color }}
                      />
                      {bubbleEntityName}
                    </span>
                  ) : null}
                  <span className="truncate">
                    {formatDate(eventStart(bubbleEvent), dateLocale, bubblePrecision)}
                  </span>
                </p>
              </div>
            ) : null}
          </div>

          <div className="flex min-w-0 items-center gap-2">
            {bubbleEvent ? (
              <button
                type="button"
                onClick={() => {
                  pause();
                  selectEvent(bubbleEvent.id);
                  setBubbleEvent(null);
                }}
                className="shrink-0 rounded-full bg-cinnabar px-3 py-1 text-[11px] text-parchment transition hover:bg-cinnabar/90"
              >
                {t('common.viewDetails')}
              </button>
            ) : null}

            {datePrecision === 'year' ? (
              <input
                type="number"
                aria-label={t('timeline.jumpToYear')}
                min={startYear}
                max={endYear}
                value={yearValue}
                onChange={(event) => {
                  const year = Number(event.target.value);
                  if (!Number.isFinite(year)) return;
                  pause();
                  setCurrentTime(
                    Date.UTC(
                      Math.min(endYear, Math.max(startYear, Math.trunc(year))),
                      0,
                      1,
                    ),
                  );
                }}
                className="ml-auto hidden w-20 rounded-md border border-ink/15 bg-parchment px-2 py-1 text-[11px] text-ink-soft focus:border-cinnabar/50 focus:outline-none md:block"
              />
            ) : (
              <input
                type="date"
                aria-label={t('timeline.jumpToDate')}
                min={toDateString(timeline.start)}
                max={toDateString(timeline.end)}
                value={dateValue}
                onChange={(event) => handleDateChange(event.target.value)}
                className="ml-auto hidden rounded-md border border-ink/15 bg-parchment px-2 py-1 text-[11px] text-ink-soft focus:border-cinnabar/50 focus:outline-none md:block"
              />
            )}
          </div>
        </div>

        <div className="mt-1 flex items-center gap-1 sm:hidden">
          {SPEEDS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={speed === value}
              onClick={() => setSpeed(value)}
              className={`rounded-full px-2 py-1 text-[10px] tabular-nums transition ${
                speed === value
                  ? 'bg-cinnabar text-parchment'
                  : 'text-ink-soft hover:bg-ink/5'
              }`}
            >
              {value}x
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
