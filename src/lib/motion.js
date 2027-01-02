// Small, gentle animations for the moments that matter: a habit tick pops, the
// ring fills and counts up, a deleted habit slides away (and back on Undo), the
// Undo bar rises, and a new tab slides in. Every one is under half a second.
//
// How it works
//  - Only `animate` from the `motion` package is used, and it is loaded in the
//    background after the app opens (a separate file), so the first screen is
//    not slowed down. Until it has arrived, everything just appears at once.
//  - People who set "Reduce motion" on their phone get no animation at all:
//    every helper checks that first and simply shows the finished state.
//  - Colors are never touched here; only size, position and numbers.
import { useEffect, useLayoutEffect, useRef } from 'react';
import { getPref } from './prefs.js';

let animateFn = null;
let loading = null;

// Asked for on the phone itself, or with "Less movement" in Settings.
export const reducedMotion = () => phoneWantsCalm() || getPref('calm');
export function phoneWantsCalm() {
  return typeof window !== 'undefined' && !!window.matchMedia
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Start loading Motion (call once, when the app is idle). Safe to call twice.
export function preloadMotion() {
  if (animateFn || loading || reducedMotion()) return loading;
  loading = import('./motionLib.js').then(m => { animateFn = m.animate; }).catch(() => { /* no animation, nothing breaks */ });
  return loading;
}

// The animate function, or null when it isn't ready or motion is off.
export const getAnimate = () => (reducedMotion() ? null : animateFn);

const POP = { type: 'spring', bounce: 0.55, duration: 0.4 };
const SOFT = { type: 'spring', bounce: 0.25, duration: 0.4 };

// A small "pop" on an element (a tick circle, a streak number).
export function pop(el, from = 0.6) {
  const animate = getAnimate();
  if (animate && el) animate(el, { scale: [from, 1] }, POP);
}

// Slide a row out to the left, then close the gap. Resolves when finished
// (immediately when motion is off), so the caller can then really delete it.
export async function slideOut(el) {
  const animate = getAnimate();
  if (!animate || !el) return;
  el.style.pointerEvents = 'none';
  const h = el.getBoundingClientRect().height;
  el.style.overflow = 'hidden';
  await animate(el, { x: [0, '-110%'], opacity: [1, 0] }, { duration: 0.2, ease: 'easeIn' }).finished.catch(() => {});
  await animate(el, { height: [`${h}px`, '0px'], marginTop: ['0px', '-6px'] }, { duration: 0.16, ease: 'easeOut' }).finished.catch(() => {});
}

// Slide a row back in from the left (Undo, or a new row).
export function slideIn(el) {
  const animate = getAnimate();
  if (animate && el) animate(el, { x: ['-110%', 0], opacity: [0, 1] }, SOFT);
}

// The Undo bar rises from just below.
export function riseIn(el) {
  const animate = getAnimate();
  if (animate && el) animate(el, { y: [28, 0], opacity: [0, 1] }, SOFT);
}

// New tab: the page slides in a little from the side it lives on.
export function tabIn(el, dir = 1) {
  const animate = getAnimate();
  if (!animate || !el) return false;
  animate(el, { x: [28 * dir, 0], opacity: [0, 1] }, { duration: 0.28, ease: [0.2, 0.8, 0.2, 1] })
    .finished.then(() => { el.style.transform = ''; el.style.opacity = ''; }).catch(() => {});
  return true;
}

// Count from one number to another (the ring and its percent move together).
// Counts a number up (or down) over ~0.45 s. Uses requestAnimationFrame, not
// Motion: the 'motion/mini' build only animates elements, so animate(0, 7) never
// moved and the number stayed stuck at 0. Always ends exactly on `to`.
export function countTo(from, to, onUpdate, duration = 450) {
  const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : null;
  if (reducedMotion() || !raf || from === to) { onUpdate(to); return null; }
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const start = now();
  let stopped = false;
  onUpdate(from);
  const step = () => {
    if (stopped) return;
    const t = Math.min(1, (now() - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);            // ease-out
    onUpdate(t >= 1 ? to : from + (to - from) * eased);
    if (t < 1) raf(step);
  };
  raf(step);
  return { stop() { stopped = true; } };
}

// --- React hooks -------------------------------------------------------------

// Pops the element when `on` turns from false to true (not on first draw).
export function usePopWhenOn(ref, on) {
  const prev = useRef(on);
  useEffect(() => {
    if (on && !prev.current) pop(ref.current);
    prev.current = on;
  }, [on, ref]);
}

// Gives the element a little bump when a number goes up.
export function useBumpWhenUp(ref, value) {
  const prev = useRef(value);
  useEffect(() => {
    if (value > prev.current) pop(ref.current, 0.8);
    prev.current = value;
  }, [value, ref]);
}

// Fills a progress ring and counts its percent. The ring is drawn finished
// first (so it is right with no animation), then re-run from the old value.
export function useRingMotion(pct, circumference) {
  const circle = useRef(null);
  const label = useRef(null);
  const shown = useRef(null);       // what the screen shows right now
  const run = useRef(null);
  useLayoutEffect(() => {
    const paint = v => {
      if (circle.current) circle.current.style.strokeDashoffset = String(circumference * (1 - v / 100));
      if (label.current) label.current.textContent = `${Math.round(v)}%`;
      shown.current = v;
    };
    if (run.current) run.current.stop();
    const from = shown.current == null ? 0 : shown.current;   // first draw fills from empty
    run.current = countTo(from, pct, paint);
    return () => { if (run.current) run.current.stop(); };
  }, [pct, circumference]);
  return { circle, label };
}

// Slides the new tab's page in; `order` is the tab order so it comes from the
// side the tab sits on. Skips the very first draw.
export function useTabSlide(ref, tab, order) {
  const prev = useRef(tab);
  useEffect(() => {
    if (prev.current !== tab) {
      const dir = Math.sign(order.indexOf(tab) - order.indexOf(prev.current)) || 1;
      tabIn(ref.current, dir);
    }
    prev.current = tab;
  }, [tab, order, ref]);
}
