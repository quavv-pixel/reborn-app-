// "Me": everything about you in one place. Opens from the round letter at the
// top right, or by tapping the character on Home. Nothing you need every day
// lives only here, which is why it isn't a sixth button at the bottom.
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowLeftRight, ChevronRight, Lock, ShieldCheck, Trophy } from 'lucide-react';
import { PAL_NAME, STAGES, healedCracks, nextCrack, nextStage, stageFor } from '../lib/life.js';
import { Mended } from './Mended.jsx';
import ShownUpBadge from './ShownUpBadge.jsx';
import StreakFlame from './StreakFlame.jsx';
import { dimText, glassCard } from './ui.jsx';

// Your character: name it, and see every form it takes.
function FriendCard({ shownUp, friend, setFriend }) {
  const stage = stageFor(shownUp), next = nextStage(shownUp), gold = healedCracks(shownUp), crack = nextCrack(shownUp);
  const days = crack ? crack - shownUp : 0;
  // Tap a form to try it on: the big Cobble wears it, and says how far away it is.
  const [tryOn, setTryOn] = useState(null);
  const card = useRef(null);
  function pick(f) {
    setTryOn(f.id === stage.id ? null : f);
    // The big Cobble is at the top of the card; on a small phone the forms sit below the fold.
    const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    card.current?.scrollIntoView?.({ block: 'start', behavior: still ? 'auto' : 'smooth' });
  }
  const shown = tryOn || stage, wearing = tryOn && tryOn.id !== stage.id;
  const away = wearing ? tryOn.at - shownUp : 0;
  return (
    <section ref={card} className="p-4" data-testid="friend-card" style={{ ...glassCard(20), scrollMarginTop: 8 }}>
      <div className="flex items-center gap-4">
        <div style={{ width: 128, flexShrink: 0 }}><Mended key={shown.id} className="arrive" stage={shown.id} gold={wearing ? healedCracks(tryOn.at) : gold} mood={wearing || shownUp ? 'happy' : 'awake'} /></div>
        <div className="min-w-0">
          <p className="text-2xl font-bold font-display long-name">{friend || PAL_NAME}</p>
          {wearing ? (
            <p className="text-sm mt-1" data-testid="try-on-note" style={{ color: 'var(--accent)' }}>
              {away > 0 ? `Trying on ${tryOn.name}. It’s his for real on day ${tryOn.at}, ${away} ${away === 1 ? 'day' : 'days'} from now.` : `Back in his ${tryOn.name} look.`}
            </p>
          ) : (<>
            <p className="text-sm mt-1" style={dimText}>{gold} of 10 cracks are gold.{crack ? ` The next one heals in ${days} more ${days === 1 ? 'day' : 'days'}.` : ''}</p>
            <p className="text-sm mt-1" style={dimText}>{next ? `Next form: ${next.name}, on day ${next.at}.` : 'All the way to the top. You did that.'}</p>
          </>)}
          {wearing && <button type="button" onClick={() => setTryOn(null)} className="text-xs font-semibold mt-1" style={{ color: 'var(--dim)', background: 'transparent', minHeight: 32 }}>Back to today</button>}
        </div>
      </div>
      <p className="text-xs mt-4" style={dimText}>Tap a form to try it on</p>
      <ul className="forms mt-1" aria-label="From broken to the summit">
        {STAGES.map(f => (
          <li key={f.id} className={shownUp >= f.at ? '' : 'locked'}>
            <button type="button" data-testid="try-on" aria-pressed={shown.id === f.id} aria-label={`Try on ${f.name}${shownUp >= f.at ? '' : `, day ${f.at}`}`}
              onClick={() => pick(f)} style={{ background: 'transparent', width: '100%', borderRadius: 12, outline: shown.id === f.id ? '1.5px solid var(--accent)' : 'none', outlineOffset: 2 }}>
              <Mended stage={f.id} gold={healedCracks(f.at)} />
              <span className="block text-[12px] mt-1" style={{ color: f.id === shown.id ? 'var(--accent)' : 'var(--dim)', fontWeight: f.id === shown.id ? 700 : 500 }}>{shownUp >= f.at ? f.name : `Day ${f.at}`}</span>
            </button>
          </li>
        ))}
      </ul>
      <label className="block text-sm mt-4" style={dimText}>Give it your own name
        <input value={friend} maxLength={20} onChange={e => setFriend(e.target.value)} placeholder={PAL_NAME} className="w-full px-3 py-2.5 mt-1"
          style={{ background: 'var(--field)', border: '1px solid var(--border)', color: 'var(--text)', borderRadius: 12, minHeight: 44 }} />
      </label>
    </section>
  );
}

function Row({ Icon, label, hint, onClick, testid, value }) {
  return (
    <button type="button" onClick={onClick} data-testid={testid} className="w-full flex items-center gap-3 py-2 text-left" style={{ minHeight: 56, background: 'transparent', color: 'var(--text)', borderRadius: 0 }}>
      <span className="flex items-center justify-center flex-shrink-0" style={{ width: 40, height: 40, borderRadius: 12, background: 'var(--accent-soft)', color: 'var(--accent)' }}><Icon size={19} aria-hidden="true" /></span>
      <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{label}</span><span className="block text-xs" style={dimText}>{hint}</span></span>
      {value != null && <span className="text-xl font-display font-bold" style={{ color: 'var(--accent)' }}>{value}</span>}
      <ChevronRight size={16} aria-hidden="true" style={{ color: 'var(--dim)', flexShrink: 0 }} />
    </button>
  );
}

export default function MeScreen({ profile, shownUp = 0, streak, score, friend = '', setFriend, onClose, onScore, onBackup, onLock, onSwitch }) {
  const back = useRef(null);
  useEffect(() => {
    back.current && back.current.focus();
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);   // eslint-disable-line
  const heading = 'text-sm font-semibold mb-2 px-1';
  return (
    <div role="dialog" aria-modal="true" aria-label="Me" data-testid="me-screen" className="fixed inset-0 z-40 flex flex-col slide-over" style={{ background: 'var(--bg)', color: 'var(--text)' }}>
      <div className="flex-shrink-0 px-4 pb-2" style={{ paddingTop: 'calc(0.6rem + env(safe-area-inset-top, 0px))', borderBottom: '1px solid var(--border)' }}>
        <div className="max-w-md mx-auto flex items-center gap-1">
          <button ref={back} onClick={onClose} aria-label="Close Me" className="flex items-center justify-center -ml-2" style={{ width: 44, height: 44, color: 'var(--text)', background: 'transparent' }}><ArrowLeft size={20} /></button>
          <h1 className="text-lg font-bold font-display truncate min-w-0">{profile}</h1>
        </div>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden" data-testid="me-scroll" style={{ overscrollBehavior: 'contain', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        <div className="max-w-md mx-auto px-4 py-4 space-y-5">
          <FriendCard shownUp={shownUp} friend={friend} setFriend={setFriend} />
          <section>
            <h2 className={heading}>Your progress</h2>
            <div className="px-4 py-3" style={glassCard(20)}>
              {(streak.current > 0 || shownUp > 0) && <div className="grid grid-cols-2 gap-3 mb-2">
                {streak.current > 0 && <StreakFlame current={streak.current} best={streak.best} />}
                {shownUp > 0 && <ShownUpBadge count={shownUp} />}
              </div>}
              <Row Icon={Trophy} label="Score" hint="See what moves it, and your badges" value={score} onClick={onScore} testid="me-score" />
            </div>
          </section>
          <section>
            <h2 className={heading}>Your stuff</h2>
            <div className="px-4 py-1" style={glassCard(20)}>
              <Row Icon={ShieldCheck} label="Back up" hint="Save a copy of my data" onClick={onBackup} testid="menu-backup" />
              <Row Icon={Lock} label="Lock app" hint="Ask for my password again" onClick={onLock} testid="menu-lock" />
              <Row Icon={ArrowLeftRight} label="Switch profile" hint="Pick another profile" onClick={onSwitch} testid="menu-switch" />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
