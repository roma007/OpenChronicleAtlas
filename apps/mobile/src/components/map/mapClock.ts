import { AppState } from 'react-native';
import { useEffect, useState } from 'react';

/**
 * 地图覆盖物共用的动画时钟。
 *
 * 之前 RouteHeadPings / ActivePulse / RouteFlow 各自起一个 50ms 定时器，
 * 暂停时也会持续触发 React 更新，导致原生地图每秒重绘十几次。
 * 这里改成：
 *  - 全局只有一个 100ms 定时器；
 *  - 所有动画订阅同一个 tick，React 会批量合并更新；
 *  - App 进入后台时自动停表。
 */
const FRAME_MS = 100;
type Listener = (now: number) => void;

const listeners = new Set<Listener>();
let timer: ReturnType<typeof setInterval> | null = null;
let appActive = AppState.currentState === 'active';

function start(): void {
  if (timer !== null || !appActive) return;
  timer = setInterval(() => {
    const now = Date.now();
    for (const listener of listeners) listener(now);
  }, FRAME_MS);
}

function stop(): void {
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  }
}

AppState.addEventListener('change', (state) => {
  appActive = state === 'active';
  if (!appActive) stop();
  else if (listeners.size > 0) start();
});

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  start();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) stop();
  };
}

/** 0..1 循环相位；enabled=false 时归零并退订，不保留任何定时器。 */
export function useMapPhase(durationMs: number, enabled: boolean): number {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setPhase(0);
      return;
    }
    const startedAt = Date.now();
    return subscribe((now) => {
      setPhase(((now - startedAt) % durationMs) / durationMs);
    });
  }, [durationMs, enabled]);

  return phase;
}

/** 订阅共享时钟的当前时间戳；只在确有需要时使用。 */
export function useMapNow(enabled: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return;
    return subscribe(setNow);
  }, [enabled]);
  return now;
}
