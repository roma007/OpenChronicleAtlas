import {
  activeStoryPartIndex,
  buildStorySubtitleParts,
  flattenStory,
  formatDate,
  formatStoryClock,
  parseDateString,
  resolveLocalized,
  storyCameraCues,
  storyFileSchema,
  storyTimingPath,
  wgs84ToGcj02,
  type FlatStorySegment,
  type StoryCameraCue,
  type StoryFile,
  type StorySegment,
  type StoryTimingFile,
} from '@atlas/shared';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dataUrl, fetchDataJson } from '../../data/client';
import { useI18n } from '../../hooks/useI18n';
import { useAtlasStore } from '../../stores/useAtlasStore';
import { colors, radii, spacing } from '../../theme';
import { AnimatedPressable } from '../common/AnimatedPressable';

const SPEEDS = [0.75, 1, 1.25, 1.5] as const;

const HISTORY_ZOOM = 7;

/** 讲解播放期间的常亮锁标识，释放时用同一个 tag。 */
const KEEP_AWAKE_TAG = 'atlas-story-playback';

/** 全片进度条：点按或拖动都换算成 0—1，松手才提交定位。 */
function StorySeekBar({
  value,
  max,
  onSeek,
}: {
  value: number;
  max: number;
  onSeek: (seconds: number) => void;
}) {
  const [width, setWidth] = useState(0);
  const widthRef = useRef(0);
  const startRatioRef = useRef(0);
  const [dragRatio, setDragRatio] = useState<number | null>(null);
  const dragRatioRef = useRef<number | null>(null);
  const limitRef = useRef(max);
  limitRef.current = max;
  const onSeekRef = useRef(onSeek);
  onSeekRef.current = onSeek;

  const updateDrag = (ratio: number | null) => {
    dragRatioRef.current = ratio;
    setDragRatio(ratio);
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (event) => {
          const w = widthRef.current;
          if (w <= 0) return;
          const ratio = Math.min(1, Math.max(0, event.nativeEvent.locationX / w));
          startRatioRef.current = ratio;
          updateDrag(ratio);
        },
        onPanResponderMove: (_event, gesture) => {
          const w = widthRef.current;
          if (w <= 0) return;
          updateDrag(
            Math.min(1, Math.max(0, startRatioRef.current + gesture.dx / w)),
          );
        },
        onPanResponderRelease: () => {
          const ratio = dragRatioRef.current;
          updateDrag(null);
          if (ratio !== null) onSeekRef.current(ratio * limitRef.current);
        },
        onPanResponderTerminate: () => updateDrag(null),
      }),
    [],
  );

  const ratio =
    dragRatio ?? (max > 0 ? Math.min(1, Math.max(0, value / max)) : 0);

  return (
    <View
      {...panResponder.panHandlers}
      onLayout={(event) => {
        const next = event.nativeEvent.layout.width;
        widthRef.current = next;
        setWidth(next);
      }}
      style={styles.seekHit}
      accessibilityRole="adjustable"
      accessibilityValue={{ min: 0, max: Math.round(max), now: Math.round(value) }}
    >
      <View style={styles.seekTrack}>
        <View style={[styles.seekFill, { width: `${ratio * 100}%` }]} />
      </View>
      <View style={[styles.seekThumb, { left: Math.max(0, ratio * width - 7) }]} />
    </View>
  );
}

export function StorySheet({ onClose }: { onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const dataset = useAtlasStore((state) => state.dataset);
  const pause = useAtlasStore((state) => state.pause);
  const setCurrentTime = useAtlasStore((state) => state.setCurrentTime);
  const requestView = useAtlasStore((state) => state.requestView);
  const selectEvent = useAtlasStore((state) => state.selectEvent);
  const setBubbleEvent = useAtlasStore((state) => state.setBubbleEvent);
  const { locale, t, dateLocale } = useI18n();

  const [story, setStory] = useState<StoryFile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [durations, setDurations] = useState<number[]>([]);
  const [timingCache, setTimingCache] = useState<Record<string, StoryTimingFile>>({});
  const [speed, setSpeed] = useState<number>(1);
  const [displayTime, setDisplayTime] = useState(0);
  const [focusEventId, setFocusEventId] = useState<string | null>(null);
  const [seekPreview, setSeekPreview] = useState<number | null>(null);
  const [chapterOpen, setChapterOpen] = useState(false);

  const atlasId = dataset?.manifest.id ?? 'long-march';

  const flat = useMemo<FlatStorySegment[]>(
    () => (story ? flattenStory(story) : []),
    [story],
  );
  const current = flat[index];

  const audioSource = useMemo(
    () =>
      current
        ? { uri: dataUrl(`${atlasId}/${current.segment.audio}`) }
        : null,
    [atlasId, current?.segment.id],
  );
  const player = useAudioPlayer(audioSource, { updateInterval: 200 });
  const status = useAudioPlayerStatus(player);

  // expo-audio 换源后的一两帧里仍会返回上一段播放器的状态（status.id 属于旧实例）。
  // 若直接使用，旧的 didJustFinish 会把新段瞬间跳过去（真机表现为「一闪而过、没有声音」）。
  // 这里只信任 id 与当前播放器一致的状态。
  const statusLive = status.id === player.id;
  const isLoaded = statusLive && status.isLoaded;
  const isPlaying = statusLive && status.playing;
  const duration = statusLive ? status.duration : 0;
  const currentTime = statusLive ? status.currentTime : 0;
  const didJustFinish = statusLive && status.didJustFinish;

  const cueIndexRef = useRef(-1);
  const pendingSeekRef = useRef<number | null>(null);
  const autoPlayRef = useRef(false);
  const appliedPlayerRef = useRef<string | null>(null);
  const finishedSegmentRef = useRef<string | null>(null);
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  }, []);

  // 讲解播放中禁止自动熄屏；暂停、播完或关闭讲解后恢复系统策略。
  useEffect(() => {
    if (!isPlaying) return;
    let cancelled = false;
    void activateKeepAwakeAsync(KEEP_AWAKE_TAG)
      .then(() => {
        // 激活是异步的：若期间已经暂停，立刻把锁释放掉，避免屏幕被永久点亮。
        if (cancelled) void deactivateKeepAwake(KEEP_AWAKE_TAG);
      })
      .catch(() => {
        // 平台不支持时静默降级，不影响播放。
      });
    return () => {
      cancelled = true;
      void deactivateKeepAwake(KEEP_AWAKE_TAG);
    };
  }, [isPlaying]);

  // 加载故事文件
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchDataJson<unknown>(`${atlasId}/stories/${atlasId}.json`)
      .then((raw) => {
        if (cancelled) return;
        setStory(storyFileSchema.parse(raw));
        setIndex(0);
      })
      .catch((loadError: Error) => {
        if (!cancelled) setError(loadError.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [atlasId]);

  // 故事加载后一次性取回全部时间戳：校准全片时长，也避免切段时字幕空窗。
  useEffect(() => {
    if (!story) return;
    const segments = flattenStory(story).map((entry) => entry.segment);
    setDurations(
      segments.map((segment) =>
        Math.max(4, resolveLocalized(segment.text, 'zh').length / 4.5),
      ),
    );
    setTimingCache({});
    let cancelled = false;
    Promise.all(
      segments.map((segment) =>
        fetchDataJson<StoryTimingFile>(`${atlasId}/${storyTimingPath(segment)}`).catch(
          () => null,
        ),
      ),
    ).then((list) => {
      if (cancelled) return;
      const cache: Record<string, StoryTimingFile> = {};
      list.forEach((item, position) => {
        const segment = segments[position];
        if (!segment || !item?.cues?.length) return;
        cache[segment.id] = item;
      });
      setTimingCache(cache);
      setDurations((previous) => {
        const next = [...previous];
        list.forEach((item, position) => {
          if (item?.durationMs && item.durationMs > 0) {
            next[position] = item.durationMs / 1000;
          }
        });
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [atlasId, story]);

  const seekMapToSegment = useCallback(
    (segment: StorySegment) => {
      pause();
      selectEvent(null);
      setBubbleEvent(null);
      const time = parseDateString(segment.atlasTime);
      setCurrentTime(time);
      setDisplayTime(time);
      setFocusEventId(segment.eventIds[0] ?? null);
      cueIndexRef.current = -1;

      const event = dataset?.eventsById.get(segment.eventIds[0] ?? '');
      if (event) {
        const point = wgs84ToGcj02(event.location.lng, event.location.lat);
        requestView({
          lng: point.lng,
          lat: point.lat,
          zoom: segment.camera?.zoom ?? HISTORY_ZOOM,
        });
      }
    },
    [dataset, pause, requestView, selectEvent, setBubbleEvent, setCurrentTime],
  );

  // 切段：定位地图与时间，并清掉上一段遗留的自动播放/结束标记。
  useEffect(() => {
    if (!current) return;
    seekMapToSegment(current.segment);
    appliedPlayerRef.current = null;
    finishedSegmentRef.current = null;
    setSeekPreview(null);
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  }, [current?.segment.id, seekMapToSegment]);

  // 新音频加载完成后：应用跨段定位，并按需自动播放。
  useEffect(() => {
    if (!current || !isLoaded) return;
    if (appliedPlayerRef.current === player.id) return;
    appliedPlayerRef.current = player.id;

    const shouldPlay = autoPlayRef.current;
    autoPlayRef.current = false;

    if (pendingSeekRef.current !== null) {
      const target = pendingSeekRef.current;
      pendingSeekRef.current = null;
      const safe =
        duration > 0
          ? Math.max(0, Math.min(target, duration - 0.05))
          : Math.max(0, target);
      setSeekPreview(safe);
      void player.seekTo(safe).finally(() => {
        if (shouldPlay) player.play();
      });
      return;
    }

    if (shouldPlay) player.play();
  }, [current?.segment.id, player, duration, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    // iOS 上 playbackRate 是只读 getter，赋值会抛
    // "Cannot assign to property 'playbackRate' which has only a getter"，
    // 必须走 setPlaybackRate；Web 实现两者都有，保留兜底。
    try {
      player.setPlaybackRate(speed, 'high');
    } catch {
      try {
        player.playbackRate = speed;
      } catch {
        // 平台不支持变速时按 1x 播放，不影响讲解主流程。
      }
    }
  }, [player, speed, isLoaded]);

  useEffect(() => {
    if (!current || !(duration > 0)) return;
    const next = duration;
    setDurations((previous) => {
      if (previous[index] === next) return previous;
      const values = [...previous];
      values[index] = next;
      return values;
    });
  }, [current?.segment.id, index, duration]);

  useEffect(
    () => () => {
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
      player.pause();
    },
    [player],
  );

  const totalDuration = durations.reduce((sum, value) => sum + (value || 0), 0);
  const elapsedBefore = durations
    .slice(0, index)
    .reduce((sum, value) => sum + (value || 0), 0);
  const positionSeconds = seekPreview ?? (isLoaded ? currentTime : 0);
  const globalProgress = elapsedBefore + positionSeconds;

  const currentTiming = current ? timingCache[current.segment.id] ?? null : null;
  const subtitleParts = useMemo(
    () => (currentTiming ? buildStorySubtitleParts(currentTiming) : []),
    [currentTiming],
  );
  const activePart =
    subtitleParts.length > 0
      ? subtitleParts[
          Math.max(0, activeStoryPartIndex(subtitleParts, positionSeconds * 1000))
        ]
      : undefined;

  const cues = useMemo(
    () => (current ? storyCameraCues(current.segment) : []),
    [current?.segment.id],
  );
  const cueIndex = useMemo(() => {
    let next = -1;
    for (let i = 0; i < cues.length; i += 1) {
      const cue = cues[i];
      if (cue && cue.atMs <= positionSeconds * 1000) next = i;
      else break;
    }
    return next;
  }, [cues, positionSeconds]);

  const applyCameraCue = useCallback(
    (segment: StorySegment, cue: StoryCameraCue) => {
      let point: { lng: number; lat: number } | null = null;
      if (cue.eventId) {
        const event = dataset?.eventsById.get(cue.eventId);
        if (event) {
          point = wgs84ToGcj02(event.location.lng, event.location.lat);
        }
      } else if (typeof cue.lng === 'number' && typeof cue.lat === 'number') {
        point = wgs84ToGcj02(cue.lng, cue.lat);
      }
      if (!point) return;
      setFocusEventId(cue.eventId ?? null);
      requestView({
        lng: point.lng,
        lat: point.lat,
        zoom: cue.zoom ?? segment.camera?.zoom ?? HISTORY_ZOOM,
      });
    },
    [dataset, requestView],
  );

  useEffect(() => {
    if (!current) return;
    if (cueIndex === cueIndexRef.current) return;
    cueIndexRef.current = cueIndex;
    const cue = cueIndex >= 0 ? cues[cueIndex] : undefined;
    if (cue) applyCameraCue(current.segment, cue);
  }, [applyCameraCue, cueIndex, cues, current]);

  // 路线动画：音频进度线性映射到地图时间。
  useEffect(() => {
    const segment = current?.segment;
    const animation = segment?.routeAnimation;
    if (!segment || !animation || !isLoaded) return;
    if (!(duration > 0)) return;
    const ratio = Math.min(1, Math.max(0, positionSeconds / duration));
    const start = parseDateString(animation.startDate);
    const end = parseDateString(animation.endDate);
    const next = start + (end - start) * ratio;
    setCurrentTime(next);
    setDisplayTime(next);
  }, [current?.segment.id, positionSeconds, duration, isLoaded, setCurrentTime]);

  // 单段播完自动进入下一段（与 Web 相同的停顿规则）。
  // 定时器只在切段/卸载时清理：didJustFinish 往往只出现在一帧里，
  // 不能把 effect 的 cleanup 挂在这个标志上，否则定时器会被立刻清掉。
  useEffect(() => {
    if (!current || !isLoaded || !didJustFinish) return;
    if (appliedPlayerRef.current !== player.id) return;
    if (finishedSegmentRef.current === current.segment.id) return;
    finishedSegmentRef.current = current.segment.id;
    if (index >= flat.length - 1) return;
    const wait = current.segment.pauseAfterMs ?? 600;
    advanceTimerRef.current = setTimeout(() => {
      autoPlayRef.current = true;
      setIndex((value) => Math.min(flat.length - 1, value + 1));
    }, wait);
  }, [
    current?.segment.id,
    flat.length,
    index,
    player.id,
    didJustFinish,
    isLoaded,
  ]);

  // 补取时间戳：预取失败或尚未返回时兜底。
  useEffect(() => {
    const segment = current?.segment;
    if (!segment || timingCache[segment.id]) return;
    let cancelled = false;
    fetchDataJson<StoryTimingFile>(`${atlasId}/${storyTimingPath(segment)}`)
      .then((data) => {
        if (cancelled || !data?.cues?.length) return;
        setTimingCache((previous) =>
          previous[segment.id] ? previous : { ...previous, [segment.id]: data },
        );
      })
      .catch(() => {
        // 没有时间戳就显示整段文本
      });
    return () => {
      cancelled = true;
    };
  }, [atlasId, current?.segment.id, timingCache]);

  // 定位成功后清除预览值，让字幕与进度回到真实播放位置。
  useEffect(() => {
    if (seekPreview === null || !isLoaded) return;
    if (Math.abs(currentTime - seekPreview) < 1.5) {
      setSeekPreview(null);
    }
  }, [seekPreview, currentTime, isLoaded]);

  // 兜底：个别平台 seek 不回报新位置，预览值最多保留 3 秒，避免字幕被冻住。
  useEffect(() => {
    if (seekPreview === null) return;
    const timer = setTimeout(() => setSeekPreview(null), 3000);
    return () => clearTimeout(timer);
  }, [seekPreview]);

  const goTo = (nextIndex: number, autoplay = isPlaying) => {
    if (flat.length === 0) return;
    const clamped = Math.max(0, Math.min(flat.length - 1, nextIndex));
    if (clamped === index) return;
    player.pause();
    pendingSeekRef.current = null;
    autoPlayRef.current = autoplay;
    setIndex(clamped);
  };

  const toggle = () => {
    if (!current) return;
    if (isPlaying) {
      autoPlayRef.current = false;
      player.pause();
      return;
    }
    autoPlayRef.current = true;
    // 最后一段播完后点播放：先回到段首，避免原生播放器停在结尾不动。
    if (duration > 0 && currentTime >= duration - 0.1) {
      void player.seekTo(0);
      setSeekPreview(0);
    }
    player.play();
  };

  const seekAudio = (segment: StorySegment, value: number) => {
    void player.seekTo(Math.max(0, value));
    setSeekPreview(Math.max(0, value));
    const animation = segment.routeAnimation;
    if (animation && duration > 0) {
      const start = parseDateString(animation.startDate);
      const end = parseDateString(animation.endDate);
      const next = start + (end - start) * (value / duration);
      setCurrentTime(next);
      setDisplayTime(next);
    }
  };

  const seekGlobal = (value: number) => {
    if (flat.length === 0) return;
    let start = 0;
    const autoplay = isPlaying;
    for (let position = 0; position < flat.length; position += 1) {
      const length = durations[position] ?? 0;
      const isLast = position === flat.length - 1;
      if (isLast || value < start + length) {
        const local = Math.max(0, Math.min(length || value, value - start));
        if (position === index && current) {
          seekAudio(current.segment, local);
        } else {
          pendingSeekRef.current = local;
          autoPlayRef.current = autoplay;
          setIndex(position);
        }
        return;
      }
      start += length;
    }
  };

  const cycleSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed as (typeof SPEEDS)[number]) + 1) % SPEEDS.length];
    setSpeed(next);
  };

  const close = () => {
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    player.pause();
    onClose();
  };

  const event = current
    ? dataset?.eventsById.get(current.segment.eventIds[0] ?? '')
    : undefined;
  const focusEvent = focusEventId
    ? dataset?.eventsById.get(focusEventId)
    : event;
  const eventName = event ? resolveLocalized(event.name, locale) : '';
  const caption = current ? resolveLocalized(current.segment.text, locale) : '';

  if (loading) {
    return (
      <View style={[styles.shell, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
        <View style={styles.panel}>
          <ActivityIndicator color={colors.cinnabar} />
          <Text style={styles.hint}>{t('story.loading')}</Text>
        </View>
      </View>
    );
  }

  if (error || !story || flat.length === 0) {
    return (
      <View style={[styles.shell, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
        <View style={styles.panel}>
          <View style={styles.errorRow}>
            <Text style={styles.errorText} numberOfLines={2}>
              {t('story.error')}
              {error ? `：${error}` : ''}
            </Text>
            <AnimatedPressable style={styles.pill} onPress={close}>
              <Text style={styles.pillText}>{t('story.exit')}</Text>
            </AnimatedPressable>
          </View>
        </View>
      </View>
    );
  }

  const chapterLabel = current
    ? `${current.chapterIndex + 1}.${current.segmentIndex + 1} ${resolveLocalized(
        current.chapter.title,
        locale,
      )}`
    : '';

  return (
    <View style={[styles.shell, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
      <View style={styles.panel}>
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text style={styles.eyebrow} numberOfLines={1}>
              {t('story.enter')} · {chapterLabel}
            </Text>
            <Text style={styles.title} numberOfLines={1}>
              {eventName || resolveLocalized(story.title, locale)}
            </Text>
          </View>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{t('story.aiVoice')}</Text>
          </View>
          <AnimatedPressable style={styles.closeButton} onPress={close}>
            <Text style={styles.closeText}>✕</Text>
          </AnimatedPressable>
        </View>

        <View style={styles.controlsRow}>
          <AnimatedPressable
            style={styles.playButton}
            onPress={toggle}
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? t('story.pause') : t('story.play')}
          >
            <Text style={styles.playIcon}>{isPlaying ? '❚❚' : '▶'}</Text>
          </AnimatedPressable>
          <AnimatedPressable
            style={[styles.stepButton, index <= 0 ? styles.stepDisabled : null]}
            onPress={() => goTo(index - 1)}
            disabled={index <= 0}
            accessibilityLabel={t('story.previous')}
          >
            <Text style={styles.stepText}>‹</Text>
          </AnimatedPressable>
          <AnimatedPressable
            style={[
              styles.stepButton,
              index >= flat.length - 1 ? styles.stepDisabled : null,
            ]}
            onPress={() => goTo(index + 1)}
            disabled={index >= flat.length - 1}
            accessibilityLabel={t('story.next')}
          >
            <Text style={styles.stepText}>›</Text>
          </AnimatedPressable>

          <View style={styles.progressBlock}>
            <StorySeekBar
              value={globalProgress}
              max={totalDuration}
              onSeek={seekGlobal}
            />
            <Text style={styles.clock}>
              {formatStoryClock(globalProgress)} / {formatStoryClock(totalDuration)}
            </Text>
          </View>

          <AnimatedPressable style={styles.speedButton} onPress={cycleSpeed}>
            <Text style={styles.speedText}>{speed}x</Text>
          </AnimatedPressable>
        </View>

        <View style={styles.subtitleBox}>
          <View style={styles.subtitleLine}>
            {locale === 'zh' && activePart ? (
              <Text style={styles.subtitle} numberOfLines={3}>
                {activePart.text}
              </Text>
            ) : (
              <Text style={styles.caption} numberOfLines={3}>
                {caption}
              </Text>
            )}
          </View>
          <Text style={styles.meta} numberOfLines={1}>
            {displayTime
              ? formatDate(displayTime, dateLocale, 'day')
              : current?.segment.atlasTime}
            {focusEvent?.location.place
              ? ` · ${resolveLocalized(focusEvent.location.place, locale)}`
              : ''}
            {' · '}
            {index + 1}/{flat.length}
          </Text>
        </View>

        <AnimatedPressable
          style={styles.chapterButton}
          onPress={() => setChapterOpen(true)}
        >
          <Text style={styles.chapterButtonText} numberOfLines={1}>
            {t('story.chapter')} · {chapterLabel}
          </Text>
          <Text style={styles.chapterChevron}>›</Text>
        </AnimatedPressable>
      </View>

      <Modal
        visible={chapterOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setChapterOpen(false)}
      >
        <View style={styles.pickerBackdrop}>
          <View
            style={[
              styles.pickerSheet,
              { paddingBottom: Math.max(insets.bottom, spacing.md) },
            ]}
          >
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>{t('story.chapter')}</Text>
              <AnimatedPressable
                style={styles.pill}
                onPress={() => setChapterOpen(false)}
              >
                <Text style={styles.pillText}>✕</Text>
              </AnimatedPressable>
            </View>
            <ScrollView style={styles.pickerList}>
              {flat.map((entry, entryIndex) => {
                const selected = entryIndex === index;
                return (
                  <AnimatedPressable
                    key={entry.segment.id}
                    style={[styles.pickerItem, selected ? styles.pickerItemActive : null]}
                    onPress={() => {
                      setChapterOpen(false);
                      goTo(entryIndex);
                    }}
                  >
                    <Text
                      style={[
                        styles.pickerItemIndex,
                        selected ? styles.pickerItemIndexActive : null,
                      ]}
                    >
                      {entry.chapterIndex + 1}.{entry.segmentIndex + 1}
                    </Text>
                    <Text
                      style={[
                        styles.pickerItemText,
                        selected ? styles.pickerItemTextActive : null,
                      ]}
                      numberOfLines={1}
                    >
                      {resolveLocalized(entry.chapter.title, locale)}
                    </Text>
                  </AnimatedPressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.md,
    zIndex: 30,
  },
  panel: {
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.ink + '14',
    backgroundColor: colors.parchment + 'F5',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  hint: { fontSize: 12, color: colors.inkSoft, textAlign: 'center' },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  headerText: { flex: 1, minWidth: 0 },
  eyebrow: { fontSize: 9, letterSpacing: 1, color: colors.inkSoft + 'AA' },
  title: { fontSize: 13, fontWeight: '700', color: colors.ink },
  badge: {
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.cinnabar + '44',
    backgroundColor: colors.cinnabar + '0D',
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  badgeText: { fontSize: 9, color: colors.cinnabar },
  closeButton: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: colors.ink + '18',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: { fontSize: 12, color: colors.inkSoft },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: 2,
  },
  playButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.cinnabar,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playIcon: { fontSize: 11, color: colors.parchment },
  stepButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.ink + '18',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDisabled: { opacity: 0.35 },
  stepText: { fontSize: 15, color: colors.inkSoft, lineHeight: 18 },
  progressBlock: { flex: 1, marginHorizontal: 4 },
  seekHit: { height: 24, justifyContent: 'center' },
  seekTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.ink + '18',
    overflow: 'hidden',
  },
  seekFill: { height: 4, backgroundColor: colors.cinnabar },
  seekThumb: {
    position: 'absolute',
    top: 5,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.cinnabar,
    borderWidth: 2,
    borderColor: colors.parchment,
  },
  clock: { fontSize: 9, color: colors.inkSoft + 'AA', textAlign: 'right' },
  speedButton: {
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.ink + '18',
    paddingHorizontal: 8,
    paddingVertical: 5,
    minWidth: 42,
    alignItems: 'center',
  },
  speedText: { fontSize: 10, color: colors.inkSoft },
  subtitleBox: {
    borderRadius: radii.md,
    backgroundColor: colors.ink + '08',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    marginTop: 2,
  },
  subtitleLine: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.ink,
    textAlign: 'center',
    fontWeight: '500',
  },
  caption: {
    fontSize: 12,
    lineHeight: 18,
    color: colors.ink,
    textAlign: 'center',
  },
  meta: {
    fontSize: 9,
    color: colors.inkSoft + 'AA',
    textAlign: 'center',
    marginTop: 2,
  },
  chapterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingTop: 2,
  },
  chapterButtonText: { flex: 1, fontSize: 10, color: colors.inkSoft },
  chapterChevron: { fontSize: 14, color: colors.inkSoft + 'AA' },
  pickerBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  pickerSheet: {
    maxHeight: '72%',
    backgroundColor: colors.parchment,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  pickerTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  pickerList: { flexGrow: 0 },
  pickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 10,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
  },
  pickerItemActive: { backgroundColor: colors.cinnabar + '12' },
  pickerItemIndex: { width: 32, fontSize: 10, color: colors.inkSoft + 'AA' },
  pickerItemIndexActive: { color: colors.cinnabar },
  pickerItemText: { flex: 1, fontSize: 13, color: colors.inkSoft },
  pickerItemTextActive: { color: colors.cinnabar, fontWeight: '600' },
  pill: {
    borderWidth: 1,
    borderColor: colors.ink + '18',
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  pillText: { fontSize: 11, color: colors.inkSoft },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  errorText: { flex: 1, fontSize: 12, color: colors.cinnabar },
});
