import type { ShareState } from '@atlas/shared';

export type RootStackParamList = {
  Gallery: undefined;
  Atlas: {
    atlasId: string;
    t?: string;
    event?: string;
    share?: ShareState;
    /** 调试/分享：进入后自动播放 */
    play?: boolean;
    /** 调试/分享：进入后自动开启跟随镜头 */
    follow?: boolean;
  };
  Search:
    | {
        atlasId?: string;
        regions?: string[];
        regionLabel?: string;
      }
    | undefined;
  Membership: undefined;
};
