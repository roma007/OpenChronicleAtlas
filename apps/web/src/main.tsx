import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, HashRouter } from 'react-router-dom';
import { App } from './App';
import { ErrorBoundary } from './components/system/ErrorBoundary';
import { installGlobalErrorHandlers } from './lib/observability';
import './styles/globals.css';

installGlobalErrorHandlers();

const isDesktop = import.meta.env.MODE === 'desktop';
const Router = isDesktop ? HashRouter : BrowserRouter;

/**
 * 旧版 PWA 曾用 Service Worker 缓存离线内容。产品已不允许离线浏览：
 * 这里只做一次性清理——接管旧注册、清空缓存并注销，之后不再注册。
 */
async function cleanupLegacyServiceWorker(): Promise<void> {
  if (isDesktop || !('serviceWorker' in navigator)) return;
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    if (registrations.length === 0 && !navigator.serviceWorker.controller) return;
    await navigator.serviceWorker.register('/sw.js');
  } catch {
    // 清理失败不影响页面本身
  }
}

void cleanupLegacyServiceWorker();

if (isDesktop) {
  void import('./lib/desktop').then(({ installDesktopLinkHandler }) => {
    installDesktopLinkHandler();
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Router>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </Router>
  </React.StrictMode>,
);
