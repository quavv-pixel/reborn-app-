// How one person's Home looks: the look, and the parts they turned off.
// Saved per profile on this phone. Used by Home itself and by Settings.
import { changed, useSaved } from './prefs.js';

export const LOOKS = [
  { id: 'balloons', name: 'Balloons', dots: ['#7a3b8f', '#ff8a4c', '#4fb8e8'] },
  { id: 'records', name: 'Records', dots: ['#ffc09c', '#ff8a4c', '#141216'] },
  { id: 'gems', name: 'Gems', dots: ['#0f6e72', '#a78bfa', '#56c98d'] },
  { id: 'buddies', name: 'Buddies', dots: ['#ffd9c2', '#f472a6', '#56c98d'] },
];
// Cards people can hide from Home ("Edit Home" at the bottom). The greeting
// and today's habits always stay. Saved per profile, on this phone.
export const HOME_PARTS = [
  ['mood', 'Mood'],
  ['plan', 'My plan row'],
  ['gym', 'Gym row'],
  ['money', 'Money row'],
  ['week', 'Your week'],
  ['pinned', 'Pinned notes'],
  ['quote', 'Quote'],
];
const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
const save = (key, value) => { try { localStorage.setItem(key, value); } catch { /* not important */ } changed(); };

export function useHomeLook(profile) {
  const key = `reborn:home-look:${profile}`, v = useSaved(() => read(key));
  return [LOOKS.some(l => l.id === v) ? v : 'balloons', id => save(key, id)];
}
export function useHomeHidden(profile) {
  const key = `reborn:home-hidden:${profile}`, v = useSaved(() => read(key));
  let hidden = [];
  try { const list = JSON.parse(v || '[]'); if (Array.isArray(list)) hidden = list; } catch { /* unreadable: show everything */ }
  return [hidden, part => save(key, JSON.stringify(hidden.includes(part) ? hidden.filter(p => p !== part) : [...hidden, part]))];
}
