// A small confetti burst for wins (all of today's habits done, a goal hit).
// Plain DOM + the Web Animations API: no library, nothing to download.
// Does nothing when confetti is off in Settings, or for people who want less motion.
import { reducedMotion } from './motion.js';
import { getPref } from './prefs.js';

const COLORS = ['#A79DDB', '#D98FA3', '#E0A27F', '#E8CF8A', '#86C0A1', '#8DB6D2'];
// Black & gold bursts for the big milestones (gold shades with a little silver).
const GOLD = ['#ff8a4c', '#f472a6', '#a78bfa', '#4fb8e8', '#56c98d', '#f3c13a'];

export function celebrate({ count = 45, originY = 0.35, gold = false, zIndex = 60 } = {}) {
  const palette = gold ? GOLD : COLORS;
  if (typeof document === 'undefined' || !document.body || !document.body.animate) return;
  if (reducedMotion() || !getPref('confetti')) return;
  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  layer.dataset.confetti = '';
  Object.assign(layer.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: String(zIndex), overflow: 'hidden' });
  document.body.appendChild(layer);
  const w = window.innerWidth, h = window.innerHeight;
  let longest = 0;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span');
    const size = 6 + Math.random() * 7;
    const round = Math.random() < 0.35;
    Object.assign(p.style, {
      position: 'absolute', left: `${w / 2}px`, top: `${h * originY}px`,
      width: `${size}px`, height: `${round ? size : size * 0.45}px`,
      background: palette[i % palette.length], borderRadius: round ? '50%' : '2px',
    });
    layer.appendChild(p);
    const angle = Math.random() * Math.PI * 2;
    const speed = 120 + Math.random() * 260;
    const dx = Math.cos(angle) * speed;
    const dy = Math.sin(angle) * speed - 160;
    const fall = h * 0.55 + Math.random() * h * 0.3;
    const spin = (Math.random() - 0.5) * 1080;
    const duration = 1300 + Math.random() * 900;
    longest = Math.max(longest, duration);
    p.animate([
      { transform: 'translate(-50%, -50%) rotate(0deg)', opacity: 1 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${spin / 2}deg)`, opacity: 1, offset: 0.35 },
      { transform: `translate(calc(-50% + ${dx * 1.3}px), calc(-50% + ${dy + fall}px)) rotate(${spin}deg)`, opacity: 0 },
    ], { duration, easing: 'cubic-bezier(.15,.7,.4,1)', fill: 'forwards' });
  }
  setTimeout(() => layer.remove(), longest + 100);
}
