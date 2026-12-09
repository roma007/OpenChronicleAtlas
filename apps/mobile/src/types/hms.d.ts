/**
 * 华为 HMS 社区包的本地类型声明（包内 index.d.ts 缺失/不完整）。
 * 只声明我们实际用到的接口，避免 `any` 扩散。
 */

declare module '@hmscore/react-native-hms-account' {
  export const HMSAuthParamConstants: {
    DEFAULT_AUTH_REQUEST_PARAM: string;
    DEFAULT_AUTH_REQUEST_PARAM_GAME: string;
  };
  export const HMSAuthRequestOptionConstants: {
    ID_TOKEN: string;
    ID: string;
    ACCESS_TOKEN: string;
    AUTHORIZATION_CODE: string;
    EMAIL: string;
    PROFILE: string;
    MOBILENUMBER: string;
    UID: string;
    CARRIERID: string;
  };
  export const HMSAuthScopeListConstants: {
    OPENID: string;
    EMAIL: string;
    PROFILE: string;
    GAME: string;
  };
  export interface HuaweiSignInResult {
    accessToken?: string;
    idToken?: string;
    openId?: string;
    displayName?: string;
    email?: string;
    [key: string]: unknown;
  }
  export const HMSAccountAuthService: {
    signIn(options: {
      accountAuthParams: string;
      authRequestOption: string[];
      authScopeList?: string[];
    }): Promise<HuaweiSignInResult>;
    signOut(): Promise<null>;
  };
}
