// React hook: batches rapid storage writes into one every 500ms.
// Anything still waiting is written straight away when the app is closed or
// sent to the background, so a tick made just before swiping away isn't lost.
import { useEffect, useRef } from 'react';

// ---- generic debounced multi-key storage writer ---------------------------
export function useDebouncedStorage(delay = 500) {
  const timers = useRef({});
  const pending = useRef({});

  useEffect(() => {
    const flush = () => {
      for (const [key, value] of Object.entries(pending.current)) {
        clearTimeout(timers.current[key]);
        window.storage.set(key, JSON.stringify(value)).catch(() => {});
      }
      pending.current = {};
    };
    const onHidden = () => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      flush();
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, []);

  return (key, value) => {
    if (timers.current[key]) clearTimeout(timers.current[key]);
    pending.current[key] = value;
    timers.current[key] = setTimeout(() => {
      delete pending.current[key];
      window.storage.set(key, JSON.stringify(value)).catch(() => {});
    }, delay);
  };
}
