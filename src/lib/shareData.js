// What goes on the shareable cards, as plain data and words (no drawing here, so
// it is tiny and unit-tested in test/sharecard.test.js). The painting lives in
// src/lib/shareCard.js and is only downloaded when someone opens the share sheet.
//
// PRIVATE BY DEFAULT (shared rule #6 in specs/emotional-features-overview.md):
// the card says the archetype, OVR, level, counts and a headline. No name, money,
// notes, weights or habit names, unless a switch the person turns on adds exactly
// that one thing. `playerCardData` is the only door to the picture: the painting
// code can only read what it returns, so a test can prove nothing else leaks.

const firstWord = s => String(s || '').trim().split(/\s+/)[0] || '';

// The line under the OVR: the challenge day when there is one, else how many
// days the person has shown up. `label` lets a milestone name itself ("30 days shown up").
export function cardLabel({ challenge, daysShown = 0, label } = {}) {
  if (label) return label;
  if (challenge && challenge.name) return `Day ${challenge.day} of ${challenge.name}`;
  if (daysShown > 0) return `${daysShown} ${daysShown === 1 ? 'day' : 'days'} shown up`;
  return 'Day 1';
}

// options.showName (default OFF): adds the FIRST name only, never a full name.
export function playerCardData({ profile, build, challenge = null, daysShown = 0, bestStreak = 0, label, link = '', options = {} } = {}) {
  const b = build || {};
  return {
    name: options.showName ? firstWord(profile) : '',
    archetype: b.archetype || 'Rookie',
    ovr: Number.isFinite(b.ovr) ? b.ovr : 1,
    level: Number.isFinite(b.level) ? b.level : 1,
    daysShown, bestStreak,
    label: cardLabel({ challenge, daysShown, label }),
    link,
  };
}

// The caption that goes with the picture.
export function playerCardText(d) {
  return `${d.name ? `${d.name} · ` : ''}${d.archetype} · Score ${d.ovr}\n${d.label}. Level ${d.level} on Trackrise.${d.link ? ` ${d.link}` : ''}`;
}

// What a screen reader hears for the picture (also its alt text).
export const playerCardAlt = d => `Trackrise card: ${d.name ? `${d.name}, ` : ''}${d.archetype}, Score ${d.ovr}, level ${d.level}. ${d.label}.`;

// The invite card. `url` is the full link; the picture only shows the site name.
export function challengeCardData(ch, url = '') {
  return { name: ch.name, days: ch.days, habits: (ch.habits || []).length, url: String(url).replace(/^https?:\/\//, '').split('?')[0].replace(/\/$/, '') };
}
// The message the sender can edit before sending (Growth may polish the words).
export function challengeCardText(ch, url = '') {
  return `I'm doing ${ch.name} in Trackrise. Want to do it with me? Miss a day, keep your progress.${url ? ` ${url}` : ''}`;
}
// The link a friend opens: the site, the challenge id, and nothing else but where it came from.
// `base` is the site address ending in "/". (The app does not read ?challenge= yet; until
// @reborn builds the receiving side the link just opens Trackrise.)
export const challengeLink = (id, base = '') => `${base}?challenge=${encodeURIComponent(id)}&ref=friend`;
// The link on the player card.
export const cardLink = (base = '') => `${base}?ref=card`;
