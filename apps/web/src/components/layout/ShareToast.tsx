import { useEffect, useState } from 'react';

/** 分享结果提示：显示在页头下方，自动消失。 */
export function ShareToast() {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let timer: number | undefined;
    const onNotice = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (!detail) return;
      setMessage(detail);
      if (timer !== undefined) window.clearTimeout(timer);
      timer = window.setTimeout(() => setMessage(null), 3000);
    };
    window.addEventListener('atlas-share-notice', onNotice);
    return () => {
      window.removeEventListener('atlas-share-notice', onNotice);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, []);

  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed left-1/2 top-[7.5rem] z-[70] w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-full bg-ink px-4 py-2 text-center text-xs leading-5 text-parchment shadow-panel md:top-20"
    >
      {message}
    </div>
  );
}
