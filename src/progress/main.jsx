// Entry point of the Gym Progress app (gym-progress/index.html). It's its own
// page and home-screen app, but it lives on the same site as Trackrise, so it
// reads the very same on-device data — every lift logged in Trackrise shows up
// here straight away. With cloud sync on, it also pulls the latest from the
// account first, so it's current on a device that hasn't opened Trackrise today.
import '@fontsource-variable/nunito';
import '@fontsource-variable/outfit';
import '../index.css';
import React from 'react';
import ReactDOM from 'react-dom/client';
import GymProgress from './GymProgress.jsx';
import { cloudConfigured, startCloud } from '../sync/cloud.js';

// Gym Progress wears the Gym tab's color.
document.documentElement.dataset.tab = 'gym';

// Same service worker as Trackrise (it covers the whole site), so this app
// opens offline too once it's been visited.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
  });
}

function render() {
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode><GymProgress /></React.StrictMode>
  );
}

if (cloudConfigured) {
  Promise.race([startCloud().catch(() => {}), new Promise(r => setTimeout(r, 3500))]).then(render);
} else {
  render();
}
