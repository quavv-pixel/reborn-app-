// What goes on the shareable cards, as plain data and words (no drawing here, so
// it is tiny and unit-tested in test/sharecard.test.js). The painting lives in
// src/lib/shareCard.js and is only downloaded when someone opens the share sheet.

// The line under the OVR: the challenge day when there is one, else how many
// days the person has shown up. `label` lets a milestone name itself ("30 days shown up").
export function cardLabel({ challenge, daysShown = 0, label } = {}) {
  if (label) return label;
  if (challenge && challenge.name) return `Day ${challenge.day} of ${challenge.name}`;
  if (daysShown > 0) return `${daysShown} ${daysShown === 1 ? 'day' : 'days'} shown up`;
  return 'Day 1';
}

export function playerCardData({ profile, build, challenge = null, daysShown = 0, bestStreak = 0, label } = {}) {
  const b = build || {};
  return {
    name: String(profile || 'Player').trim() || 'Player',
    archetype: b.archetype || 'Rookie',
    ovr: Number.isFinite(b.ovr) ? b.ovr : 1,
    level: Number.isFinite(b.level) ? b.level : 1,
    daysShown, bestStreak,
    label: cardLabel({ challenge, daysShown, label }),
  };
}

// The caption that goes with the picture.
export function playerCardText(d) {
  return `${d.name} · ${d.archetype} · OVR ${d.ovr}\n${d.label}. Level ${d.level} on REBORN.`;
}

export function challengeCardData(ch, url = '') {
  return { name: ch.name, days: ch.days, habits: (ch.habits || []).length, url: String(url).replace(/^https?:\/\//, '') };
}
export function challengeCardText(ch, url = '') {
  return `I'm starting ${ch.name} (${ch.days} days). Start with me${url ? `: ${url}` : '.'}`;
}
// The link a friend opens. (The app does not read ?challenge= yet; until it does the link just opens REBORN.)
export const challengeLink = (id, origin = '', path = '/') => `${origin}${path}?challenge=${encodeURIComponent(id)}`;
