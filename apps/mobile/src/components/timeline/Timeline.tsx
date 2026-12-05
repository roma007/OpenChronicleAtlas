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
  type AtlasEvent,
  type Timeline as AtlasTimeline,
} from '@atlas/shared';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  PanResponder,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnimatedPressable } from '../common/AnimatedPressable';
import { OptionSheet } from '../common/OptionSheet';
import { Reveal } from '../common/Reveal';
import { usePlayback } from '../../hooks/usePlayback';
import { useI18n } from '../../hooks/useI18n';
import { useAtlasStore, type PlaybackSpeed } from '../../stores/useAtlasStore';
import { colors, radii, spacing } from '../../theme';

const SPEEDS: PlaybackSpeed[] = [0.5, 1, 2, 4];

export function Timeline({ tabs }: { tabs?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const dataset = useAtlasStore((state) => state.dataset);
  const timeline = useAtlasStore((state) => state.timeline);
  // 时间轴只需要显示到日期；跟随播放时按 200ms 节拍刷新即可，
  // 避免整条事件刻度条跟着 30fps 重渲染、和地图抢 JS 线程。
  const currentTime = useAtlasStore(
    (state) => Math.floor(state.currentTime / 200) * 200,
  );
  const playing = useAtlasStore((state) => state.playing);
  const speed = useAtlasStore((state) => state.speed);
  const activeEntityIds = useAtlasStore((state) => state.activeEntityIds);
  const filters = useAtlasStore((state) => state.filters);
  const togglePlay = useAtlasStore((state) => state.togglePlay);
  const pause = useAtlasStore((state) => state.pause);
  const setSpeed = useAtlasStore((state) => state.setSpeed);
  const setCurrentTime = useAtlasStore((state) => state.setCurrentTime);
  const selectEvent = useAtlasStore((state) => state.selectEvent);

  usePlayback();
  const { locale, t, dateLocale } = useI18n();

  const [width, setWidth] = useState(0);
  const widthRef = useRef(0);
  const [dateDraft, setDateDraft] = useState('');
  const [speedOpen, setSpeedOpen] = useState(false);

  const viewport = useMemo(
    () => (timeline ? createViewport(timeline, 0) : null),
    [timeline],
  );

  const viewportRef = useRef<AtlasTimeline | null>(viewport);
  viewportRef.current = viewport;

  const seekFromX = (x: number) => {
    const vp = viewportRef.current;
    if (!vp || widthRef.current <= 0) return;
    setCurrentTime(ratioToTime(Math.min(1, Math.max(0, x / widthRef.current)), vp));
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (event) => {
          pause();
          seekFromX(event.nativeEvent.locationX);
        },
        onPanResponderMove: (event) => {
          seekFromX(event.nativeEvent.locationX);
        },
        onPanResponderRelease: () => {},
      }),
    [pause],
  );

  const ticks = useMemo(() => {
    if (!viewport) return [];
    return generateTicks(viewport, width || 340, { minLabelPx: 56, locale: dateLocale });
  }, [viewport, width, dateLocale]);

  const currentEvent = useMemo(() => {
    if (!dataset) return undefined;
    const events = applyEventFilters(dataset.events, filters).filter(
      (event) =>
        event.entityIds.some((id) => activeEntityIds.has(id)) &&
        parseDateString(event.date) <= currentTime,
    );
    return latestEventAt(events, currentTime);
  }, [dataset, filters, activeEntityIds, currentTime]);

  const currentEntity = currentEvent
    ? dataset?.entitiesById.get(currentEvent.entityIds[0] ?? '')
    : undefined;

  const markers = useMemo(() => {
    if (!dataset || !viewport) return [];
    const events = applyEventFilters(dataset.events, filters).filter((event) =>
      event.entityIds.some((id) => activeEntityIds.has(id)),
    );
    return timelineEventMarkers(events, viewport).filter(
      (marker) => marker.ratio >= 0 && marker.ratio <= 1,
    );
  }, [dataset, filters, activeEntityIds, viewport]);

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
    selectEvent(event.id);
  };

  const ratio = viewport ? timeToRatio(currentTime, viewport) : 0;
  const dateValue = toDateString(currentTime);
  const visibleMarkers = markers;

  useEffect(() => {
    setDateDraft(dateValue);
  }, [dateValue]);

  if (!dataset || !timeline) return null;

  return (
    <Reveal
      style={[styles.container, { paddingBottom: Math.max(insets.bottom, 12) }]}
      offset={16}
    >
      <View style={[styles.panel, tabs ? styles.panelWithTabs : null]}>
        {tabs || currentEvent ? (
          <View style={styles.tabsRow}>
            {tabs ? <View style={styles.tabs}>{tabs}</View> : null}
            <View style={styles.infoBlock}>
              {currentEvent ? (
                <>
                  {currentEntity ? (
                    <View style={styles.entityRow}>
                      <View
                        style={[
                          styles.entityDot,
                          { backgroundColor: currentEntity.color },
                        ]}
                      />
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.entityName,
                          { color: currentEntity.color },
                        ]}
                      >
                        {resolveLocalized(currentEntity.name, locale)}
                      </Text>
                    </View>
                  ) : null}
                  <Text numberOfLines={2} style={styles.eventTitle}>
                    {resolveLocalized(currentEvent.name, locale)}
                  </Text>
                </>
              ) : null}
            </View>
            {currentEvent ? (
              <AnimatedPressable
                style={styles.detailButton}
                onPress={() => {
                  pause();
                  selectEvent(currentEvent.id);
                }}
                accessibilityRole="button"
                accessibilityLabel={t('common.viewDetails')}
              >
                <Text style={styles.detailText}>{t('common.viewDetails')}</Text>
              </AnimatedPressable>
            ) : null}
          </View>
        ) : null}

        <View style={styles.topRow}>
          <AnimatedPressable
            style={styles.playButton}
            onPress={togglePlay}
            accessibilityRole="button"
            accessibilityLabel={playing ? t('timeline.pause') : t('timeline.play')}
          >
            <Text style={styles.playIcon}>{playing ? '❚❚' : '▶'}</Text>
          </AnimatedPressable>

          <View style={styles.eventNav}>
            <AnimatedPressable
              onPress={() => jumpToEvent(previousEvent)}
              disabled={!previousEvent}
              style={[styles.navButton, !previousEvent && styles.navButtonDisabled]}
              accessibilityRole="button"
              accessibilityLabel={t('event.previous')}
              accessibilityHint={
                previousEvent ? resolveLocalized(previousEvent.name, locale) : undefined
              }
            >
              <Text style={styles.navButtonText}>‹</Text>
            </AnimatedPressable>
            <AnimatedPressable
              onPress={() => jumpToEvent(nextEvent)}
              disabled={!nextEvent}
              style={[styles.navButton, !nextEvent && styles.navButtonDisabled]}
              accessibilityRole="button"
              accessibilityLabel={t('event.next')}
              accessibilityHint={nextEvent ? resolveLocalized(nextEvent.name, locale) : undefined}
            >
              <Text style={styles.navButtonText}>›</Text>
            </AnimatedPressable>
          </View>

          <View style={styles.main}>
            <View style={styles.labelRow}>
              <Text style={styles.dateLabel}>{formatDate(currentTime, dateLocale)}</Text>
            </View>

            <View style={styles.markerLane}>
              {visibleMarkers
                .filter((marker) => marker.endRatio > marker.ratio)
                .map((marker) => {
                  const active = marker.event.id === currentEvent?.id;
                  const past = eventStart(marker.event) <= currentTime;
                  return (
                    <View
                      key={`bar-${marker.event.id}`}
                      style={[
                        styles.markerBar,
                        active
                          ? styles.markerBarActive
                          : past
                            ? styles.markerBarPast
                            : styles.markerBarFuture,
                        {
                          left: `${marker.ratio * 100}%`,
                          width: `${Math.max(0.2, (marker.endRatio - marker.ratio) * 100)}%`,
                        },
                      ]}
                    />
                  );
                })}
              {visibleMarkers.map((marker) => {
                const active = marker.event.id === currentEvent?.id;
                const past = eventStart(marker.event) <= currentTime;
                return (
                  <AnimatedPressable
                    key={marker.event.id}
                    onPress={() => {
                      pause();
                      setCurrentTime(eventStart(marker.event));
                      selectEvent(marker.event.id);
                    }}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`${resolveLocalized(marker.event.name, locale)}，${formatDate(
                      eventStart(marker.event),
                      dateLocale,
                    )}`}
                    style={[
                      styles.marker,
                      past ? styles.markerPast : styles.markerFuture,
                      active && styles.markerActive,
                      { left: `${marker.ratio * 100}%` },
                    ]}
                  />
                );
              })}
            </View>

            <View
              style={styles.track}
              onLayout={(event) => {
                const next = event.nativeEvent.layout.width;
                widthRef.current = next;
                setWidth(next);
              }}
              {...panResponder.panHandlers}
            >
              <View style={styles.trackBg} />
              <View style={[styles.trackFill, { width: `${ratio * 100}%` }]} />
              {ticks.map((tick) => (
                <View
                  key={tick.time}
                  style={[styles.tick, { left: `${tick.ratio * 100}%` }]}
                  pointerEvents="none"
                >
                  <View style={tick.major ? styles.tickMajor : styles.tickMinor} />
                  {tick.major ? <Text style={styles.tickLabel}>{tick.label}</Text> : null}
                </View>
              ))}
              <View style={[styles.thumb, { left: `${ratio * 100}%` }]} pointerEvents="none" />
            </View>
          </View>
        </View>

        <View style={styles.bottomRow}>
          <TextInput
            value={dateDraft}
            onChangeText={setDateDraft}
            onEndEditing={() => {
              try {
                pause();
                setCurrentTime(parseDateString(dateDraft));
              } catch {
                setDateDraft(dateValue);
              }
            }}
            style={styles.dateInput}
            keyboardType="numbers-and-punctuation"
            accessibilityLabel={t('timeline.jumpToDate')}
          />

          <AnimatedPressable
            style={styles.speedSelect}
            onPress={() => setSpeedOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={t('timeline.speed')}
          >
            <Text style={styles.speedSelectText}>{speed}x</Text>
            <Text style={styles.speedChevron}>▾</Text>
          </AnimatedPressable>
        </View>
      </View>

      <OptionSheet
        visible={speedOpen}
        title={t('timeline.speed')}
        options={SPEEDS.map((value) => ({ value, label: `${value}x` }))}
        value={speed}
        onSelect={setSpeed}
        onClose={() => setSpeedOpen(false)}
      />
    </Reveal>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.md,
  },
  panel: {
    backgroundColor: colors.parchment + 'F2',
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.ink + '14',
    padding: spacing.md,
    gap: spacing.sm,
  },
  panelWithTabs: {
    height: 180,
    justifyContent: 'space-between',
    gap: 0,
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 40,
  },
  tabs: { flexShrink: 0 },
  infoBlock: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '100%',
  },
  entityDot: { width: 6, height: 6, borderRadius: 3 },
  entityName: { fontSize: 10, fontWeight: '600' },
  eventTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.ink,
    textAlign: 'center',
  },
  detailButton: {
    flexShrink: 0,
    borderRadius: radii.pill,
    backgroundColor: colors.cinnabar,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  detailText: { fontSize: 10, color: colors.parchment },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  playButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.cinnabar,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playIcon: { color: colors.parchment, fontSize: 13 },
  eventNav: { flexDirection: 'row', gap: 4 },
  navButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.ink + '26',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navButtonDisabled: { opacity: 0.35 },
  navButtonText: { fontSize: 14, lineHeight: 16, color: colors.inkSoft },
  main: { flex: 1 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  dateLabel: { fontSize: 11, color: colors.ink, fontWeight: '600' },
  markerLane: { height: 14, marginTop: 2 },
  markerBar: {
    position: 'absolute',
    top: 5,
    height: 3,
    borderRadius: 2,
    minWidth: 2,
  },
  markerBarPast: { backgroundColor: colors.cinnabar + '33' },
  markerBarFuture: { backgroundColor: colors.ink + '18' },
  markerBarActive: { backgroundColor: colors.cinnabar + '66' },
  marker: {
    position: 'absolute',
    top: 4,
    width: 8,
    height: 8,
    borderRadius: 4,
    marginLeft: -4,
  },
  markerPast: { backgroundColor: colors.cinnabar + 'B3' },
  markerFuture: { backgroundColor: colors.ink + '33' },
  markerActive: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginLeft: -6,
    top: 2,
    backgroundColor: colors.cinnabar,
    borderWidth: 2,
    borderColor: colors.ochre,
  },
  track: { height: 38, marginTop: 2, justifyContent: 'center' },
  trackBg: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.ink + '18',
  },
  trackFill: {
    position: 'absolute',
    left: 0,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.cinnabar + 'AA',
  },
  tick: { position: 'absolute', top: 0, bottom: 0, width: 1 },
  tickMajor: { position: 'absolute', top: 22, height: 8, width: 1, backgroundColor: colors.ink + '55' },
  tickMinor: { position: 'absolute', top: 24, height: 5, width: 1, backgroundColor: colors.ink + '25' },
  tickLabel: {
    position: 'absolute',
    top: 2,
    fontSize: 8,
    color: colors.inkSoft,
    width: 40,
    marginLeft: -20,
    textAlign: 'center',
  },
  thumb: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.cinnabar,
    borderWidth: 2,
    borderColor: colors.parchment,
    marginLeft: -8,
    top: 11,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  dateInput: {
    borderWidth: 1,
    borderColor: colors.ink + '18',
    borderRadius: radii.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 11,
    color: colors.inkSoft,
    minWidth: 100,
  },
  speedSelect: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: colors.ink + '18',
    borderRadius: radii.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
    minWidth: 48,
    justifyContent: 'center',
  },
  speedSelectText: { fontSize: 11, color: colors.inkSoft },
  speedChevron: { fontSize: 9, color: colors.inkSoft },
});
