// React hook: batches rapid storage writes into one every 500ms.
// Anything still waiting is written straight away when the app is closed or
// sent to the background, so a tick made just before swiping away isn't lost.
import { useEffect, useRef } from 'react';

// ---- generic debounced multi-key storage writer ---------------------------
export function useDebouncedStorage(delay = 500) {
  const timers = useRef({});
  const pending = useRef({});

  // Write everything still waiting, now. Also used before a profile is renamed or deleted.
  const flushNow = useRef(() => {
    const waiting = Object.entries(pending.current);
    pending.current = {};
    return Promise.all(waiting.map(([key, value]) => {
      clearTimeout(timers.current[key]);
      return window.storage.set(key, JSON.stringify(value)).catch(() => {});
    }));
  });

  useEffect(() => {
    const flush = flushNow.current;
    const onHidden = () => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      flush();
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, []);

  const write = (key, value) => {
    if (timers.current[key]) clearTimeout(timers.current[key]);
    pending.current[key] = value;
    timers.current[key] = setTimeout(() => {
      delete pending.current[key];
      window.storage.set(key, JSON.stringify(value)).catch(() => {});
    }, delay);
  };
  write.flush = flushNow.current;
  return write;
}
