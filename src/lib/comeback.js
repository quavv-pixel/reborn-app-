// Words and the "once a day" memory for the Bounced back toast. The rule for what
// counts as a bounce lives in progress.js (isBounceTick / bounceDays); the test is
// test/comeback.test.js. The line is Growth's: "One miss is noise." (they may rewrite it).
export const BOUNCE_TITLE = 'Bounced back';
export const BOUNCE_TEXT = 'One miss is noise. You’re back.';

// The date the toast was last shown, per profile on this phone: it shows at most
// once a day, and un-ticking then ticking again does not bring it back.
export const bounceKey = profile => `reborn:bounce:${profile}`;
