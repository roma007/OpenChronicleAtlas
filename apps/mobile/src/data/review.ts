import AsyncStorage from '@react-native-async-storage/async-storage';
import { Linking, Platform } from 'react-native';

/**
 * 商店评分引导。
 *
 * 为什么要有这个：App Store 目前 0 条评分，而商店排序很大程度由评分数量与均值决定；
 * 没有评分，前面所有推广带来的安装都换不来后续的自然流量。
 *
 * 为什么不是「一启动就弹」：Apple 明确不建议打断用户，且 `SKStoreReviewController`
 * 本身一年最多显示 3 次（超过就静默不弹）。我们自己再叠一层门槛，只在高参与度、
 * 且已经用过两天的用户身上请求一次，避免「新用户第一次打开就求好评」。
 *
 * 平台差异（这是移动端独有的能力，Web / 桌面没有商店评价体系）：
 * - iOS：走 `SKStoreReviewController`，系统弹原生评分卡，不用跳出去；
 * - Android：本应用只上架华为应用市场，没有 Google Play，`expo-store-review` 的安卓实现
 *   依赖 Play Core，在华为设备上不可用；也暂未接 HMS AppService 的评论接口，
 *   因此改为「应用内卡片 + 跳转华为应用市场」，由用户点一下自己评。
 */

/** 华为应用市场详情页（网页兜底，`appmarket://` 打不开时用）。 */
export const APP_GALLERY_URL = 'https://appgallery.huawei.com/app/C120126109';

/** 华为应用市场 App 内深链。 */
const APP_GALLERY_DEEP_LINK = 'appmarket://details?id=com.openchronicle.atlas';

const STORAGE_KEY = 'atlas.review.v1';
/** 装完至少两天：第一次会话里绝不引导。 */
const MIN_AGE_DAYS = 2;
/** 打开过 3 个不同专题，或听完过 1 段语音，才算「用起来了」。 */
const MIN_ATLAS_COUNT = 3;
/** 两次引导之间至少 90 天（Apple 自身也有年度上限）。 */
const COOLDOWN_DAYS = 90;

const DAY_MS = 24 * 60 * 60 * 1000;

interface ReviewState {
  /** 首次运行时间（ISO），缺失时补写当前时间。 */
  firstSeenAt: string;
  /** 打开过的专题 id（去重）。 */
  atlasIds: string[];
  /** 完整听完的语音段数。 */
  voiceSegments: number;
  /** 上次引导时间（ISO）。 */
  lastPromptAt?: string;
}

function emptyState(now = new Date()): ReviewState {
  return { firstSeenAt: now.toISOString(), atlasIds: [], voiceSegments: 0 };
}

async function readState(): Promise<ReviewState> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as Partial<ReviewState>;
    return {
      firstSeenAt:
        typeof parsed.firstSeenAt === 'string' && !Number.isNaN(Date.parse(parsed.firstSeenAt))
          ? parsed.firstSeenAt
          : new Date().toISOString(),
      atlasIds: Array.isArray(parsed.atlasIds)
        ? parsed.atlasIds.filter((id): id is string => typeof id === 'string')
        : [],
      voiceSegments: Number.isFinite(parsed.voiceSegments) ? Number(parsed.voiceSegments) : 0,
      ...(typeof parsed.lastPromptAt === 'string' ? { lastPromptAt: parsed.lastPromptAt } : {}),
    };
  } catch {
    // 存储损坏时按新装处理，不影响主流程
    return emptyState();
  }
}

async function writeState(state: ReviewState): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 写不进去就算了，评分引导不是核心功能
  }
}

/**
 * 读改写串行化：走完一段语音与切专题可能几乎同时发生，
 * 两个 read-modify-write 并发会互相覆盖计数。
 */
let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const next = queue.then(task, task);
  queue = next.catch(() => undefined);
  return next;
}

function isEngaged(state: ReviewState): boolean {
  return state.atlasIds.length >= MIN_ATLAS_COUNT || state.voiceSegments >= 1;
}

function isEligible(state: ReviewState, now = Date.now()): boolean {
  const age = now - Date.parse(state.firstSeenAt);
  if (!Number.isFinite(age) || age < MIN_AGE_DAYS * DAY_MS) return false;
  if (!isEngaged(state)) return false;
  if (state.lastPromptAt) {
    const since = now - Date.parse(state.lastPromptAt);
    if (!Number.isFinite(since) || since < COOLDOWN_DAYS * DAY_MS) return false;
  }
  return true;
}

/** 打开一个专题（去重计数）。 */
export function recordAtlasOpened(atlasId: string): Promise<void> {
  return enqueue(async () => {
    const state = await readState();
    if (state.atlasIds.includes(atlasId)) return;
    await writeState({ ...state, atlasIds: [...state.atlasIds, atlasId] });
  });
}

/** 完整听完一段语音讲解。 */
export function recordVoiceSegmentFinished(): Promise<void> {
  return enqueue(async () => {
    const state = await readState();
    await writeState({ ...state, voiceSegments: state.voiceSegments + 1 });
  });
}

/**
 * iOS：满足条件时请求系统评分卡。
 *
 * 只在「回到专题首页」这类停顿点调用 —— 讲解自动续播时弹系统面板会挡住内容。
 * 返回是否真的发出了请求（系统仍可能选择不显示）。
 */
export function requestNativeReviewIfEligible(): Promise<boolean> {
  if (Platform.OS !== 'ios') return Promise.resolve(false);
  return enqueue(async () => {
    const state = await readState();
    if (!isEligible(state)) return false;
    // 动态引入：原生模块缺席时（例如本地构建没重跑 pod install）只是不弹，
    // 不能让整个应用在启动时就因为找不到 ExpoStoreReview 崩掉。
    const storeReview = await import('expo-store-review').catch(() => null);
    if (!storeReview) return false;
    const available = await storeReview.isAvailableAsync().catch(() => false);
    if (!available) return false;
    await writeState({ ...state, lastPromptAt: new Date().toISOString() });
    await storeReview.requestReview().catch(() => undefined);
    return true;
  });
}

/** Android：是否该显示应用内的评分卡片（是否显示由调用方决定）。 */
export function isManualReviewEligible(): Promise<boolean> {
  if (Platform.OS !== 'android') return Promise.resolve(false);
  return enqueue(async () => isEligible(await readState()));
}

/** 记下已展示过应用内卡片，避免反复打扰（90 天冷却）。 */
export function markManualReviewShown(): Promise<void> {
  return enqueue(async () => {
    const state = await readState();
    await writeState({ ...state, lastPromptAt: new Date().toISOString() });
  });
}

/** 跳到华为应用市场的应用详情页，用户可在其中评分。 */
export async function openStoreReviewPage(): Promise<void> {
  try {
    const supported = await Linking.canOpenURL(APP_GALLERY_DEEP_LINK);
    if (supported) {
      await Linking.openURL(APP_GALLERY_DEEP_LINK);
      return;
    }
  } catch {
    // 深链不可用（未装华为应用市场或非华为设备）时退回网页
  }
  await Linking.openURL(APP_GALLERY_URL).catch(() => undefined);
}
