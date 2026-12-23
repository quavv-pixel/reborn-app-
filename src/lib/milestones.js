// Milestone moments: the big full-screen "you showed up" screens.
// Plain functions with no screen code, unit-tested in test/milestones.test.js.
//
// A milestone is a number of DAYS SHOWN UP (days you ticked a habit or logged a
// workout, in a row or not), so it can only go up and a bad week can't take it
// away. Each one is celebrated once per profile, on the day it is reached.
export const MILESTONES = [7, 30, 100, 365];

// How far along the road to the next milestone? Drives the thin gold rail
// behind the "shown up" badge. Past the last one the rail stays full.
export function milestoneProgress(count) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  const next = MILESTONES.find(m => m > n) || null;
  const prev = [...MILESTONES].reverse().find(m => m <= n) || 0;
  if (!next) return { next: null, prev, pct: 100, toGo: 0 };
  return { next, prev, pct: Math.round(((n - prev) / (next - prev)) * 100), toGo: next - n };
}

// Which milestone did going from `before` to `after` days just reach?
//  - null unless it really was a step up of one day (an import or a cloud sync
//    that brings in 40 days at once must not throw a party)
//  - null if that milestone (or a bigger one) was already celebrated (`seen`)
export function crossedMilestone(before, after, seen = 0) {
  if (!(after > before) || after - before > 1) return null;
  const hit = MILESTONES.filter(m => before < m && after >= m && m > seen);
  return hit.length ? hit[hit.length - 1] : null;
}

// Words for each milestone screen. Warm and true: they only say what happened.
// (Wording is a first draft for @growth to polish.)
const COPY = {
  7: { kicker: 'A whole week', title: 'You showed up.', text: 'Seven days. That is not luck, that is a habit starting to stick.' },
  30: { kicker: 'One month', title: 'You are that person now.', text: 'Thirty days of showing up. This is who you are, not just something you try.' },
  100: { kicker: 'Legend', title: 'One hundred days.', text: 'Most people quit in the first week. You are still here.' },
  365: { kicker: 'One year', title: 'A whole year.', text: 'Three hundred and sixty-five days of showing up. Look how far you came.' },
};

export function milestoneCopy(m, firstName = '') {
  const c = COPY[m] || { kicker: 'Milestone', title: `${m} days of showing up.`, text: 'Keep going.' };
  const name = String(firstName || '').trim();
  return { ...c, name, label: `Day ${m}`, aria: `Milestone: ${m} days shown up. ${c.title}` };
}

// Per-profile memory of the biggest milestone already celebrated (this phone only).
export const milestoneKey = profile => `reborn:milestone:${profile}`;
