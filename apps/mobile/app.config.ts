import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: '史迹时空',
  slug: config.slug ?? 'openchronicle-atlas',
  version: '1.0.347',
  scheme: 'atlas',
  ios: {
    ...config.ios,
    supportsTablet: true,
    buildNumber: '10347',
    bundleIdentifier: 'com.openchronicle.atlas',
    appleTeamId: 'R2TCRBA6NZ',
    infoPlist: {
      NSAppTransportSecurity: { NSAllowsLocalNetworking: true },
      ITSAppUsesNonExemptEncryption: false,
      // expo-gaode-map 在 iOS 侧硬依赖 AMapLocation（会链接 CoreLocation）。
      // 即便应用不主动请求定位，也必须有用途描述，否则上传会报 ITMS-90683。
      NSLocationWhenInUseUsageDescription: '用于在地图上显示当前位置与附近内容。',
    },
  },
  android: {
    ...config.android,
    package: 'com.openchronicle.atlas',
    versionCode: 10347,
    blockedPermissions: [
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.ACCESS_COARSE_LOCATION',
      'android.permission.SYSTEM_ALERT_WINDOW',
      // Expo Android 模板默认声明 VIBRATE，但应用没有任何震动功能，移除以免隐私政策/商店权限说明多一条。
      'android.permission.VIBRATE',
      // 仅高德离线地图组件引入；本应用未启用离线地图包，移除以免申请外部存储权限。
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
    ],
  },
  plugins: [
    './plugins/with-remove-macos-plist',
    './plugins/with-ios-dsyms',
    './plugins/with-ipad-orientations',
    './plugins/with-android-gradle',
    './plugins/with-huawei',
    './plugins/with-android-signing',
    './plugins/with-proguard',
    'expo-iap',
    [
      'expo-apple-authentication',
      {
        // 给 iOS target 写成 com.apple.developer.applesignin entitlement
        usesAppleSignIn: true,
      },
    ],
    [
      'expo-build-properties',
      { android: { usesCleartextTraffic: false }, ios: { deploymentTarget: '16.4' } },
    ],
    [
      'expo-gaode-map',
      {
        androidKey: process.env.EXPO_PUBLIC_AMAP_ANDROID_KEY,
        iosKey: process.env.EXPO_PUBLIC_AMAP_IOS_KEY,
        enableLocation: false,
      },
    ],
  ],
});
