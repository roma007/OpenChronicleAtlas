/**
 * 网页版 Sign in with Apple。
 *
 * 用 Apple 官方 JS（popup 模式）拿 authorization code，再交给我们的服务端换
 * id_token。Service ID 的 Primary App ID 绑在 `com.openchronicle.atlas` 上，
 * 所以这里拿到的 `sub` 与 iOS 端完全一致 —— 手机上买过的会员，网页登录即同一个账号。
 */

const SCRIPT_ID = 'appleid-auth-sdk';
const SCRIPT_SRC =
  'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js';

export const APPLE_WEB_CLIENT_ID =
  import.meta.env.VITE_APPLE_WEB_CLIENT_ID ?? 'com.openchronicle.atlas.web';

interface AppleSignInResponse {
  authorization?: { code?: string; id_token?: string; state?: string };
  user?: { email?: string; name?: { firstName?: string; lastName?: string } };
}

interface AppleIDAuth {
  init: (options: {
    clientId: string;
    scope: string;
    redirectURI: string;
    usePopup: boolean;
  }) => void;
  signIn: () => Promise<AppleSignInResponse>;
}

declare global {
  interface Window {
    AppleID?: { auth: AppleIDAuth };
  }
}

let loading: Promise<AppleIDAuth> | null = null;

function loadAppleSdk(): Promise<AppleIDAuth> {
  if (loading) return loading;
  loading = new Promise<AppleIDAuth>((resolve, reject) => {
    const ready = () => {
      const auth = window.AppleID?.auth;
      if (!auth) {
        reject(new Error('Apple 登录脚本加载失败'));
        return;
      }
      auth.init({
        clientId: APPLE_WEB_CLIENT_ID,
        scope: 'name email',
        redirectURI: `${window.location.origin}/membership`,
        usePopup: true,
      });
      resolve(auth);
    };

    if (window.AppleID?.auth) {
      ready();
      return;
    }

    const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', ready, { once: true });
      existing.addEventListener('error', () => reject(new Error('Apple 登录脚本加载失败')), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.addEventListener('load', ready, { once: true });
    script.addEventListener(
      'error',
      () => reject(new Error('Apple 登录脚本加载失败')),
      { once: true },
    );
    document.head.appendChild(script);
  });
  return loading;
}

/** 触发 Apple 登录弹窗，返回授权码。用户取消时抛出 code=popup_closed_by_user。 */
export async function signInWithApple(): Promise<string> {
  const auth = await loadAppleSdk();
  try {
    const result = await auth.signIn();
    const code = result.authorization?.code;
    if (!code) throw new Error('Apple 未返回授权码');
    return code;
  } catch (error) {
    const detail = error as { error?: string } | null;
    if (detail?.error === 'popup_closed_by_user') throw new Error('已取消 Apple 登录');
    throw error instanceof Error ? error : new Error('Apple 登录失败');
  }
}
