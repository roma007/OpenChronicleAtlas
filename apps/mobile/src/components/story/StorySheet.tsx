import {
  activeStoryPartIndex,
  atlasStoryPath,
  buildStorySubtitleParts,
  flattenStory,
  isMediaTokenExpired,
  formatDate,
  formatStoryClock,
  parseDateString,
  resolveLocalized,
  storyCameraCues,
  storyClockMs,
  storyFileSchema,
  storyTimingMatchesSegment,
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
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  PanResponder,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dataUrl, fetchDataJson } from '../../data/client';
import { recordVoiceSegmentFinished } from '../../data/review';
import { MembershipRequiredError, membershipEnabled } from '../../data/membership';
import { useI18n } from '../../hooks/useI18n';
import { useAtlasStore } from '../../stores/useAtlasStore';
import { useMembershipStore } from '../../stores/useMembershipStore';
import { colors, radii, spacing } from '../../theme';
import { AnimatedPressable } from '../common/AnimatedPressable';
import { OptionSheet } from '../common/OptionSheet';
import { VoicePaywallSheet } from './VoicePaywallSheet';

const SPEEDS = [0.75, 1, 1.25, 1.5] as const;

function appendDataVersion(url: string, versionQuery: string): string {
  if (!versionQuery) return url;
  return `${url}${url.includes('?') ? '&' : '?'}${versionQuery.replace(/^\?/, '')}`;
}

/** 取时间戳并确认与当前段旁白一致，避免旧缓存时间戳套到新故事上（同 Web 端）。 */
async function fetchStoryTimingFile(
  atlasId: string,
  segment: Pick<StorySegment, 'audio' | 'text'>,
  versionQuery: string,
): Promise<StoryTimingFile | null> {
  const base = `${atlasId}/${storyTimingPath(segment)}`;
  const first = await fetchDataJson<StoryTimingFile>(
    appendDataVersion(base, versionQuery),
  ).catch(() => null);
  if (storyTimingMatchesSegment(first, segment)) return first;
  const retry = await fetchDataJson<StoryTimingFile>(
    appendDataVersion(base, `${versionQuery ? `${versionQuery}&` : '?'}t=${Date.now()}`),
  ).catch(() => null);
  return storyTimingMatchesSegment(retry, segment) ? retry : null;
}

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

export function StorySheet({
  onClose,
  tabs,
}: {
  onClose: () => void;
  tabs?: ReactNode;
}) {
  const dataset = useAtlasStore((state) => state.dataset);
  const pause = useAtlasStore((state) => state.pause);
  const setCurrentTime = useAtlasStore((state) => state.setCurrentTime);
  const requestView = useAtlasStore((state) => state.requestView);
  const selectEvent = useAtlasStore((state) => state.selectEvent);
  const setBubbleEvent = useAtlasStore((state) => state.setBubbleEvent);
  const setStoryEntityIds = useAtlasStore((state) => state.setStoryEntityIds);
  const dataVersion = useAtlasStore((state) => state.dataVersion);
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
  const [speedOpen, setSpeedOpen] = useState(false);
  const [audioUri, setAudioUri] = useState<string | null>(null);
  const [musicUri, setMusicUri] = useState<string | null>(null);
  const [paywallOpen, setPaywallOpen] = useState(false);

  const atlasId = dataset?.manifest.id ?? 'long-march';
  const storyPath = atlasStoryPath(atlasId, dataset?.manifest);
  const versionQuery = dataVersion ? `?v=${encodeURIComponent(dataVersion)}` : '';

  const flat = useMemo<FlatStorySegment[]>(
    () => (story ? flattenStory(story) : []),
    [story],
  );
  const current = flat[index];

  useEffect(() => {
    if (!membershipEnabled) return;
    void useMembershipStore.getState().initialize();
  }, []);

  useEffect(() => {
    const segment = current?.segment;
    if (!segment) {
      setAudioUri(null);
      return;
    }
    let cancelled = false;

    if (!membershipEnabled) {
      mediaExpiresAtRef.current = null;
      setAudioUri(appendDataVersion(dataUrl(`${atlasId}/${segment.audio}`), versionQuery));
      return;
    }

    mediaExpiresAtRef.current = null;
    mediaRetryRef.current = 0;
    setAudioUri(null);
    void useMembershipStore
      .getState()
      .playbackUrl(atlasId, segment.id)
      .then((result) => {
        if (cancelled) return;
        mediaExpiresAtRef.current = result.expiresAt;
        setAudioUri(result.url);
        setPaywallOpen(false);
      })
      .catch((playbackError: unknown) => {
        if (cancelled) return;
        if (playbackError instanceof MembershipRequiredError) {
          setPaywallOpen(true);
        } else {
          setError(playbackError instanceof Error ? playbackError.message : String(playbackError));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [atlasId, current?.segment.id, versionQuery]);

  const player = useAudioPlayer(
    audioUri ? { uri: audioUri } : undefined,
    { updateInterval: 200 },
  );
  const status = useAudioPlayerStatus(player);

  // 章节背景音乐：按章换曲，跟随讲解播放/暂停，音量低于旁白。
  useEffect(() => {
    const src = current?.chapter.music?.src;
    setMusicUri(src ? appendDataVersion(dataUrl(`${atlasId}/${src}`), versionQuery) : null);
  }, [atlasId, current?.chapter.id, current?.chapter.music?.src, versionQuery]);

  const musicPlayer = useAudioPlayer(
    musicUri ? { uri: musicUri } : undefined,
    { updateInterval: 1000 },
  );
  const musicStatus = useAudioPlayerStatus(musicPlayer);

  useEffect(() => {
    musicPlayer.loop = true;
    musicPlayer.volume = current?.chapter.music?.volume ?? 0.12;
  }, [musicPlayer, current?.chapter.music?.volume]);

  // expo-audio 换源后的一两帧里仍会返回上一段播放器的状态（status.id 属于旧实例）。
  // 若直接使用，旧的 didJustFinish 会把新段瞬间跳过去（真机表现为「一闪而过、没有声音」）。
  // 这里只信任 id 与当前播放器一致的状态。
  const statusLive = status.id === player.id;
  const isLoaded = statusLive && status.isLoaded;
  const isPlaying = statusLive && status.playing;
  const duration = statusLive ? status.duration : 0;
  const currentTime = statusLive ? status.currentTime : 0;
  const didJustFinish = statusLive && status.didJustFinish;

  useEffect(() => {
    if (!isPlaying) {
      musicPlayer.pause();
      return;
    }
    if (musicStatus.isLoaded) musicPlayer.play();
  }, [isPlaying, musicPlayer, musicStatus.isLoaded]);


  const cueIndexRef = useRef(-1);
  const pendingSeekRef = useRef<number | null>(null);
  const autoPlayRef = useRef(false);
  // 签名媒体链接有时效（MEDIA_TOKEN_TTL_SECONDS，默认 10 分钟）：
  // 暂停久了再点播放要换一条新链接，否则原生播放器会静默播不动。
  const mediaExpiresAtRef = useRef<number | null>(null);
  const mediaRefreshRef = useRef(false);
  const mediaRetryRef = useRef(0);
  const segmentIdRef = useRef<string | null>(null);
  const positionRef = useRef(0);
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
    if (!storyPath) {
      setStory(null);
      setError(null);
      setLoading(false);
      return () => {
        cancelled = true;
      };
    }
    setLoading(true);
    setError(null);
    fetchDataJson<unknown>(appendDataVersion(storyPath, versionQuery))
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
  }, [atlasId, storyPath, versionQuery]);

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
        fetchStoryTimingFile(atlasId, segment, versionQuery),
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
  }, [atlasId, story, versionQuery]);

  const seekMapToSegment = useCallback(
    (segment: StorySegment) => {
      pause();
      selectEvent(null);
      setBubbleEvent(null);
      const time = parseDateString(segment.atlasTime);
      setCurrentTime(time);
      setDisplayTime(time);
      setFocusEventId(segment.eventIds[0] ?? null);
      // 当前主体：本段事件的实体并集 + 本段动画实体（与 Web 同一规则）
      const entityIds = new Set<string>();
      const animated = segment.routeAnimation?.entityId;
      if (animated) entityIds.add(animated);
      for (const id of segment.eventIds) {
        for (const entityId of dataset?.eventsById.get(id)?.entityIds ?? []) {
          entityIds.add(entityId);
        }
      }
      setStoryEntityIds([...entityIds]);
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
    [
      dataset,
      pause,
      requestView,
      selectEvent,
      setBubbleEvent,
      setCurrentTime,
      setStoryEntityIds,
    ],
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
    mediaRetryRef.current = 0;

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
      // 关闭讲解时收起主体高亮，地图回到普通浏览状态
      setStoryEntityIds([]);
    },
    [player, setStoryEntityIds],
  );

  const totalDuration = durations.reduce((sum, value) => sum + (value || 0), 0);
  const elapsedBefore = durations
    .slice(0, index)
    .reduce((sum, value) => sum + (value || 0), 0);
  const positionSeconds = seekPreview ?? (isLoaded ? currentTime : 0);
  segmentIdRef.current = current?.segment.id ?? null;
  positionRef.current = positionSeconds;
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
      // 显式坐标优先于事件坐标（与 Web 一致）：一句要覆盖几路大军的镜头需要自定义取景中心。
      if (typeof cue.lng === 'number' && typeof cue.lat === 'number') {
        point = wgs84ToGcj02(cue.lng, cue.lat);
      } else if (cue.eventId) {
        const event = dataset?.eventsById.get(cue.eventId);
        if (event) {
          point = wgs84ToGcj02(event.location.lng, event.location.lat);
        }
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

  // 地图时间：与 Web 共用 storyClockMs。每句 cue 有 date（开始）与 toDate（做完），
  // 整句里线性推进，路线/箭头才会跟着旁白画出来。
  useEffect(() => {
    const segment = current?.segment;
    if (!segment || !isLoaded) return;
    if (!(duration > 0)) return;
    const clock = storyClockMs(segment, positionSeconds * 1000, duration * 1000);
    if (clock === null) return;
    setCurrentTime(clock);
    setDisplayTime(clock);
  }, [current?.segment.id, positionSeconds, duration, isLoaded, setCurrentTime]);

  // 单段播完自动进入下一段（与 Web 相同的停顿规则）。
  // 定时器只在切段/卸载时清理：didJustFinish 往往只出现在一帧里，
  // 不能把 effect 的 cleanup 挂在这个标志上，否则定时器会被立刻清掉。
  useEffect(() => {
    if (!current || !isLoaded || !didJustFinish) return;
    if (appliedPlayerRef.current !== player.id) return;
    if (finishedSegmentRef.current === current.segment.id) return;
    finishedSegmentRef.current = current.segment.id;
    // 参与度信号：完整听完一段，作为评分引导的门槛之一。
    void recordVoiceSegmentFinished();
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
    void fetchStoryTimingFile(atlasId, segment, versionQuery).then((data) => {
      if (cancelled || !data) return;
      setTimingCache((previous) =>
        previous[segment.id] ? previous : { ...previous, [segment.id]: data },
      );
    });
    return () => {
      cancelled = true;
    };
  }, [atlasId, current?.segment.id, timingCache, versionQuery]);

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

  // 换一条新的签名媒体链接：保持当前段与播放位置，记下“换源后按需自动播”。
  // audioUri 变化会让 useAudioPlayer 重建播放器，上面的「新音频加载完成后」effect
  // 会按 pendingSeekRef / autoPlayRef 落点并开播。
  const refreshAudioUrl = async (resume: boolean) => {
    const segmentId = segmentIdRef.current;
    if (!segmentId || !membershipEnabled || mediaRefreshRef.current) return;
    mediaRefreshRef.current = true;
    const atEnd = duration > 0 && positionRef.current >= duration - 0.1;
    const resumeAt = atEnd ? 0 : positionRef.current;
    try {
      const result = await useMembershipStore.getState().playbackUrl(atlasId, segmentId);
      if (segmentIdRef.current !== segmentId) return;
      mediaExpiresAtRef.current = result.expiresAt;
      if (resume) {
        pendingSeekRef.current = resumeAt;
        autoPlayRef.current = true;
      }
      setAudioUri(result.url);
      setPaywallOpen(false);
    } catch (playbackError) {
      autoPlayRef.current = false;
      if (playbackError instanceof MembershipRequiredError) {
        setPaywallOpen(true);
      } else {
        setError(playbackError instanceof Error ? playbackError.message : String(playbackError));
      }
    } finally {
      mediaRefreshRef.current = false;
    }
  };

  const toggle = () => {
    if (!current || !audioUri) return;
    if (isPlaying) {
      autoPlayRef.current = false;
      player.pause();
      return;
    }
    // 签名链接过期后直接 play() 会没有声音也没有反应：先看时效，过期就换新链接再播。
    const expired = isMediaTokenExpired(mediaExpiresAtRef.current);
    if (membershipEnabled && expired) {
      mediaRetryRef.current += 1;
      void refreshAudioUrl(true);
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
    if (!audioUri) return;
    void player.seekTo(Math.max(0, value));
    setSeekPreview(Math.max(0, value));
    if (duration > 0) {
      const clock = storyClockMs(segment, value * 1000, duration * 1000);
      if (clock !== null) {
        setCurrentTime(clock);
        setDisplayTime(clock);
      }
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
  const caption = current ? resolveLocalized(current.segment.text, locale) : '';

  if (!storyPath) {
    return (
      <StoryShell tabs={tabs}>
        <View style={styles.unavailable}>
          <Text style={styles.unavailableIcon}>♪</Text>
          <Text style={styles.unavailableTitle}>{t('story.noStory')}</Text>
          <Text style={styles.unavailableHint}>{t('story.noStoryHint')}</Text>
          <AnimatedPressable style={styles.pill} onPress={close}>
            <Text style={styles.pillText}>{t('story.backToText')}</Text>
          </AnimatedPressable>
        </View>
      </StoryShell>
    );
  }

  if (loading) {
    return (
      <StoryShell tabs={tabs}>
        <View style={styles.centerFill}>
          <ActivityIndicator color={colors.cinnabar} />
          <Text style={styles.hint}>{t('story.loading')}</Text>
        </View>
      </StoryShell>
    );
  }

  if (error || !story || flat.length === 0) {
    return (
      <StoryShell tabs={tabs}>
        <View style={[styles.centerFill, styles.errorRow]}>
          <Text style={styles.errorText} numberOfLines={2}>
            {t('story.error')}
            {error ? `：${error}` : ''}
          </Text>
          <AnimatedPressable style={styles.pill} onPress={close}>
            <Text style={styles.pillText}>{t('story.exit')}</Text>
          </AnimatedPressable>
        </View>
      </StoryShell>
    );
  }

  const chapterLabel = current
    ? `${current.chapterIndex + 1}.${current.segmentIndex + 1} ${resolveLocalized(
        current.chapter.title,
        locale,
      )}`
    : '';

  return (
    <StoryShell
      tabs={tabs}
      subtitle={
        <View style={styles.subtitleBlock}>
          {locale === 'zh' && activePart ? (
            <Text style={styles.subtitle} numberOfLines={2}>
              {activePart.text}
            </Text>
          ) : (
            <Text style={styles.caption} numberOfLines={2}>
              {caption}
            </Text>
          )}
          <Text style={styles.meta} numberOfLines={1}>
            {displayTime
              ? formatDate(displayTime, dateLocale, 'day')
              : current?.segment.atlasTime}
            {focusEvent?.location.place
              ? ` · ${resolveLocalized(focusEvent.location.place, locale)}`
              : ''}
          </Text>
        </View>
      }
    >
      <View style={styles.controlsRow}>
        <AnimatedPressable
          style={styles.playButton}
          onPress={toggle}
          accessibilityRole="button"
          accessibilityLabel={isPlaying ? t('story.pause') : t('story.play')}
        >
          <Text style={styles.playIcon}>{isPlaying ? '❚❚' : '▶'}</Text>
        </AnimatedPressable>
        {current?.segment.preview && membershipEnabled ? (
          <View style={styles.previewBadge}>
            <Text style={styles.previewBadgeText}>{t('story.preview')}</Text>
          </View>
        ) : null}

        <View style={styles.stepGroup}>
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
        </View>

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
      </View>

      <View style={styles.bottomRow}>
        <AnimatedPressable
          style={styles.selectButton}
          onPress={() => setChapterOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={t('story.chapter')}
        >
          <Text style={styles.selectText} numberOfLines={1}>
            {chapterLabel}
          </Text>
          <Text style={styles.selectChevron}>▾</Text>
        </AnimatedPressable>
        <AnimatedPressable
          style={styles.selectButton}
          onPress={() => setSpeedOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={t('story.speed')}
        >
          <Text style={styles.selectText}>{speed}x</Text>
          <Text style={styles.selectChevron}>▾</Text>
        </AnimatedPressable>
      </View>

      <OptionSheet
        visible={chapterOpen}
        title={t('story.chapter')}
        options={flat.map((entry, entryIndex) => ({
          value: entryIndex,
          label: `${entry.chapterIndex + 1}.${entry.segmentIndex + 1} ${resolveLocalized(
            entry.chapter.title,
            locale,
          )}`,
        }))}
        value={index}
        onSelect={(next) => goTo(next)}
        onClose={() => setChapterOpen(false)}
      />

      <OptionSheet
        visible={speedOpen}
        title={t('story.speed')}
        options={SPEEDS.map((value) => ({ value, label: `${value}x` }))}
        value={speed}
        onSelect={setSpeed}
        onClose={() => setSpeedOpen(false)}
      />

      <VoicePaywallSheet
        visible={paywallOpen}
        onClose={() => setPaywallOpen(false)}
      />
    </StoryShell>
  );
}

function StoryShell({
  tabs,
  subtitle,
  children,
}: {
  tabs?: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.shell,
        { paddingBottom: Math.max(insets.bottom, spacing.md) },
      ]}
    >
      <View style={styles.panel}>
        {tabs || subtitle ? (
          <View style={styles.tabsRow}>
            {tabs ? <View style={styles.tabs}>{tabs}</View> : null}
            {subtitle ? (
              <View style={styles.subtitleWrap}>{subtitle}</View>
            ) : null}
          </View>
        ) : null}
        {children}
      </View>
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
    paddingVertical: spacing.md,
    height: 180,
    justifyContent: 'space-between',
    gap: 0,
  },
  hint: { fontSize: 12, color: colors.inkSoft, textAlign: 'center' },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 56,
  },
  tabs: { flexShrink: 0 },
  subtitleWrap: { flex: 1, minWidth: 0 },
  subtitleBlock: {
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  playButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.cinnabar,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playIcon: { fontSize: 12, color: colors.parchment },
  stepGroup: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  stepButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.ink + '18',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewBadge: {
    marginLeft: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(181, 74, 58, 0.1)',
  },
  previewBadgeText: {
    fontSize: 10,
    color: '#b54a3a',
  },

  stepDisabled: { opacity: 0.35 },
  stepText: { fontSize: 15, color: colors.inkSoft, lineHeight: 18 },
  progressBlock: { flex: 1 },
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
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  selectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '72%',
    borderWidth: 1,
    borderColor: colors.ink + '18',
    borderRadius: radii.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  selectText: { flexShrink: 1, fontSize: 11, color: colors.inkSoft },
  selectChevron: { fontSize: 9, color: colors.inkSoft },
  unavailable: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingBottom: 2,
  },
  unavailableIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    textAlign: 'center',
    lineHeight: 33,
    fontSize: 16,
    color: colors.cinnabar,
    backgroundColor: 'rgba(181, 74, 58, 0.1)',
    overflow: 'hidden',
  },
  unavailableTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.ink,
    textAlign: 'center',
  },
  unavailableHint: {
    fontSize: 10,
    lineHeight: 15,
    color: colors.inkSoft,
    textAlign: 'center',
    paddingHorizontal: spacing.md,
  },
  centerFill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  pill: {
    borderWidth: 1,
    borderColor: colors.ink + '18',
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  pillText: { fontSize: 11, color: colors.inkSoft },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  errorText: { flex: 1, fontSize: 12, color: colors.cinnabar },
});
