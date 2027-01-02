// Rest timer for the gym. It starts by itself each time you add a lift for
// today, sits above the bottom menu (so it stays on screen if you switch tabs),
// and beeps + buzzes when the rest is over.
// The time is worked out from a fixed end time, not by counting ticks, so it
// stays right even if the phone locks or the browser slows the page down.
import { useEffect, useState } from 'react';
import { getPref } from '../lib/prefs.js';

export const REST_CHOICES = [60, 90, 120, 180];
const PREF_KEY = 'reborn:rest-seconds';

// How long a rest is, per phone. 0 means the timer is off.
export function loadRestSeconds() {
  try {
    const v = parseInt(localStorage.getItem(PREF_KEY), 10);
    if (v === 0 || REST_CHOICES.includes(v)) return v;
  } catch { /* storage blocked: use the default */ }
  return 90;
}
export function saveRestSeconds(v) {
  try { localStorage.setItem(PREF_KEY, String(v)); } catch { /* not important */ }
}

export function fmtClock(secs) {
  const s = Math.max(0, Math.ceil(secs));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// iPhones only let a page play sound if the sound system was switched on
// during a tap. We switch it on when you tap Add, then reuse it for the beep.
let audio = null;
export function unlockSound() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!audio) audio = new AC();
    if (audio.state === 'suspended') audio.resume();
  } catch { /* no sound on this phone */ }
}
function beep() {
  try {
    if (!audio || !getPref('restSound')) return;
    const t0 = audio.currentTime;
    [0, 0.25].forEach(offset => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, t0 + offset);
      gain.gain.exponentialRampToValueAtTime(0.25, t0 + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + offset + 0.18);
      osc.connect(gain).connect(audio.destination);
      osc.start(t0 + offset);
      osc.stop(t0 + offset + 0.2);
    });
  } catch { /* ignore */ }
  if (getPref('restBuzz')) testBuzz();
}
// Settings plays these when you switch them on, so you know what to expect.
export const testBeep = () => { unlockSound(); beep(); };
export const testBuzz = () => { try { navigator.vibrate?.([200, 100, 200]); } catch { /* ignore */ } };

// end: when the rest finishes (ms). length: the full rest, in seconds.
// inline: drawn inside the Gym "Log a set" card (so it never covers the Add
// button); otherwise it floats above the bottom menu on the other tabs.
export default function RestTimer({ end, length, onAdjust, onStop, onPickLength, inline = false }) {
  const [now, setNow] = useState(() => Date.now());
  const [picking, setPicking] = useState(false);
  const left = (end - now) / 1000;
  const done = left <= 0;

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    const wake = () => setNow(Date.now());
    document.addEventListener('visibilitychange', wake);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', wake); };
  }, []);

  // Beep once when the rest runs out, then hide a few seconds later.
  useEffect(() => {
    if (!done) return undefined;
    if (Date.now() - end < 3000) beep(); // don't beep for a rest that ended long ago
    const id = setTimeout(onStop, 5000);
    return () => clearTimeout(id);
  }, [done, end, onStop]);

  // Lift any Undo bar above this one so they never cover each other.
  useEffect(() => {
    if (inline) return undefined;
    document.documentElement.style.setProperty('--rest-bar', '64px');
    return () => document.documentElement.style.removeProperty('--rest-bar');
  }, [inline]);

  const pct = done ? 100 : Math.min(100, Math.max(0, (1 - left / length) * 100));
  const small = 'text-xs font-semibold px-2.5 py-1.5 flex-shrink-0';
  const smallStyle = { borderRadius: 999, background: inline ? 'var(--panel)' : 'var(--field)', color: 'var(--text)' };

  const box = (
      <div className="w-full max-w-md overflow-hidden" role="timer" aria-live="off" data-testid="rest-timer"
        style={inline
          ? { background: 'var(--field)', borderRadius: 14, marginTop: 10 }
          : { background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 18, boxShadow: '0 6px 24px rgba(0,0,0,.25)' }}>
        <div className="flex items-center gap-2 pl-4 pr-2 py-2">
          {done ? (
            <span className="flex-1 text-sm font-semibold" role="status" data-testid="rest-done" style={{ color: 'var(--accent)' }}>Rest over: next set! 💪</span>
          ) : (
            <button type="button" onClick={() => setPicking(p => !p)} className="flex-1 text-left flex items-baseline gap-2"
              aria-label={`Rest, ${fmtClock(left)} left. Change rest length`} aria-expanded={picking}>
              <span className="text-xs" style={{ color: 'var(--dim)' }}>Rest</span>
              <span className="font-display text-xl font-bold tabular-nums" data-testid="rest-left">{fmtClock(left)}</span>
            </button>
          )}
          {!done && <button type="button" onClick={() => onAdjust(-15)} className={small} style={smallStyle} aria-label="15 seconds less">−15</button>}
          {!done && <button type="button" onClick={() => onAdjust(15)} className={small} style={smallStyle} aria-label="15 seconds more">+15</button>}
          <button type="button" onClick={onStop} className={small} style={{ ...smallStyle, background: 'transparent', color: 'var(--dim)' }}>{done ? 'Close' : 'Skip'}</button>
        </div>
        {picking && !done && (
          <div className="flex items-center gap-1.5 px-4 pb-2 flex-wrap" role="group" aria-label="Rest length">
            <span className="text-[12px] mr-1" style={{ color: 'var(--dim)' }}>Rest length:</span>
            {REST_CHOICES.map(s => (
              <button key={s} type="button" onClick={() => { setPicking(false); onPickLength(s); }}
                aria-pressed={s === length} className="text-xs px-2.5 py-1"
                style={{ borderRadius: 999, border: `1px solid ${s === length ? 'var(--accent)' : 'var(--border)'}`, color: s === length ? 'var(--accent)' : 'var(--text)' }}>
                {fmtClock(s)}
              </button>
            ))}
            <button type="button" onClick={() => { setPicking(false); onPickLength(0); }} className="text-xs px-2.5 py-1"
              style={{ borderRadius: 999, border: '1px solid var(--border)', color: 'var(--dim)' }}>Turn off</button>
          </div>
        )}
        <div style={{ height: 3, background: 'var(--border)' }}>
          <div style={{ height: '100%', width: `${pct}%`, background: 'var(--accent)', transition: 'width .25s linear' }} />
        </div>
      </div>
  );
  if (inline) return box;
  return (
    <div className="fixed inset-x-0 z-40 flex justify-center px-4" style={{ bottom: 'calc(76px + env(safe-area-inset-bottom, 0px))' }}>
      {box}
    </div>
  );
}
