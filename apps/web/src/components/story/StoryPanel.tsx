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
  type StorySubtitlePart,
  type StoryTimingFile,
} from '@atlas/shared';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { dataUrl, fetchDataJson } from '../../data/client';
import { MembershipRequiredError, membershipEnabled } from '../../data/membership';
import { useI18n } from '../../hooks/useI18n';
import { useAtlasStore } from '../../stores/useAtlasStore';
import { useMembershipStore } from '../../stores/useMembershipStore';
import { VoicePaywall } from './VoicePaywall';

const SPEEDS = [0.75, 1, 1.25, 1.5] as const;

function appendDataVersion(url: string, versionQuery: string): string {
  if (!versionQuery) return url;
  return `${url}${url.includes('?') ? '&' : '?'}${versionQuery.replace(/^\?/, '')}`;
}

/**
 * 取时间戳并确认它和当前段旁白一致。
 * 旧缓存/旧页面残留的时间戳会把旧日期套到新故事上；校验不通过时换唯一参数重取一次，
 * 仍不一致就返回 null，宁可退化为无字幕，也不让地图时钟按旧稿跳变。
 */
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

export function StoryPanel({ onClose, tabs }: { onClose: () => void; tabs?: ReactNode }) {
  const dataset = useAtlasStore((state) => state.dataset);
  const pause = useAtlasStore((state) => state.pause);
  const setCurrentTime = useAtlasStore((state) => state.setCurrentTime);
  const requestView = useAtlasStore((state) => state.requestView);
  const selectEvent = useAtlasStore((state) => state.selectEvent);
  const setBubbleEvent = useAtlasStore((state) => state.setBubbleEvent);
  const setFocusEventIds = useAtlasStore((state) => state.setFocusEventIds);
  const setStoryEntityIds = useAtlasStore((state) => state.setStoryEntityIds);
  const dataVersion = useAtlasStore((state) => state.dataVersion);
  const { locale, t, dateLocale } = useI18n();

  const [story, setStory] = useState<StoryFile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [displayTime, setDisplayTime] = useState(0);
  const [focusEventId, setFocusEventId] = useState<string | null>(null);
  const [timingCache, setTimingCache] = useState<Record<string, StoryTimingFile>>({});
  const [subtitle, setSubtitle] = useState<{ segmentId: string; index: number }>({
    segmentId: '',
    index: 0,
  });
  const [durations, setDurations] = useState<number[]>([]);
  const [speed, setSpeed] = useState<number>(1);
  const audioRef = useRef<HTMLAudioElement>(null);
  const partsRef = useRef<StorySubtitlePart[]>([]);
  const timingsRef = useRef<Record<string, StoryTimingFile>>({});
  const pendingSeekRef = useRef<number | null>(null);
  const playAfterLoadRef = useRef(false);
  // 签名媒体链接有时效（MEDIA_TOKEN_TTL_SECONDS，默认 10 分钟）：
  // 记下到期时间与刷新状态，暂停久了再点播放时换一条新链接，避免静默失败。
  const mediaExpiresAtRef = useRef<number | null>(null);
  const mediaRefreshRef = useRef(false);
  const mediaRetryRef = useRef(0);
  const advanceTimerRef = useRef<number | undefined>(undefined);
  const cueIndexRef = useRef(-1);
  const speedRef = useRef(speed);
  const tRef = useRef(t);
  speedRef.current = speed;
  tRef.current = t;
  timingsRef.current = timingCache;

  const atlasId = dataset?.manifest.id ?? 'long-march';
  const storyPath = atlasStoryPath(atlasId, dataset?.manifest);
  const versionQuery = dataVersion ? `?v=${encodeURIComponent(dataVersion)}` : '';

  // 讲解放音失败时给出可区分的提示：断网 / 服务端 5xx / 其他
  const describeStoryError = (error: unknown): string => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return tRef.current('story.errorNetwork');
    }
    if (error instanceof TypeError) return tRef.current('story.errorNetwork');
    if (error && typeof error === 'object' && 'status' in error) {
      const status = Number((error as { status?: unknown }).status);
      if (status >= 500) return tRef.current('story.errorServer');
    }
    return error instanceof Error ? error.message : tRef.current('story.error');
  };

  // 关闭讲解时收起焦点事件，地图回到普通浏览状态
  useEffect(
    () => () => {
      setFocusEventIds([]);
      setStoryEntityIds([]);
    },
    [setFocusEventIds, setStoryEntityIds],
  );

  // 打开讲解时同步一次会员状态；未接会员时不发请求。
  useEffect(() => {
    if (!membershipEnabled) return;
    if (!useMembershipStore.getState().initialized) {
      void useMembershipStore.getState().refresh();
    }
  }, []);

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

  const flat = useMemo<FlatStorySegment[]>(
    () => (story ? flattenStory(story) : []),
    [story],
  );

  const current = flat[index];
  const currentRef = useRef<FlatStorySegment | undefined>(current);
  const musicRef = useRef<HTMLAudioElement>(null);
  currentRef.current = current;

  // 故事加载时一次性取回全部 timing.json：既校准全片时长，也缓存字幕时间戳，
  // 切段时直接取缓存，字幕同步切换，不再有网络空窗。
  useEffect(() => {
    if (!story) return;
    const segments = story.chapters.flatMap((chapter) => chapter.segments);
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

  const totalDuration = durations.reduce((sum, value) => sum + (value || 0), 0);
  const elapsedBefore = durations
    .slice(0, index)
    .reduce((sum, value) => sum + (value || 0), 0);
  const globalProgress = elapsedBefore + progress;

  /**
   * 讲解段落的相关事件：本段 eventIds 加上一层 relatedIds。
   * 地图用它判断「哪些事件与当前讲解有关」，其余退到背景。
   */
  const focusIdsFor = useCallback(
    (eventIds: readonly string[]) => {
      const ids = new Set<string>();
      for (const id of eventIds) {
        const item = dataset?.eventsById.get(id);
        if (!item) continue;
        ids.add(id);
        for (const relatedId of item.relatedIds ?? []) {
          if (dataset?.eventsById.has(relatedId)) ids.add(relatedId);
        }
      }
      return [...ids];
    },
    [dataset],
  );

  const seekMapToSegment = useCallback(
    (segment: StorySegment) => {
      pause();
      selectEvent(null);
      setBubbleEvent(null);
      // 暂停在段首时，日期条也要对齐第一句的字幕：优先用第一条镜头 cue 的日期，
      // 没有 cue 日期的段落再退回 atlasTime。
      const firstCue = storyCameraCues(segment)[0];
      const time = parseDateString(firstCue?.date ?? segment.atlasTime);
      setCurrentTime(time);
      setDisplayTime(time);
      setFocusEventId(segment.eventIds[0] ?? null);
      setFocusEventIds(focusIdsFor(segment.eventIds));
      // 当前主体：本段事件的实体并集，加上本段动画实体（会师段因此同时点亮两支部队）。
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

      const anchorEvent = firstCue?.eventId
        ? dataset?.eventsById.get(firstCue.eventId)
        : dataset?.eventsById.get(segment.eventIds[0] ?? '');
      const explicitPoint =
        typeof firstCue?.lng === 'number' && typeof firstCue?.lat === 'number'
          ? wgs84ToGcj02(firstCue.lng, firstCue.lat)
          : null;
      const point =
        explicitPoint ??
        (anchorEvent ? wgs84ToGcj02(anchorEvent.location.lng, anchorEvent.location.lat) : null);
      if (point) {
        requestView({
          lng: point.lng,
          lat: point.lat,
          zoom: firstCue?.zoom ?? segment.camera?.zoom ?? 9,
        });
      }
    },
    [
      dataset,
      focusIdsFor,
      pause,
      requestView,
      selectEvent,
      setBubbleEvent,
      setCurrentTime,
      setFocusEventIds,
      setStoryEntityIds,
    ],
  );

  /** 讲解镜头 cue：按音频时间切到事件/坐标，只切一次，不跟每一帧。 */
  const applyCameraCue = useCallback(
    (segment: StorySegment, cue: StoryCameraCue) => {
      let point: { lng: number; lat: number } | null = null;
      // 显式坐标优先于事件坐标：像「第五次围剿」这类一句话要覆盖几路大军的镜头，
      // 必须能指定一个比单个事件点更合适的取景中心。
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
      if (cue.eventId) setFocusEventIds(focusIdsFor([cue.eventId]));
      requestView({
        lng: point.lng,
        lat: point.lat,
        zoom: cue.zoom ?? segment.camera?.zoom ?? 9,
      });
    },
    [dataset, focusIdsFor, requestView, setFocusEventIds],
  );

  const applyCameraCueForTime = useCallback(
    (segment: StorySegment, atMs: number) => {
      const cues = storyCameraCues(segment);
      if (cues.length === 0) return;
      let nextIndex = -1;
      for (let i = 0; i < cues.length; i += 1) {
        const cue = cues[i];
        if (!cue) continue;
        if (cue.atMs <= atMs) nextIndex = i;
        else break;
      }
      if (nextIndex === cueIndexRef.current) return;
      cueIndexRef.current = nextIndex;
      const nextCue = nextIndex >= 0 ? cues[nextIndex] : undefined;
      if (nextCue) applyCameraCue(segment, nextCue);
    },
    [applyCameraCue],
  );

  /**
   * 地图时钟：跟着旁白一句一句往前走。
   * 每句 cue 有 date（开始）与 toDate（做完），整句时长里线性推进，
   * 路线和箭头才会边讲边画出来，而不是所有要素都在句首「啪」地出现。
   */
  const clockTickRef = useRef(0);
  const syncClock = useCallback(
    (atMs: number) => {
      const segment = currentRef.current?.segment;
      const audio = audioRef.current;
      if (!segment || !audio) return;
      // 与时间轴播放同一节奏：约 30fps，避免每帧重画几百条路线
      const now = performance.now();
      if (now - clockTickRef.current < 33) return;
      clockTickRef.current = now;
      const next = storyClockMs(segment, atMs, audio.duration * 1000);
      if (next === null) return;
      setCurrentTime(next);
      setDisplayTime(next);
      applyCameraCueForTime(segment, atMs);
    },
    [applyCameraCueForTime, setCurrentTime],
  );

  // 切段：换音频、定位地图、复位进度。
  // 依赖 segment.id 而不是 current 对象，避免切换语言时重载音频。
  useEffect(() => {
    const segment = currentRef.current?.segment;
    if (!segment) return;
    const audio = audioRef.current;
    let cancelled = false;

    const loadPublicAudio = () => {
      if (!audio) return;
      audio.pause();
      mediaExpiresAtRef.current = null;
      audio.src = appendDataVersion(dataUrl(`${atlasId}/${segment.audio}`), versionQuery);
      audio.load();
      audio.playbackRate = speedRef.current;
    };

    if (!audio) {
      setProgress(0);
      seekMapToSegment(segment);
      return;
    }

    audio.pause();
    mediaExpiresAtRef.current = null;
    mediaRetryRef.current = 0;
    setProgress(0);
    seekMapToSegment(segment);

    if (!membershipEnabled) {
      loadPublicAudio();
      return;
    }

    void useMembershipStore
      .getState()
      .playbackUrl(atlasId, segment.id)
      .then((result) => {
        if (cancelled) return;
        mediaExpiresAtRef.current = result.expiresAt;
        audio.src = result.url;
        audio.load();
        audio.playbackRate = speedRef.current;
        setPaywallOpen(false);
      })
      .catch((playbackError: unknown) => {
        if (cancelled) return;
        audio.removeAttribute('src');
        audio.load();
        setPlaying(false);
        if (playbackError instanceof MembershipRequiredError) {
          setPaywallOpen(true);
        } else {
          setError(describeStoryError(playbackError));
        }
      });

    return () => {
      cancelled = true;
    };
    // speed 只影响播放速率，不触发重新加载
  }, [atlasId, current?.segment.id, seekMapToSegment, versionQuery]);

  // 签名媒体链接到期后换一条新链接：保持当前播放位置，按需继续播放。
  // 切段途中返回的结果会被丢弃，避免覆盖新段自己的加载。
  const refreshMediaUrl = useCallback(
    (resume: boolean): Promise<boolean> => {
      const segment = currentRef.current?.segment;
      const audio = audioRef.current;
      if (!segment || !audio || !membershipEnabled) return Promise.resolve(false);
      if (mediaRefreshRef.current) return Promise.resolve(false);
      mediaRefreshRef.current = true;
      const segmentId = segment.id;
      const rawPosition = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
      const atEnd =
        Number.isFinite(audio.duration) &&
        audio.duration > 0 &&
        rawPosition >= audio.duration - 0.05;
      return useMembershipStore
        .getState()
        .playbackUrl(atlasId, segmentId)
        .then((result) => {
          if (currentRef.current?.segment.id !== segmentId) return false;
          mediaExpiresAtRef.current = result.expiresAt;
          pendingSeekRef.current = atEnd ? 0 : rawPosition;
          playAfterLoadRef.current = resume;
          audio.src = result.url;
          audio.load();
          audio.playbackRate = speedRef.current;
          setPaywallOpen(false);
          return true;
        })
        .catch((playbackError: unknown) => {
          setPlaying(false);
          if (playbackError instanceof MembershipRequiredError) {
            setPaywallOpen(true);
          } else {
            setError(describeStoryError(playbackError));
          }
          return false;
        })
        .finally(() => {
          mediaRefreshRef.current = false;
        });
    },
    [atlasId],
  );

  // 页面回到前台且处于暂停时：若签名链接已过期就提前换一条，点播放可以立即续上。
  useEffect(() => {
    if (!membershipEnabled) return;
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      if (playing) return;
      const audio = audioRef.current;
      if (!audio || !audio.getAttribute('src')) return;
      if (!isMediaTokenExpired(mediaExpiresAtRef.current)) return;
      void refreshMediaUrl(false);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [playing, refreshMediaUrl]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = speed;
  }, [speed]);

  // 章节背景音乐：按章换曲，跟随讲解播放/暂停，音量压得很低，只做底垫。
  useEffect(() => {
    const music = musicRef.current;
    if (!music) return;
    const config = current?.chapter.music;
    if (!config?.src) {
      music.pause();
      music.removeAttribute('src');
      music.load();
      return;
    }
    const musicUrl = appendDataVersion(dataUrl(`${atlasId}/${config.src}`), versionQuery);
    if (!music.src.endsWith(musicUrl)) {
      music.src = musicUrl;
      music.load();
    }
    const target = config.volume ?? 0.12;
    if (!playing) {
      music.pause();
      return;
    }
    // 章节切换时淡入，避免硬切；暂停/继续不重复淡入。
    const fadeMs = config.fadeMs ?? 1500;
    music.volume = 0;
    const startedAt = performance.now();
    const timer = window.setInterval(() => {
      const ratio = Math.min(1, (performance.now() - startedAt) / Math.max(1, fadeMs));
      music.volume = target * ratio;
      if (ratio >= 1) window.clearInterval(timer);
    }, 50);
    void music.play().catch(() => undefined);
    return () => {
      window.clearInterval(timer);
      music.volume = target;
    };
  }, [
    atlasId,
    current?.chapter.id,
    current?.chapter.music?.src,
    current?.chapter.music?.volume,
    playing,
    versionQuery,
  ]);

  // 缓存里没有该段时间戳时补取一次（预取失败或缓存尚未到位的兜底）
  useEffect(() => {
    const segment = currentRef.current?.segment;
    if (!segment || timingsRef.current[segment.id]) return;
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

  const currentTiming = current ? timingCache[current.segment.id] ?? null : null;
  const subtitleParts = useMemo(
    () => (currentTiming ? buildStorySubtitleParts(currentTiming) : []),
    [currentTiming],
  );
  partsRef.current = subtitleParts;

  const updateSubtitle = useCallback((ms: number) => {
    const parts = partsRef.current;
    const segmentId = currentRef.current?.segment.id ?? '';
    const nextIndex = activeStoryPartIndex(parts, ms);
    setSubtitle((previous) =>
      previous.segmentId === segmentId && previous.index === nextIndex
        ? previous
        : { segmentId, index: nextIndex },
    );
  }, []);

  // 时间戳就绪后按当前播放位置定位字幕，避免暂停时停在错误的半句
  useEffect(() => {
    if (subtitleParts.length === 0) return;
    updateSubtitle((audioRef.current?.currentTime ?? 0) * 1000);
  }, [subtitleParts, updateSubtitle]);

  // 播放时用 rAF 推进字幕与地图时钟；字幕只在半句变化时 setState，时钟节流到约 30fps
  useEffect(() => {
    if (!playing || subtitleParts.length === 0) return;
    let frame = 0;
    const tick = () => {
      const audio = audioRef.current;
      if (audio) {
        updateSubtitle(audio.currentTime * 1000);
        syncClock(audio.currentTime * 1000);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, subtitleParts, syncClock, updateSubtitle]);

  // 卸载时停掉音频与定时器
  useEffect(
    () => () => {
      audioRef.current?.pause();
      musicRef.current?.pause();
      if (advanceTimerRef.current !== undefined) {
        window.clearTimeout(advanceTimerRef.current);
      }
    },
    [],
  );

  const goTo = (nextIndex: number, autoplay = playing) => {
    if (flat.length === 0) return;
    const clamped = Math.max(0, Math.min(flat.length - 1, nextIndex));
    if (clamped === index) return;
    if (advanceTimerRef.current !== undefined) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = undefined;
    }
    pendingSeekRef.current = null;
    playAfterLoadRef.current = autoplay;
    setIndex(clamped);
  };

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio || !current) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }
    // 签名媒体链接会过期（默认 10 分钟）。暂停超过时效后直接 play() 会静默失败，
    // 所以先看时效：过期或上一次播放出错，就换一条新链接、定位回原处再播。
    const expired = isMediaTokenExpired(mediaExpiresAtRef.current);
    if (membershipEnabled && (expired || audio.error)) {
      mediaRetryRef.current += 1;
      void refreshMediaUrl(true);
      return;
    }
    // 音频元数据还没到时先记下“要播”，loadedmetadata 后再真正播放，
    // 避免用户刚打开讲解就点播放时静默失败。
    if (audio.readyState < 2) {
      playAfterLoadRef.current = true;
      setPlaying(true);
      return;
    }
    void audio
      .play()
      .then(() => setPlaying(true))
      .catch((error: unknown) => {
        // 自动播放限制（NotAllowedError）或用户又点了暂停（AbortError）不重试；
        // 其余多是链接过期，换新链接再播一次。
        const name = error instanceof DOMException ? error.name : '';
        if (
          membershipEnabled &&
          name !== 'NotAllowedError' &&
          name !== 'AbortError' &&
          mediaRetryRef.current < 1
        ) {
          mediaRetryRef.current += 1;
          void refreshMediaUrl(true);
          return;
        }
        setPlaying(false);
      });
  };

  const onLoadedMetadata = () => {
    const audio = audioRef.current;
    if (!audio) return;
    const loaded = audio.duration;
    if (Number.isFinite(loaded) && loaded > 0) {
      setDurations((previous) => {
        if (previous[index] === loaded) return previous;
        const next = [...previous];
        next[index] = loaded;
        return next;
      });
    }
    audio.playbackRate = speed;
    mediaRetryRef.current = 0;
    // 从全片进度条跨段跳转时，元数据就绪后再落到段内位置
    const pending = pendingSeekRef.current;
    pendingSeekRef.current = null;
    if (pending !== null) {
      const target = Math.max(
        0,
        Number.isFinite(loaded) ? Math.min(pending, Math.max(0, loaded - 0.05)) : pending,
      );
      audio.currentTime = target;
      setProgress(target);
      updateSubtitle(target * 1000);
    }
    if (playAfterLoadRef.current) {
      playAfterLoadRef.current = false;
      void audio
        .play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false));
    }
  };

  const onTimeUpdate = () => {
    const audio = audioRef.current;
    if (!audio || !current) return;
    setProgress(audio.currentTime);
    updateSubtitle(audio.currentTime * 1000);
    clockTickRef.current = 0;
    syncClock(audio.currentTime * 1000);
  };

  const onEnded = () => {
    setPlaying(false);
    if (index >= flat.length - 1) return;
    const wait = current?.segment.pauseAfterMs ?? 600;
    advanceTimerRef.current = window.setTimeout(() => {
      playAfterLoadRef.current = true;
      setIndex((value) => Math.min(flat.length - 1, value + 1));
    }, wait);
  };

  const seekAudio = (value: number) => {
    const audio = audioRef.current;
    if (!audio || !current) return;
    audio.currentTime = value;
    setProgress(value);
    updateSubtitle(value * 1000);
    clockTickRef.current = 0;
    syncClock(value * 1000);
  };

  // 全片一条进度条：按总时长定位到某段音频的内部位置
  const seekGlobal = (value: number) => {
    const audio = audioRef.current;
    if (!audio || flat.length === 0) return;
    let start = 0;
    for (let position = 0; position < flat.length; position += 1) {
      const length = durations[position] ?? 0;
      const isLast = position === flat.length - 1;
      if (isLast || value < start + length) {
        const local = Math.max(0, Math.min(length || value, value - start));
        if (position === index) {
          seekAudio(local);
        } else {
          pendingSeekRef.current = local;
          playAfterLoadRef.current = playing;
          setIndex(position);
        }
        return;
      }
      start += length;
    }
  };

  const changeSpeed = (value: number) => {
    setSpeed(value);
    if (audioRef.current) audioRef.current.playbackRate = value;
  };

  const event = current
    ? dataset?.eventsById.get(current.segment.eventIds[0] ?? '')
    : undefined;
  const focusEvent = focusEventId
    ? dataset?.eventsById.get(focusEventId)
    : event;
  const caption = current ? resolveLocalized(current.segment.text, locale) : '';
  // 刚切段的那一帧 state 还属于上一段：按目标位置直接取当前段的半句，
  // 不等 effect，也就不会退回到整段全文。跨段拖动时用 pendingSeek 定位。
  const pendingMs = (pendingSeekRef.current ?? 0) * 1000;
  const firstPartIndex = Math.max(0, activeStoryPartIndex(subtitleParts, pendingMs));
  const activePart =
    subtitle.segmentId === current?.segment.id
      ? subtitleParts[subtitle.index]
      : subtitleParts[firstPartIndex];

  if (!storyPath) {
    return (
      <StoryShell tabs={tabs}>
        <div className="flex flex-1 flex-wrap items-center justify-between gap-3 py-1">
          <div className="flex min-w-0 items-center gap-3">
            <span
              aria-hidden
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-cinnabar/20 bg-cinnabar/10 text-cinnabar"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7">
                <path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4" strokeLinecap="round" />
              </svg>
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium tracking-wide text-ink">{t('story.noStory')}</p>
              <p className="mt-0.5 text-xs leading-5 text-ink-soft">{t('story.noStoryHint')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-full border border-ink/15 px-3 py-1.5 text-xs text-ink-soft transition hover:border-cinnabar/40 hover:text-cinnabar"
          >
            {t('story.backToText')}
          </button>
        </div>
      </StoryShell>
    );
  }

  if (loading) {
    return (
      <StoryShell tabs={tabs}>
        <p className="text-sm tracking-wider text-ink-soft">{t('story.loading')}</p>
      </StoryShell>
    );
  }

  if (error || !story || flat.length === 0) {
    return (
      <StoryShell tabs={tabs}>
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm text-cinnabar">
            {t('story.error')}
            {error ? `：${error}` : ''}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-full border border-ink/15 px-3 py-1 text-xs text-ink-soft hover:border-cinnabar/40 hover:text-cinnabar"
          >
            {t('story.exit')}
          </button>
        </div>
      </StoryShell>
    );
  }

  return (
    <StoryShell
      tabs={tabs}
      subtitle={
        <div className="min-w-0">
          <p className="line-clamp-2 text-sm leading-6 text-ink sm:text-base sm:leading-7">
            {locale === 'zh' && activePart ? activePart.text : caption}
          </p>
          <p className="mt-0.5 max-w-full truncate text-[10px] tabular-nums text-ink-soft/60">
            {displayTime
              ? formatDate(displayTime, dateLocale, 'day')
              : current?.segment.atlasTime}
            {focusEvent?.location.place
              ? ` · ${resolveLocalized(focusEvent.location.place, locale)}`
              : ''}
          </p>
        </div>
      }
    >
      <audio
        ref={audioRef}
        preload="metadata"
        onLoadedMetadata={onLoadedMetadata}
        onTimeUpdate={onTimeUpdate}
        onEnded={onEnded}
        onPlay={() => {
          mediaRetryRef.current = 0;
          setPlaying(true);
        }}
        onPause={() => setPlaying(false)}
        onError={() => {
          // 链接过期或缓冲被回收时浏览器会触发 error：换一条新链接，按原意图续播一次。
          if (!membershipEnabled) {
            setPlaying(false);
            return;
          }
          const audio = audioRef.current;
          const hasSrc = Boolean(audio?.getAttribute('src'));
          if (!hasSrc || mediaRefreshRef.current || mediaRetryRef.current >= 1) {
            setPlaying(false);
            return;
          }
          mediaRetryRef.current += 1;
          void refreshMediaUrl(playing);
        }}
      />
      <audio ref={musicRef} loop preload="auto" aria-hidden />

      <div className="mt-0.5 flex shrink-0 items-center gap-3">
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? t('story.pause') : t('story.play')}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-cinnabar text-parchment transition hover:bg-cinnabar/90"
        >
          <span aria-hidden className="text-[13px] leading-none">
            {playing ? '❚❚' : '▶'}
          </span>
        </button>
        {current?.segment.preview && membershipEnabled ? (
          <span className="rounded-full bg-cinnabar/10 px-2 py-0.5 text-[10px] text-cinnabar">
            {t('story.preview')}
          </span>
        ) : null}
        <div className="hidden shrink-0 items-center gap-1 sm:flex">
          <button
            type="button"
            onClick={() => goTo(index - 1)}
            aria-label={t('story.previous')}
            disabled={index <= 0}
            className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-ink/15 text-sm text-ink-soft disabled:opacity-35"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => goTo(index + 1)}
            aria-label={t('story.next')}
            disabled={index >= flat.length - 1}
            className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-ink/15 text-sm text-ink-soft disabled:opacity-35"
          >
            ›
          </button>
        </div>

        <input
          type="range"
          min={0}
          max={totalDuration > 0 ? totalDuration : 0}
          step={0.1}
          value={Math.min(globalProgress, totalDuration || globalProgress)}
          onChange={(changeEvent) => seekGlobal(Number(changeEvent.target.value))}
          aria-label={t('story.play')}
          className="min-w-0 flex-1 accent-cinnabar"
        />

        <span className="hidden shrink-0 text-[10px] tabular-nums text-ink-soft/70 sm:inline">
          {formatStoryClock(globalProgress)} / {formatStoryClock(totalDuration)}
        </span>

        <select
          aria-label={t('story.chapter')}
          value={index}
          onChange={(changeEvent) => goTo(Number(changeEvent.target.value))}
          className="hidden max-w-[9rem] shrink-0 rounded-md border border-ink/15 bg-parchment px-2 py-1 text-[11px] text-ink-soft sm:block"
        >
          {flat.map((entry, entryIndex) => (
            <option key={entry.segment.id} value={entryIndex}>
              {entry.chapterIndex + 1}.{entry.segmentIndex + 1}{' '}
              {resolveLocalized(entry.chapter.title, locale)}
            </option>
          ))}
        </select>

        <select
          aria-label={t('story.speed')}
          value={speed}
          onChange={(changeEvent) => changeSpeed(Number(changeEvent.target.value))}
          className="w-14 shrink-0 rounded-md border border-ink/15 bg-parchment px-1 py-1 text-[11px] text-ink-soft max-[359px]:hidden sm:w-auto sm:px-2"
        >
          {SPEEDS.map((value) => (
            <option key={value} value={value}>
              {value}x
            </option>
          ))}
        </select>
      </div>
      {paywallOpen ? <VoicePaywall onClose={() => setPaywallOpen(false)} /> : null}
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
  return (
    <section
      aria-label="语音讲解"
      className="pointer-events-none absolute inset-x-0 bottom-0 z-30 px-3 pb-safe md:px-6"
    >
      <div className="pointer-events-auto mx-auto flex min-h-[10.25rem] max-w-4xl flex-col rounded-2xl border border-ink/10 bg-parchment/95 px-3 py-3 shadow-panel backdrop-blur md:h-[10.25rem] md:px-4">
        {tabs || subtitle ? (
          <div className="relative mb-1 flex shrink-0 items-center gap-3 sm:min-h-16">
            {tabs ? <div className="shrink-0">{tabs}</div> : null}
            {subtitle ? (
              <div className="min-w-0 flex-1 text-center sm:pointer-events-none sm:absolute sm:left-1/2 sm:top-1/2 sm:w-max sm:max-w-[calc(100%_-_20rem)] sm:-translate-x-1/2 sm:-translate-y-1/2">
                {subtitle}
              </div>
            ) : null}
          </div>
        ) : null}
        {children}
      </div>
    </section>
  );
}
