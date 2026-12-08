import { describe, expect, it } from 'vitest';
import { createMediaUrl } from '../media.js';
import { getStorySegmentAccess, resolveMediaPath } from '../story-access.js';

describe('story access', () => {
  it('读取长征故事段并保留音频路径', () => {
    const access = getStorySegmentAccess('long-march', 's01a');
    expect(access).toMatchObject({
      atlasId: 'long-march',
      segmentId: 's01a',
      audio: 'audio/s01a-yunjian.m4a',
      requiredFeature: 'voice',
    });
  });

  it('未知段返回 null', () => {
    expect(getStorySegmentAccess('long-march', 'no-such-segment')).toBeNull();
  });

  it('拒绝路径穿越', () => {
    expect(() => resolveMediaPath('long-march', '../other/file.m4a')).toThrow('媒体路径越界');
  });

  it('签名链接包含有效期和签名', () => {
    const url = createMediaUrl('long-march', 'audio/s01a-yunjian.m4a');
    expect(url).toContain('/media/long-march/audio/s01a-yunjian.m4a');
    expect(url).toContain('expires=');
    expect(url).toContain('sig=');
  });
});
