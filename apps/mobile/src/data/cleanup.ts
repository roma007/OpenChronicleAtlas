import AsyncStorage from '@react-native-async-storage/async-storage';

const LEGACY_CACHE_PREFIX = 'atlas-cache:v1:';

/**
 * 旧版本曾把专题 JSON 写入 AsyncStorage 作为离线缓存。
 * 新版本不允许缓存专题内容，启动时一次性清掉遗留键，避免占用空间。
 */
export async function clearLegacyAtlasCache(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const legacy = keys.filter((key) => key.startsWith(LEGACY_CACHE_PREFIX));
    if (legacy.length > 0) await AsyncStorage.multiRemove(legacy);
  } catch {
    // 清理失败不阻塞启动
  }
}
