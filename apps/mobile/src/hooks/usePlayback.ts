import { advancePlayback, applyEventFilters, createPlaybackAnchors, eventStart } from '@atlas/shared';
import { useEffect, useMemo } from 'react';
import { useAtlasStore } from '../stores/useAtlasStore';

const now = () => globalThis.performance?.now?.() ?? Date.now();
/** 历史地图播放推进：33ms（约 30fps），保证路线线头连续；暂停时不会运行。 */
const PLAYBACK_FRAME_MS = 33;

export function usePlayback() {
  const playing = useAtlasStore((state) => state.playing);
  const speed = useAtlasStore((state) => state.speed);
  const timeline = useAtlasStore((state) => state.timeline);
  const dataset = useAtlasStore((state) => state.dataset);
  const filters = useAtlasStore((state) => state.filters);
  const activeEntityIds = useAtlasStore((state) => state.activeEntityIds);

  // 可见事件的时间点：相邻两个事件之间固定过渡 3 秒，避免长间隔拖太久、短间隔一闪而过
  const anchors = useMemo(() => {
    if (!dataset || !timeline) return undefined;
    const eventTimes = applyEventFilters(dataset.events, filters)
      .filter((event) => event.entityIds.some((id) => activeEntityIds.has(id)))
      .map(eventStart);
    return createPlaybackAnchors(timeline, eventTimes);
  }, [dataset, timeline, filters, activeEntityIds]);

  useEffect(() => {
    if (!playing || !timeline) return;

    let last = now();
    const timer = setInterval(() => {
      const current = now();
      const elapsed = current - last;
      last = current;

      const state = useAtlasStore.getState();
      const step = advancePlayback(state.currentTime, elapsed, timeline, state.speed, {
        anchors,
      });
      state.setCurrentTime(step.time);
      if (step.ended) state.pause();
    }, PLAYBACK_FRAME_MS);

    return () => clearInterval(timer);
  }, [playing, speed, timeline, anchors]);
}
