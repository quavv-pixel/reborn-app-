// Turns an error into a small, safe crash report for our own server (api/report-crash.js).
// It carries the error text, where in the code it happened, the app version and the kind of
// device. Never names, habits, notes, amounts or the address bar. Pure: see test/crash.test.js.
import { scrubText } from './scrub.js';

// Not bugs: the browser grumbling, another site's script, or a lost connection.
const NOISE = /ResizeObserver loop|Script error\.?$|Failed to fetch|Load failed|NetworkError|dynamically imported module|Importing a module script failed|AbortError|QuotaExceeded/i;

// An error can quote what it choked on ('"my note…" is not valid JSON'). Keep short code words
// like 'name', drop anything that could be something a person typed.
export function cleanMessage(text) {
  return scrubText(String(text || 'Unknown error').slice(0, 600)).replace(/"[^"]*"?\.{0,3}( is not valid JSON)/g, '"…"$1').replace(/(["'`])(?:(?!\1).)*[^\w.$[\]()#-](?:(?!\1).)*\1/g, '$1…$1')
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '…').replace(/(["'`])[^"'`]{24,}\1/g, '$1…$1').slice(0, 300);
}

export function deviceKind(ua = '') {
  const ios = /(?:iPhone|iPad).*? OS (\d+)/.exec(ua), safari = /Version\/(\d+)/.exec(ua), droid = /Android (\d+)/.exec(ua);
  if (ios) return `iPhone or iPad, iOS ${safari ? safari[1] : ios[1]}`;
  return droid ? `Android ${droid[1]}` : 'Computer';
}

export function crashReport(error, { version = '', ua = '', where = '' } = {}) {
  const message = cleanMessage(error && error.message ? `${error.name || 'Error'}: ${error.message}` : error);
  if (NOISE.test(message)) return null;
  // Only the "at file:line" part of each line: the first line repeats the message.
  const stack = scrubText(String((error && error.stack) || '')).split('\n').map(l => l.trim()).filter(l => /:\d+:\d+\)?$/.test(l))
    .map(l => l.replace(/https?:\/\/[^/\s)]+|capacitor:\/\/[^/\s)]+/g, '')).slice(0, 12).join('\n').slice(0, 1800);
  return { message, stack, where: String(where).slice(0, 40), version: String(version).slice(0, 20), device: deviceKind(ua) };
}
