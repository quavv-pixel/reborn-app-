// Settings: every choice about how Trackrise looks, sounds and keeps your data,
// in one place. Opens from "Settings" at the top of Me.
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bell, ChevronRight, CircleHelp, Clock, FileText, KeyRound, Lightbulb, PartyPopper, Pencil, ShieldCheck, Trash2, Vibrate, Volume2, Waves } from 'lucide-react';
import { version } from '../../package.json';
import { MODES, setMode, useModeChoice } from '../lib/mode.js';
import { setPref, usePref } from '../lib/prefs.js';
import { phoneWantsCalm } from '../lib/motion.js';
import { isNativeApp, legalUrl } from '../platform.js';
import AccountPanel from './AccountPanel.jsx';
import HomeOptions from './HomeOptions.jsx';
import ProfileSheet from './ProfileSheet.jsx';
import StatsSwitch from './StatsSwitch.jsx';
import { REST_CHOICES, fmtClock, testBeep, testBuzz } from './RestTimer.jsx';
import { dimText, glassCard } from './ui.jsx';

// One choice out of a few, side by side. Arrow keys move it, like any radio group.
function Choice({ label, options, value, onPick, testid, columns }) {
  const keys = e => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const i = (options.findIndex(o => o.id === value) + step + options.length) % options.length;
    onPick(options[i].id); e.currentTarget.children[i].focus();
  };
  return (
    <div className="modes" role="radiogroup" aria-label={label} onKeyDown={keys} data-testid={testid} style={columns && { gridTemplateColumns: columns }}>
      {options.map(o => <button key={o.id} type="button" role="radio" aria-checked={value === o.id} tabIndex={value === o.id ? 0 : -1} onClick={() => onPick(o.id)}>{o.name}</button>)}
    </div>
  );
}

const Tile = ({ Icon, color }) => <span aria-hidden="true" className="flex items-center justify-center flex-shrink-0" style={{ width: 40, height: 40, borderRadius: 13, background: color, color: '#fff' }}><Icon size={20} /></span>;
const Words = ({ label, hint, danger }) => <span className="min-w-0 flex-1"><span className="block text-sm font-semibold" style={danger && { color: 'var(--danger)' }}>{label}</span>{' '}{hint && <span className="block text-xs" style={dimText}>{hint}</span>}</span>;
const row = 'w-full flex items-center gap-3 py-2 text-left';
const rowStyle = { minHeight: 60, background: 'transparent', color: 'var(--text)', borderRadius: 0 };

function Switch({ Icon, color, label, hint, on, onFlip, testid, disabled }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={() => onFlip(!on)} data-testid={testid} className={row} style={{ ...rowStyle, cursor: disabled ? 'default' : 'pointer' }}>
      <Tile Icon={Icon} color={color} /><Words label={label} hint={hint} />
      <span aria-hidden="true" className="switch" data-on={on || undefined} style={{ opacity: disabled ? 0.5 : 1 }}><i /></span>
    </button>
  );
}
function Row({ Icon, color, label, hint, onClick, href, testid, danger }) {
  const inside = <><Tile Icon={Icon} color={color} /><Words label={label} hint={hint} danger={danger} /><ChevronRight size={16} aria-hidden="true" style={{ color: 'var(--dim)', flexShrink: 0 }} /></>;
  return href
    ? <a href={href} target="_blank" rel="noreferrer" className={row} style={rowStyle}>{inside}</a>
    : <button type="button" onClick={onClick} data-testid={testid} className={row} style={rowStyle}>{inside}</button>;
}
function Group({ title, children, pad = 'px-4 py-1' }) {
  return <section aria-label={title}><h2 className="text-sm font-semibold mb-2 px-1">{title}</h2><div className={pad} style={glassCard(20)}>{children}</div></section>;
}

const canBuzz = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';   // iPhones can't

export default function SettingsScreen({ profile, onClose, remindersOn, remindersWhenClosed, onReminders, timedHabits, onSetTimes, restSeconds, onRest, onBackup, onRename, onPassword, onDelete, onGuide, onTips }) {
  const back = useRef(null), opener = useRef(null);
  const mode = useModeChoice(), confetti = usePref('confetti'), calm = usePref('calm'), sound = usePref('restSound'), buzz = usePref('restBuzz');
  const [sheet, setSheet] = useState(null), [tips, setTips] = useState(false);
  const still = calm || phoneWantsCalm();
  useEffect(() => {
    back.current && back.current.focus();
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);   // eslint-disable-line
  const open = kind => { opener.current = document.activeElement; setSheet(kind); };
  const shut = () => { setSheet(null); opener.current && opener.current.focus(); };
  return (
    <>
      <div role="dialog" aria-modal="true" aria-label="Settings" data-testid="settings-screen" className="fixed inset-0 z-40 flex flex-col slide-over" style={{ background: 'var(--bg)', color: 'var(--text)' }}>
        <div className="flex-shrink-0 px-4 pb-2" style={{ paddingTop: 'calc(0.6rem + env(safe-area-inset-top, 0px))', borderBottom: '1px solid var(--border)' }}>
          <div className="max-w-md mx-auto flex items-center gap-1">
            <button ref={back} onClick={onClose} aria-label="Back to Me" className="flex items-center justify-center -ml-2" style={{ width: 44, height: 44, color: 'var(--text)', background: 'transparent' }}><ArrowLeft size={20} /></button>
            <h1 className="text-lg font-bold font-display">Settings</h1>
          </div>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden" data-testid="settings-scroll" style={{ overscrollBehavior: 'contain', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
          <div className="max-w-md mx-auto px-4 py-4 space-y-5">
            <Group title="Look" pad="p-4">
              <p className="text-sm font-semibold mb-2">Light or dark</p>
              <Choice label="Light or dark" options={MODES} value={mode} onPick={setMode} testid="mode-picker" />
              <div className="mt-4"><HomeOptions profile={profile} /></div>
            </Group>

            <Group title="Reminders">
              <Switch Icon={Bell} color="#7c5cd6" label="Habit reminders" on={!!remindersOn} onFlip={onReminders} testid="set-reminders"
                hint={remindersWhenClosed ? 'A nudge at the times you set.' : 'A nudge at the times you set, while Trackrise is open.'} />
              <Row Icon={Clock} color="#7c5cd6" label="Reminder times" onClick={onSetTimes} testid="set-times"
                hint={timedHabits ? `${timedHabits} ${timedHabits === 1 ? 'habit has' : 'habits have'} a time. Change them in Routine.` : 'No habit has a time yet. Add one in Routine.'} />
            </Group>

            <Group title="Gym rest timer">
              <div className="pt-3 pb-2"><Choice label="Rest between sets" columns="repeat(5, 1fr)" testid="set-rest" value={restSeconds} onPick={onRest}
                options={[{ id: 0, name: 'Off' }, ...REST_CHOICES.map(s => ({ id: s, name: fmtClock(s) }))]} /></div>
              <Switch Icon={Volume2} color="#e0603c" label="Sound" hint="Beep when the rest is over." on={sound} onFlip={v => { setPref('restSound', v); if (v) testBeep(); }} testid="set-sound" />
              {canBuzz && <Switch Icon={Vibrate} color="#e0603c" label="Vibrate" hint="Buzz when the rest is over." on={buzz} onFlip={v => { setPref('restBuzz', v); if (v) testBuzz(); }} testid="set-buzz" />}
            </Group>

            <Group title="Fun and movement">
              <Switch Icon={PartyPopper} color="#d6478a" label="Confetti" hint={still ? 'Off while there’s less movement.' : 'Celebrate when you finish your day or hit a goal.'} on={confetti && !still} disabled={still} onFlip={v => setPref('confetti', v)} testid="set-confetti" />
              <Switch Icon={Waves} color="#d6478a" label="Less movement" hint={phoneWantsCalm() ? 'Your phone is set to reduce motion, so this is on.' : 'Stop things sliding, floating and bouncing.'} on={still} disabled={phoneWantsCalm()} onFlip={v => setPref('calm', v)} testid="set-calm" />
            </Group>

            <Group title="My profile">
              <Row Icon={Pencil} color="#2382b8" label="Change my name" hint={profile} onClick={() => open('rename')} testid="set-rename" />
              <Row Icon={KeyRound} color="#2382b8" label="Change my password" hint="The one that opens this profile" onClick={() => open('password')} testid="set-password" />
            </Group>

            <section aria-label="My data">
              <h2 className="text-sm font-semibold mb-2 px-1">My data</h2>
              <div className="px-4 py-1" style={glassCard(20)}>
                <Row Icon={ShieldCheck} color="#24895a" label="Save a backup" hint="A locked copy of everything in this profile" onClick={() => { opener.current = document.activeElement; onBackup(); }} testid="set-backup" />
              </div>
              <div className="settings-account"><AccountPanel /><StatsSwitch /></div>
            </section>

            <Group title="Help">
              <Row Icon={CircleHelp} color="#7c5cd6" label="How to use Trackrise" hint="The guide, one tab at a time" onClick={onGuide} testid="set-guide" />
              <Row Icon={Lightbulb} color="#7c5cd6" label={tips ? 'Tips are back' : 'Show the tips again'} hint={tips ? 'You’ll see one at the top of each tab.' : 'The short tip at the top of each tab'} onClick={() => { onTips(); setTips(true); }} testid="set-tips" />
              <Row Icon={FileText} color="#5b6680" label="Privacy" hint="What is saved, and where" href={legalUrl('privacy')} />
              <Row Icon={FileText} color="#5b6680" label="Terms" hint="The rules for using Trackrise" href={legalUrl('terms')} />
            </Group>

            <div className="px-4 py-1" style={glassCard(20)}>
              <Row Icon={Trash2} color="#c2373a" label="Delete this profile" hint="Erases everything in it" danger onClick={() => open('delete')} testid="set-delete" />
            </div>
            <p className="text-xs text-center pb-2" style={dimText}>Trackrise {version}{isNativeApp ? '' : ' (web)'}. Look, sound and movement are saved on this phone only.</p>
          </div>
        </div>
      </div>
      {sheet && <ProfileSheet kind={sheet} profile={profile} onClose={shut} onSubmit={{ rename: onRename, password: onPassword, delete: onDelete }[sheet]} />}
    </>
  );
}
