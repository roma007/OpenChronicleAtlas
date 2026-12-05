import {
  formatDate,
  parseDateString,
  resolveLocalized,
  storyFileSchema,
  wgs84ToGcj02,
  type StoryFile,
  type StorySegment,
} from '@atlas/shared';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { dataUrl } from '../../data/client';
import { useI18n } from '../../hooks/useI18n';
import { useAtlasStore } from '../../stores/useAtlasStore';

const SPEEDS = [0.75, 1, 1.25, 1.5] as const;

function formatClock(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const minute = Math.floor(safe / 60);
  const second = safe % 60;
  return `${minute}:${String(second).padStart(2, '0')}`;
}

interface FlatSegment {
  chapterIndex: number;
  chapterTitle: string;
  segment: StorySegment;
  segmentIndex: number;
}

interface CameraCue {
  atMs: number;
  eventId?: string;
  lng?: number;
  lat?: number;
  zoom?: number;
}

interface TimingCue {
  text: string;
  startMs: number;
  endMs: number;
  charStart: number;
  charEnd: number;
}

interface TimingFile {
  durationMs: number | null;
  cues: TimingCue[];
}

interface SubtitlePart {
  text: string;
  startMs: number;
  endMs: number;
}

/** 把句级 cue 再切成「一句或半句」，句内按字数分配时间。 */
function buildSubtitleParts(timing: TimingFile): SubtitlePart[] {
  const parts: SubtitlePart[] = [];
  for (const cue of timing.cues) {
    const clauses = cue.text.match(/[^，；：。！？]+[，；：。！？]?/g) ?? [cue.text];
    const pieces = clauses.flatMap((clause) => {
      const text = clause.trim();
      if (!text) return [];
      if (text.length <= 26) return [text];
      // 长句拆成半句，优先在中间附近的逗号处断开
      const middle = Math.floor(text.length / 2);
      const comma = text.lastIndexOf('，', middle);
      const cut = comma > 6 ? comma + 1 : middle;
      return [text.slice(0, cut), text.slice(cut)];
    });
    const totalChars = pieces.reduce((sum, text) => sum + text.length, 0) || 1;
    let cursor = cue.startMs;
    for (const text of pieces) {
      const span = Math.max(1, ((cue.endMs - cue.startMs) * text.length) / totalChars);
      parts.push({ text, startMs: cursor, endMs: cursor + span });
      cursor += span;
    }
  }
  return parts;
}

function activePartIndex(parts: SubtitlePart[], ms: number): number {
  const first = parts[0];
  if (!first) return -1;
  if (ms < first.startMs) return 0;
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    if (part && ms <= part.endMs) return i;
  }
  return parts.length - 1;
}

function cameraCues(segment: StorySegment): CameraCue[] {
  const camera = segment.camera as
    | (StorySegment['camera'] & { cues?: unknown })
    | undefined;
  return Array.isArray(camera?.cues) ? (camera.cues as CameraCue[]) : [];
}

export function StoryPanel({ onClose }: { onClose: () => void }) {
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
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [displayTime, setDisplayTime] = useState(0);
  const [focusEventId, setFocusEventId] = useState<string | null>(null);
  const [timingCache, setTimingCache] = useState<Record<string, TimingFile>>({});
  const [subtitle, setSubtitle] = useState<{ segmentId: string; index: number }>({
    segmentId: '',
    index: 0,
  });
  const [durations, setDurations] = useState<number[]>([]);
  const [speed, setSpeed] = useState<number>(1);
  const audioRef = useRef<HTMLAudioElement>(null);
  const partsRef = useRef<SubtitlePart[]>([]);
  const timingsRef = useRef<Record<string, TimingFile>>({});
  const pendingSeekRef = useRef<number | null>(null);
  const playAfterLoadRef = useRef(false);
  const advanceTimerRef = useRef<number | undefined>(undefined);
  const cueIndexRef = useRef(-1);
  timingsRef.current = timingCache;

  const atlasId = dataset?.manifest.id ?? 'long-march';

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(dataUrl(`${atlasId}/stories/${atlasId}.json`), { cache: 'no-cache' })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return response.json() as Promise<unknown>;
      })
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

  const flat = useMemo<FlatSegment[]>(() => {
    if (!story) return [];
    return story.chapters.flatMap((chapter, chapterIndex) =>
      chapter.segments.map((segment, segmentIndex) => ({
        chapterIndex,
        chapterTitle: resolveLocalized(chapter.title, locale),
        segment,
        segmentIndex,
      })),
    );
  }, [story, locale]);

  const current = flat[index];
  const currentRef = useRef<FlatSegment | undefined>(current);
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
        fetch(
          dataUrl(`${atlasId}/${segment.audio.replace(/\.m4a$/, '.timing.json')}`),
          { cache: 'no-cache' },
        )
          .then((response) =>
            response.ok ? (response.json() as Promise<TimingFile>) : null,
          )
          .catch(() => null),
      ),
    ).then((list) => {
      if (cancelled) return;
      const cache: Record<string, TimingFile> = {};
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

  const totalDuration = durations.reduce((sum, value) => sum + (value || 0), 0);
  const elapsedBefore = durations
    .slice(0, index)
    .reduce((sum, value) => sum + (value || 0), 0);
  const globalProgress = elapsedBefore + progress;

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
          zoom: segment.camera?.zoom ?? 7,
        });
      }
    },
    [dataset, pause, requestView, selectEvent, setBubbleEvent, setCurrentTime],
  );

  /** 讲解镜头 cue：按音频时间切到事件/坐标，只切一次，不跟每一帧。 */
  const applyCameraCue = useCallback(
    (segment: StorySegment, cue: CameraCue) => {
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
        zoom: cue.zoom ?? segment.camera?.zoom ?? 7,
      });
    },
    [dataset, requestView],
  );

  const applyCameraCueForTime = useCallback(
    (segment: StorySegment, atMs: number) => {
      const cues = cameraCues(segment);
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

  // 切段：换音频、定位地图、复位进度。
  // 依赖 segment.id 而不是 current 对象，避免切换语言时重载音频。
  useEffect(() => {
    const segment = currentRef.current?.segment;
    if (!segment) return;
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.src = dataUrl(`${atlasId}/${segment.audio}`);
      audio.load();
      audio.playbackRate = speed;
    }
    setProgress(0);
    seekMapToSegment(segment);
    // speed 只影响播放速率，不触发重新加载
  }, [atlasId, current?.segment.id, seekMapToSegment]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = speed;
  }, [speed]);

  // 缓存里没有该段时间戳时补取一次（预取失败或缓存尚未到位的兜底）
  useEffect(() => {
    const segment = currentRef.current?.segment;
    if (!segment || timingsRef.current[segment.id]) return;
    let cancelled = false;
    const url = dataUrl(
      `${atlasId}/${segment.audio.replace(/\.m4a$/, '.timing.json')}`,
    );
    fetch(url, { cache: 'no-cache' })
      .then((response) => (response.ok ? (response.json() as Promise<TimingFile>) : null))
      .then((data) => {
        if (cancelled || !data?.cues?.length) return;
        setTimingCache((previous) =>
          previous[segment.id] ? previous : { ...previous, [segment.id]: data },
        );
      })
      .catch(() => {
        // 没有时间戳就退化为普通整段文本
      });
    return () => {
      cancelled = true;
    };
  }, [atlasId, current?.segment.id, timingCache]);

  const currentTiming = current ? timingCache[current.segment.id] ?? null : null;
  const subtitleParts = useMemo(
    () => (currentTiming ? buildSubtitleParts(currentTiming) : []),
    [currentTiming],
  );
  partsRef.current = subtitleParts;

  const updateSubtitle = useCallback((ms: number) => {
    const parts = partsRef.current;
    const segmentId = currentRef.current?.segment.id ?? '';
    const nextIndex = activePartIndex(parts, ms);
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

  // 播放时用 rAF 推进字幕；只在半句变化时 setState，避免每帧重渲染
  useEffect(() => {
    if (!playing || subtitleParts.length === 0) return;
    let frame = 0;
    const tick = () => {
      const audio = audioRef.current;
      if (audio) updateSubtitle(audio.currentTime * 1000);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, subtitleParts, updateSubtitle]);

  // 卸载时停掉音频与定时器
  useEffect(
    () => () => {
      audioRef.current?.pause();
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
      .catch(() => setPlaying(false));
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
    const animation = current.segment.routeAnimation;
    if (animation && Number.isFinite(audio.duration) && audio.duration > 0) {
      const start = parseDateString(animation.startDate);
      const end = parseDateString(animation.endDate);
      const ratio = Math.min(1, Math.max(0, audio.currentTime / audio.duration));
      const next = start + (end - start) * ratio;
      setCurrentTime(next);
      setDisplayTime(next);
    }
    applyCameraCueForTime(current.segment, audio.currentTime * 1000);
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
    const animation = current?.segment.routeAnimation;
    if (animation && Number.isFinite(audio.duration) && audio.duration > 0) {
      const start = parseDateString(animation.startDate);
      const end = parseDateString(animation.endDate);
      const next = start + (end - start) * (value / audio.duration);
      setCurrentTime(next);
      setDisplayTime(next);
    }
    applyCameraCueForTime(current.segment, value * 1000);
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
  const eventName = event ? resolveLocalized(event.name, locale) : '';
  const caption = current ? resolveLocalized(current.segment.text, locale) : '';
  // 刚切段的那一帧 state 还属于上一段：按目标位置直接取当前段的半句，
  // 不等 effect，也就不会退回到整段全文。跨段拖动时用 pendingSeek 定位。
  const pendingMs = (pendingSeekRef.current ?? 0) * 1000;
  const firstPartIndex = Math.max(0, activePartIndex(subtitleParts, pendingMs));
  const activePart =
    subtitle.segmentId === current?.segment.id
      ? subtitleParts[subtitle.index]
      : subtitleParts[firstPartIndex];

  if (loading) {
    return (
      <StoryShell>
        <p className="text-sm tracking-wider text-ink-soft">{t('story.loading')}</p>
      </StoryShell>
    );
  }

  if (error || !story || flat.length === 0) {
    return (
      <StoryShell>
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
    <StoryShell>
      <audio
        ref={audioRef}
        preload="metadata"
        onLoadedMetadata={onLoadedMetadata}
        onTimeUpdate={onTimeUpdate}
        onEnded={onEnded}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => setPlaying(false)}
      />

      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-[0.2em] text-ink-soft/60">
            {t('story.enter')} · {current?.chapterTitle}
          </p>
          <p className="truncate font-serif text-sm font-semibold text-ink">
            {eventName || resolveLocalized(story.title, locale)}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="rounded-full border border-cinnabar/25 bg-cinnabar/5 px-2 py-0.5 text-[10px] text-cinnabar">
            {t('story.aiVoice')}
          </span>
          <button
            type="button"
            onClick={() => {
              audioRef.current?.pause();
              onClose();
            }}
            className="rounded-full border border-ink/15 px-3 py-1 text-xs text-ink-soft hover:border-cinnabar/40 hover:text-cinnabar"
          >
            {t('story.exit')}
          </button>
        </div>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? t('story.pause') : t('story.play')}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-cinnabar text-parchment transition hover:bg-cinnabar/90"
        >
          <span aria-hidden className="text-[12px] leading-none">
            {playing ? '❚❚' : '▶'}
          </span>
        </button>
        <button
          type="button"
          onClick={() => goTo(index - 1)}
          aria-label={t('story.previous')}
          disabled={index <= 0}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-ink/15 text-sm text-ink-soft disabled:opacity-35"
        >
          ‹
        </button>
        <button
          type="button"
          onClick={() => goTo(index + 1)}
          aria-label={t('story.next')}
          disabled={index >= flat.length - 1}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-ink/15 text-sm text-ink-soft disabled:opacity-35"
        >
          ›
        </button>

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

        <span className="shrink-0 text-[10px] tabular-nums text-ink-soft/70">
          {formatClock(globalProgress)} / {formatClock(totalDuration)}
        </span>

        <select
          aria-label={t('story.chapter')}
          value={index}
          onChange={(changeEvent) => goTo(Number(changeEvent.target.value))}
          className="max-w-[9rem] shrink-0 rounded-md border border-ink/15 bg-parchment px-2 py-1 text-[11px] text-ink-soft"
        >
          {flat.map((entry, entryIndex) => (
            <option key={entry.segment.id} value={entryIndex}>
              {entry.chapterIndex + 1}.{entry.segmentIndex + 1} {entry.chapterTitle}
            </option>
          ))}
        </select>

        <select
          aria-label={t('story.speed')}
          value={speed}
          onChange={(changeEvent) => changeSpeed(Number(changeEvent.target.value))}
          className="shrink-0 rounded-md border border-ink/15 bg-parchment px-2 py-1 text-[11px] text-ink-soft"
        >
          {SPEEDS.map((value) => (
            <option key={value} value={value}>
              {value}x
            </option>
          ))}
        </select>
      </div>

      <div className="mt-2 rounded-xl bg-ink/[0.03] px-3 py-2">
        <div className="flex min-h-[3.5rem] items-center justify-center text-center">
          {locale === 'zh' && activePart ? (
            <p className="text-base leading-7 text-ink">{activePart.text}</p>
          ) : (
            <p className="text-sm leading-6 text-ink">{caption}</p>
          )}
        </div>
        <p className="mt-1 text-center text-[10px] tabular-nums text-ink-soft/60">
          {displayTime
            ? formatDate(displayTime, dateLocale, 'day')
            : current?.segment.atlasTime}
          {focusEvent?.location.place
            ? ` · ${resolveLocalized(focusEvent.location.place, locale)}`
            : ''}
          {' · '}
          {index + 1}/{flat.length}
        </p>
      </div>
    </StoryShell>
  );
}

function StoryShell({ children }: { children: ReactNode }) {
  return (
    <section
      aria-label="语音讲解"
      className="pointer-events-none absolute inset-x-0 bottom-0 z-30 px-3 pb-3 md:px-6 md:pb-5"
    >
      <div className="pointer-events-auto mx-auto max-w-4xl rounded-2xl border border-ink/10 bg-parchment/95 px-3 py-3 shadow-panel backdrop-blur md:px-4">
        {children}
      </div>
    </section>
  );
}
