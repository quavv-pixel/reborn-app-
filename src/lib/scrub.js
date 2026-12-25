// Removes sign-in secrets from text before it leaves the phone in a crash
// report (Sentry). Account emails (confirm / reset password) open the app
// with a one-time login token in the address, e.g.
//   https://app/#access_token=eyJ...&refresh_token=abc&type=recovery
// If anything crashes while that address is showing, the crash report would
// carry the token, and anyone who can read the report could sign in as that
// person. So every URL, message and breadcrumb is passed through here first.
// Pure functions: unit-tested in test/scrub.test.js.

const SECRET_PARAMS = 'access_token|refresh_token|provider_token|provider_refresh_token|token_hash|token|code|api[-_]?key|password|apikey';
const PARAM_RE = new RegExp(`([?#&](?:${SECRET_PARAMS})=)[^&#\\s"']*`, 'gi');
// A bare JSON Web Token anywhere in a string (three base64url parts, header starts "eyJ").
const JWT_RE = /eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g;
// "Bearer <anything>" in a logged header or message.
const BEARER_RE = /(Bearer\s+)[A-Za-z0-9._~+/=-]{8,}/gi;

export const REDACTED = '[redacted]';

export function scrubText(s) {
  if (typeof s !== 'string' || !s) return s;
  return s.replace(PARAM_RE, `$1${REDACTED}`).replace(JWT_RE, REDACTED).replace(BEARER_RE, `$1${REDACTED}`);
}

// Sentry's beforeSend: clean the page URL, headers, messages, exception
// texts and breadcrumbs in place. Never throws (a broken scrubber must not
// break crash reporting); if something unexpected happens the event is
// dropped instead of risking a leak.
export function scrubEvent(event) {
  try {
    if (!event || typeof event !== 'object') return event;
    if (event.request) {
      event.request.url = scrubText(event.request.url);
      if (event.request.query_string) event.request.query_string = REDACTED;
      if (event.request.headers) {
        for (const k of Object.keys(event.request.headers)) {
          if (/^(authorization|cookie|referer)$/i.test(k)) event.request.headers[k] = REDACTED;
          else event.request.headers[k] = scrubText(event.request.headers[k]);
        }
      }
      if (event.request.cookies) event.request.cookies = REDACTED;
    }
    if (typeof event.message === 'string') event.message = scrubText(event.message);
    if (event.transaction) event.transaction = scrubText(event.transaction);
    const values = event.exception && event.exception.values;
    if (Array.isArray(values)) for (const v of values) if (v) v.value = scrubText(v.value);
    if (Array.isArray(event.breadcrumbs)) event.breadcrumbs = event.breadcrumbs.map(scrubBreadcrumb);
    return event;
  } catch {
    return null;
  }
}

export function scrubBreadcrumb(b) {
  if (!b || typeof b !== 'object') return b;
  if (typeof b.message === 'string') b.message = scrubText(b.message);
  if (b.data && typeof b.data === 'object') {
    for (const k of ['url', 'from', 'to']) if (typeof b.data[k] === 'string') b.data[k] = scrubText(b.data[k]);
  }
  return b;
}
