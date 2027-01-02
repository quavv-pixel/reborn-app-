import './storage.js'; // must run before App.jsx, which calls window.storage on load
import '@fontsource-variable/nunito';
import '@fontsource-variable/outfit';
import './index.css'; // Tailwind — the component's className utilities need this
import React from 'react';
import ReactDOM from 'react-dom/client';
import LifeTracker from './LifeTracker.jsx';
import { ErrorBoundary, initMonitoring } from './monitoring.jsx';
import { cloudConfigured, startCloud } from './sync/cloud.js';
import { CloudOverlay } from './components/AccountPanel.jsx';
import SaveProblem from './components/SaveProblem.jsx';
import { isNativeApp } from './platform.js';

initMonitoring();

// Register the service worker on every visit (not just when the bell is
// tapped) so the app is saved for offline use from the first open.
// Production only: in `npm run dev` a caching worker would serve stale files.
// Not in the App Store / Google Play app: its files already live on the phone.
if (import.meta.env.PROD && !isNativeApp && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
  });
}

// Ask the phone to keep Trackrise's data even when it runs low on space.
// Without this, a browser may quietly clear a website's saved data to free
// room (Safari also does this to sites not opened in a while). Most phones
// say yes automatically for apps on the Home Screen; a "no" changes nothing.
if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persisted()
    .then(already => already || navigator.storage.persist())
    .catch(() => {});
}

function render() {
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <ErrorBoundary>
        <LifeTracker />
        <CloudOverlay />
        <SaveProblem />
      </ErrorBoundary>
    </React.StrictMode>
  );
}

// With cloud sync on, fetch the latest data BEFORE the first screen draws,
// so you never see yesterday's numbers flash and then change. Capped at
// 3.5 seconds: on a bad connection the app opens with what's on the phone
// and syncs in the background.
function start() {
  if (cloudConfigured) {
    Promise.race([startCloud().catch(() => {}), new Promise(r => setTimeout(r, 3500))]).then(render);
  } else {
    render();
  }
}

// Store app: if the phone cleared the web view's saved data, put it back from
// the app's own file copy before anything reads it (see native/durable.js).
if (isNativeApp) {
  import('./native/bars.js').then(m => m.matchStatusBar()).catch(() => {});
  import('./native/durable.js').then(m => m.restoreIfWiped()).catch(() => {}).then(start);
} else {
  start();
}
