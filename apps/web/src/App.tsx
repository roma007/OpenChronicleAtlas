import { Navigate, Route, Routes } from 'react-router-dom';
import { OfflineBanner } from './components/layout/OfflineBanner';
import { SkipLink } from './components/layout/SkipLink';
import { PwaUpdatePrompt } from './components/layout/PwaUpdatePrompt';
import { DataUpdatePrompt } from './components/layout/DataUpdatePrompt';
import { AboutPage } from './pages/AboutPage';
import { AtlasGalleryPage } from './pages/AtlasGalleryPage';
import { AtlasPage } from './pages/AtlasPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { SearchPage } from './pages/SearchPage';

/** 桌面端不内置数据、无离线缓存，不显示「已缓存内容仍可浏览」横幅。 */
const isDesktop = import.meta.env.MODE === 'desktop';

export function App() {
  return (
    <>
      <SkipLink />
      {isDesktop ? null : <OfflineBanner />}
      <PwaUpdatePrompt />
      <DataUpdatePrompt />
      <Routes>
        <Route path="/" element={<AtlasGalleryPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/atlas/:atlasId" element={<AtlasPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
