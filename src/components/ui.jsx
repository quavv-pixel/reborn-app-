// Shared building blocks: Panel, Stat, ProgressBar, buttons, Header, BottomNav.
// All colors come from the CSS variables in src/index.css (one palette,
// light or dark following the phone's setting).
import { Bell, BellOff, ChevronRight, CircleHelp, Dumbbell, Home, ListChecks, StickyNote, Wallet } from 'lucide-react';
import { useEffect, useRef } from 'react';
import Logo from './Logo.jsx';
import { getAnimate, riseIn, useBumpWhenUp, usePopWhenOn } from '../lib/motion.js';
import { streakWords } from '../lib/firstwin.js';

export const inputStyle = { background: 'var(--field)', border: '1px solid var(--border)', color: 'var(--text)' };
export const dimText = { color: 'var(--dim)' };
// Small icon buttons (delete, pin, edit…): the icon stays small, but the
// tappable area is a full 44×44, the size a thumb can hit reliably.
export const ICON_BTN = { minWidth: 44, minHeight: 44, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', margin: '-8px -6px' };

// A card. A gentle top-to-bottom gradient, a thin border, and a hairline of
// light along the top edge: on a black screen that one line is what makes a
// card look like an object instead of a painted rectangle. (No blur — older
// phones can't draw it.)
export function glassCard(radius = 18) {
  return {
    background: 'linear-gradient(180deg, var(--panel-top) 0%, var(--panel) 62%)',
    border: '1px solid var(--border)',
    borderRadius: radius,
    boxShadow: 'inset 0 1px 0 var(--hairline), var(--shadow)',
  };
}

// The gold bar/ring fill: real metal, not flat paint.
export const GOLD_FILL = 'linear-gradient(90deg, var(--gold-deep) 0%, var(--gold) 55%, var(--gold-light) 100%)';

export function Panel({ title, children, right, hint, icon: Icon }) {
  return (
    <section className="mb-3 p-4" style={glassCard(20)}>
      {(title || right) && (
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-lg font-bold flex items-center gap-2 min-w-0" style={{ color: 'var(--text)', letterSpacing: '-0.015em' }}>
            {Icon && <span className="chip-icon" aria-hidden="true"><Icon size={15} /></span>}
            <span className="min-w-0">{title}</span>
          </h2>
          {right}
        </div>
      )}
      {hint && <p className="text-sm -mt-2 mb-3" style={dimText}>{hint}</p>}
      {children}
    </section>
  );
}

// One number with a label underneath. Used on Home and in Budget.
export function Stat({ label, value, tone }) {
  return (
    <div className="p-3" style={glassCard(14)}>
      <div className="text-xl font-bold" style={{ color: tone === 'danger' ? 'var(--danger)' : 'var(--text)' }}>{value}</div>
      <div className="text-xs mt-0.5" style={dimText}>{label}</div>
    </div>
  );
}

// Small ring + number tile (Home). Always the single accent color.
export function Meter({ label, value, max, displayValue, displayMax }) {
  const safeMax = max > 0 ? max : 1;
  const pct = Math.min(100, Math.max(0, (value / safeMax) * 100));
  const size = 26, stroke = 3.5, r = (size - stroke) / 2, c = 2 * Math.PI * r;
  // Stacked (label + ring, then the number, then "of …") so three tiles fit
  // side by side on any phone without cutting the numbers off.
  return (
    <div className="p-3 min-w-0" style={glassCard(14)}>
      <div className="flex items-center justify-between gap-1 mb-1">
        <span className="text-[12px] truncate" style={dimText}>{label}</span>
        <svg width={size} height={size} className="flex-shrink-0" style={{ transform: 'rotate(-90deg)' }} aria-hidden="true">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--field)" strokeWidth={stroke} />
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent)" strokeWidth={stroke}
            strokeDasharray={`${(pct / 100) * c} ${c}`} strokeLinecap="round" />
        </svg>
      </div>
      <div className="text-lg font-bold font-display leading-tight truncate">{displayValue !== undefined ? displayValue : value}</div>
      <div className="text-[12px] truncate" style={dimText}>of {displayMax !== undefined ? displayMax : max}</div>
    </div>
  );
}

// One row of the grouped "Jump to" list on Home.
export function NavCard({ icon: Icon, title, subtitle, onClick, divider }) {
  return (
    <button onClick={onClick} className="w-full flex items-center justify-between px-3 py-3 text-left"
      style={{ borderRadius: 0, borderTop: divider ? '1px solid var(--border)' : 'none' }}>
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-8 h-8 flex items-center justify-center flex-shrink-0" style={{ background: 'var(--accent-soft)', color: 'var(--accent)', borderRadius: 10 }}>
          <Icon size={16} />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-medium">{title}</div>
          <div className="text-xs truncate" style={dimText}>{subtitle}</div>
        </div>
      </div>
      <ChevronRight size={16} style={dimText} className="flex-shrink-0" />
    </button>
  );
}

export function ProgressBar({ value, max }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div style={{ height: 8, background: 'var(--field)', borderRadius: 999, overflow: 'hidden', boxShadow: 'inset 0 1px 2px rgba(0,0,0,.45)' }}
      role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div style={{ width: `${pct}%`, height: '100%', background: GOLD_FILL, borderRadius: 999, transition: 'width 400ms cubic-bezier(.2,.9,.3,1.2)', boxShadow: pct > 0 ? '0 0 10px var(--glow-soft)' : 'none' }} />
    </div>
  );
}

// Round tick box used for habits, bills and plan lines. `decorative` draws
// just the circle (for use inside a bigger button — a button can't contain
// another button).
export function CheckCircle({ on, onClick, label, decorative, size = 26 }) {
  const ref = useRef(null);
  usePopWhenOn(ref, on);
  const style = {
    width: size, height: size, borderRadius: 999,
    background: on ? 'var(--accent)' : 'transparent',
    border: `2px solid ${on ? 'var(--accent)' : 'var(--border)'}`,
    color: 'var(--on-accent)', fontSize: size >= 26 ? 14 : 12, fontWeight: 800, lineHeight: 1,
  };
  // The pop comes from Motion; if it isn't available, the old CSS pop is the fallback.
  const cls = `flex items-center justify-center flex-shrink-0${on && !getAnimate() ? ' tick-pop' : ''}`;
  if (decorative) {
    return <span ref={ref} aria-hidden="true" className={cls} style={style}>{on ? '✓' : ''}</span>;
  }
  // The visible circle stays 26px; the button around it is a full 44px
  // thumb target (negative margin keeps the layout the same size).
  return (
    <button onClick={onClick} aria-label={label} aria-pressed={on} className="flex items-center justify-center flex-shrink-0"
      style={{ minWidth: 44, minHeight: 44, margin: '-9px', background: 'transparent' }}>
      <span ref={ref} aria-hidden="true" className={cls} style={style}>{on ? '✓' : ''}</span>
    </button>
  );
}

// The flame next to a habit: the current streak, and the best run ever beside
// it, so a bad week never looks like the record is gone. `unit` is "days" for
// daily habits (and "weeks" for weekly ones). Shows nothing for a brand-new habit.
export function StreakBadge({ streak = 0, best = 0, unit = 'days' }) {
  const flame = useRef(null);
  useBumpWhenUp(flame, streak);
  const { showFlame, bestText, label } = streakWords(streak, best, unit);
  const wk = unit === 'weeks' ? ' wk' : '';
  const unitWord = `${streak === 1 ? unit.replace(/s$/, '') : unit}`;
  const show = showFlame || !!bestText;
  return (
    <span className="text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap" data-testid="streak-badge"
      style={{ visibility: show ? 'visible' : 'hidden' }} title={show ? label : undefined} role={show ? "img" : undefined} aria-label={show ? label : undefined} aria-hidden={show ? undefined : true}>
      {showFlame && <span ref={flame} aria-hidden="true" style={{ color: 'var(--accent)', display: 'inline-block', fontWeight: 700, filter: streak >= 3 ? 'drop-shadow(0 0 6px var(--glow))' : undefined }}>🔥{streak} {unitWord}</span>}
      {bestText && <span aria-hidden="true" style={{ color: 'var(--dim)' }}>{bestText}{bestText.startsWith('Best') ? wk : ''}</span>}
    </span>
  );
}

export function BtnPrimary({ children, onClick, style, type, ...rest }) {
  return (
    <button
      {...rest}
      type={type}
      onClick={onClick}
      className="text-sm font-bold px-4 py-2.5"
      style={{ background: 'var(--accent)', color: 'var(--on-accent)', ...style }}
    >{children}</button>
  );
}

export function BtnSecondary({ children, onClick, style }) {
  return (
    <button
      onClick={onClick}
      className="text-sm font-medium px-4 py-2.5 flex items-center gap-2 active:opacity-80"
      style={{ background: 'var(--field)', color: 'var(--text)', border: '1px solid var(--border)', ...style }}
    >{children}</button>
  );
}

export const NAV_ITEMS = [
  { id: 'home', label: 'Home', Icon: Home },
  { id: 'gym', label: 'Gym', Icon: Dumbbell },
  { id: 'routine', label: 'Routine', Icon: ListChecks },
  { id: 'budget', label: 'Budget', Icon: Wallet },
  { id: 'notes', label: 'Notes', Icon: StickyNote },
];

export function Header({ tab, setTab, profile, onOpenMe, notifsEnabled, onToggleNotifs, realPushArmed, ovr, ovrChange, onOpenBuild, onOpenGuide }) {
  return (
    <header className="app-header flex-shrink-0 z-10 px-4 pb-2.5" style={{ paddingTop: 'calc(0.5rem + env(safe-area-inset-top, 0px))', background: 'var(--bg)', borderBottom: '1px solid var(--border)' }}>
      {/* One row, one height: every control is 36px tall and round, so the
          bar lines up (the bell used to sit in a square, the pills varied). */}
      <div className="max-w-md md:max-w-2xl lg:max-w-4xl mx-auto flex items-center justify-between gap-2" style={{ minHeight: 36 }}>
        <Logo size={30} textSize={19} />
        <div className="flex items-center gap-1">
          {onOpenGuide && (
            <button onClick={onOpenGuide} aria-label="Guide: how to use Trackrise" title="Guide" data-testid="guide-button"
              className="header-btn" style={{ color: 'var(--dim)' }}>
              <CircleHelp size={19} />
            </button>
          )}
          <button onClick={onToggleNotifs} aria-label={notifsEnabled ? 'Reminders: on' : 'Reminders: off'} aria-pressed={!!notifsEnabled}
            title={notifsEnabled ? (realPushArmed ? 'Reminders on, even with the app closed. Tap to pause' : 'Reminders on while the app is open. Tap to pause') : 'Turn on reminders. Tap to try'}
            className="header-btn relative" style={{ color: notifsEnabled ? 'var(--accent)' : 'var(--dim)' }}>
            {notifsEnabled ? <Bell size={19} /> : <BellOff size={19} />}
            {notifsEnabled && <span aria-hidden="true" style={{ position: 'absolute', top: 8, right: 8, width: 7, height: 7, borderRadius: 999, background: 'var(--accent)', border: '1.5px solid var(--bg)' }} />}
          </button>
          {onOpenBuild && ovr != null && (
            // The spoken name starts with the visible words "Score <number>", so
            // voice control ("tap Score 40") reaches it, and a screen reader reads
            // the same thing a sighted person sees.
            <button onClick={onOpenBuild} data-testid="ovr-pill"
              aria-label={`Score ${ovr}. Open how it is worked out`} title="Your score"
              className="text-sm font-bold flex items-center gap-1 px-3"
              style={{ height: 36, background: 'var(--field)', color: 'var(--text)', borderRadius: 999, lineHeight: 1 }}>
              <span className="text-[12px]" style={{ letterSpacing: 1, color: 'var(--dim)' }}>Score</span>{' '}<span className="font-display">{ovr}</span>
              {ovrChange > 0 && <span className="text-[12px]" style={{ color: 'var(--good)' }} aria-hidden="true">▲</span>}
              {ovrChange < 0 && <span className="text-[12px]" style={{ color: 'var(--danger)' }} aria-hidden="true">▼</span>}
            </button>
          )}
          <button type="button" onClick={onOpenMe} data-testid="avatar-menu" aria-haspopup="dialog" aria-label={`Me (${profile})`}
            title="Me: my progress, back up, lock app, switch profile" className="font-display font-bold flex items-center justify-center flex-shrink-0 ml-0.5"
            style={{ width: 36, height: 36, borderRadius: 999, background: 'var(--accent-soft)', color: 'var(--accent)', fontSize: 15 }}>
            {(String(profile || '?').trim()[0] || '?').toUpperCase()}
          </button>
        </div>
      </div>
      <nav className="hidden md:flex gap-1 max-w-2xl lg:max-w-4xl mx-auto mt-2">
        {NAV_ITEMS.map(({ id, label, Icon }) => (
          <button key={id} onClick={() => setTab(id)}
            className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium"
            style={{
              background: tab === id ? `var(--c-${id}-soft)` : 'transparent',
              color: tab === id ? `var(--c-${id})` : 'var(--dim)',
              borderRadius: 999,
            }}>
            <Icon size={15} />{label}
          </button>
        ))}
      </nav>
    </header>
  );
}

export function BottomNav({ tab, setTab }) {
  return (
    <nav className="bottom-nav md:hidden flex-shrink-0 z-10"
      style={{ background: 'var(--panel)', borderTop: '1px solid var(--border)', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
      <div className="grid grid-cols-5 max-w-md mx-auto">
        {NAV_ITEMS.map(({ id, label, Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className="flex flex-col items-center gap-0.5 pt-1.5 pb-1"
            style={{ borderRadius: 0, color: tab === id ? 'var(--accent)' : 'var(--dim)', background: 'transparent' }}
            aria-current={tab === id ? 'page' : undefined}
          >
            {/* The open tab sits in a filled gold pill: one glance tells you where you are. */}
            <span className="flex items-center justify-center nav-pill" style={{
              width: 56, height: 32, borderRadius: 999,
              background: tab === id ? GOLD_FILL : 'transparent',
              color: tab === id ? 'var(--on-accent)' : 'inherit',
              boxShadow: tab === id ? '0 2px 10px var(--glow-soft)' : 'none',
            }}>
              <Icon size={20} strokeWidth={tab === id ? 2.4 : 1.9} />
            </span>
            <span className="text-[12px]" style={{ fontWeight: tab === id ? 800 : 600 }}>{label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}

// Small "Something changed · Undo" bar above the bottom menu. The parent
// decides how long it stays (Notes and Budget both use 6 seconds).
export function UndoBar({ label, onUndo, testid }) {
  const bar = useRef(null);
  useEffect(() => { riseIn(bar.current); }, []);
  return (
    <div className="fixed inset-x-0 z-40 flex justify-center px-4" style={{ bottom: 'calc(76px + var(--rest-bar, 0px) + env(safe-area-inset-bottom, 0px))' }}>
      <div ref={bar} className="flex items-center gap-3 pl-4 pr-2 py-2 text-sm" role="status" data-testid={testid}
        style={{ background: 'var(--text)', color: 'var(--bg)', borderRadius: 999, boxShadow: '0 6px 24px rgba(0,0,0,.25)', maxWidth: '100%' }}>
        <span className="truncate">{label}</span>
        <button type="button" onClick={onUndo} className="text-sm font-semibold px-3 py-1 flex-shrink-0"
          style={{ color: 'var(--bg)', background: 'transparent', textDecoration: 'underline' }}>Undo</button>
      </div>
    </div>
  );
}

// A profile password box. It hides what you type like a password field, but
// it is NOT an <input type="password">: iPhones treat every password field as
// a website login and pop up "Save Password?" each time a profile is opened
// (and can't actually save it, since there's no user name). Profile codes
// are local PINs, not logins, so we draw the dots with CSS instead.
// Where the browser can't draw the dots (very old ones), it falls back to a
// normal password field so the code is never shown in plain text.
// The real cloud ACCOUNT password stays a normal password field on purpose,
// so the phone's password manager can save and fill that one.
const CAN_MASK = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('-webkit-text-security', 'disc');
export function SecretInput({ style, ...props }) {
  return (
    <input
      {...props}
      type={CAN_MASK ? 'text' : 'password'}
      autoComplete="off"
      autoCorrect="off"
      autoCapitalize="none"
      spellCheck={false}
      data-1p-ignore=""
      data-lpignore="true"
      style={CAN_MASK ? { ...style, WebkitTextSecurity: 'disc' } : style}
    />
  );
}
