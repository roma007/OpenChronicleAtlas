import { Navigate, Route, Routes } from 'react-router-dom';
import { OfflineBanner } from './components/layout/OfflineBanner';
import { SkipLink } from './components/layout/SkipLink';
import { DataUpdatePrompt } from './components/layout/DataUpdatePrompt';
import { AboutPage } from './pages/AboutPage';
import { AtlasGalleryPage } from './pages/AtlasGalleryPage';
import { AtlasPage } from './pages/AtlasPage';
import { DownloadPage } from './pages/DownloadPage';
import { MembershipPage } from './pages/MembershipPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { SearchPage } from './pages/SearchPage';

/** 三端都不提供离线浏览，断网时统一提示需要联网。 */
export function App() {
  return (
    <>
      <SkipLink />
      <OfflineBanner />
      <DataUpdatePrompt />
      <Routes>
        <Route path="/" element={<AtlasGalleryPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/membership" element={<MembershipPage />} />
        <Route path="/download" element={<DownloadPage />} />
        <Route path="/atlas/:atlasId" element={<AtlasPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
