// Challenges (75 Soft, Winter Arc, Monk Mode...). `compact` is the small
// version for Home; the full version on Routine lets you pick, track and end one.
import { lazy, Suspense, useState } from 'react';
import { Share2 } from 'lucide-react';
import { BtnPrimary, Panel, ProgressBar, dimText, glassCard } from './ui.jsx';
import { CHALLENGES } from '../lib/progress.js';
import { challengeLink } from '../lib/shareData.js';
import { WEB_URL } from '../platform.js';

const ShareCardSheet = lazy(() => import('./ShareCardSheet.jsx'));

// What the invite picture needs: the ready-made challenge (its habit list) and the link.
function inviteData(progress) {
  const def = CHALLENGES.find(c => c.id === progress.id) || progress;
  const url = challengeLink(def.id, WEB_URL);
  return { challenge: { id: def.id, name: def.name, days: def.days, habits: def.habits || progress.habitIds || [] }, url };
}

function ChallengeList({ currentId, onPick, onCancel, switching }) {
  return (
    <div className="space-y-2" data-testid="challenge-list">
      {CHALLENGES.filter(c => c.id !== currentId).map(c => (
        <div key={c.id} className="p-3" style={{ background: 'var(--field)', borderRadius: 12 }}>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm font-semibold">{c.emoji} {c.name}</span>
            <span className="text-xs" style={dimText}>{c.days} days</span>
          </div>
          <p className="text-xs mt-0.5 mb-2" style={dimText}>{c.blurb}</p>
          <p className="text-xs mb-2">{c.habits.map(h => h[0]).join(' · ')}</p>
          <BtnPrimary onClick={() => onPick(c)} style={{ padding: '6px 14px' }}>{switching ? 'Switch to' : 'Start'} {c.name}</BtnPrimary>
        </div>
      ))}
      <button className="text-xs" style={dimText} onClick={onCancel}>{switching ? 'Keep my current challenge' : 'Not now'}</button>
    </div>
  );
}

export default function ChallengeCard({ progress, startChallenge, endChallenge, compact, onOpen }) {
  const [picking, setPicking] = useState(false);
  const [invite, setInvite] = useState(null);   // { challenge, url } while the invite sheet is open

  if (compact) {
    if (!progress) {
      return (
        <button onClick={onOpen} className="w-full text-left mb-3 p-4" style={{ ...glassCard(16), borderStyle: 'dashed' }}>
          <div className="text-sm font-semibold">🔥 Start a challenge</div>
          <div className="text-xs mt-0.5" style={dimText}>A ready-made set of habits for 30 to 90 days, like “Winter Arc”. Pick one and we add the habits.</div>
        </button>
      );
    }
    return (
      <button onClick={onOpen} className="w-full text-left mb-3 p-4" style={glassCard(16)} data-testid="challenge-compact">
        <div className="flex items-baseline justify-between mb-2">
          <span className="text-sm font-semibold">{progress.emoji} {progress.name}</span>
          <span className="text-sm font-bold" style={{ color: 'var(--accent)' }}>Day {progress.day} of {progress.days}</span>
        </div>
        <ProgressBar value={progress.day} max={progress.days} />
        <div className="text-xs mt-2" style={dimText}>Today {progress.doneToday}/{progress.totalToday} · {progress.perfect} full days so far</div>
      </button>
    );
  }

  if (progress) {
    return (
      <Panel title={`${progress.emoji} ${progress.name}`} right={<span className="text-sm font-bold" style={{ color: 'var(--accent)' }}>Day {progress.day} of {progress.days}</span>}>
        <ProgressBar value={progress.day} max={progress.days} />
        <p className="text-sm mt-3">
          {progress.finished
            ? `🎉 You finished ${progress.name}! ${progress.perfect} full days out of ${progress.days}.`
            : `Today: ${progress.doneToday} of ${progress.totalToday} done · ${progress.perfect} full days so far`}
        </p>
        <p className="text-xs mt-1" style={dimText}>Its habits are in your list below. Rest days count as kept.</p>
        {picking ? (
          <div className="mt-3">
            <p className="text-sm font-semibold mb-2">Switch to…</p>
            <ChallengeList switching currentId={progress.id} onCancel={() => setPicking(false)} onPick={c => {
              if (!window.confirm(`Switch from ${progress.name} to ${c.name}? ${c.name} starts at day 1. Habits ${progress.name} added go; habits you made yourself stay.`)) return;
              startChallenge(c.id); setPicking(false);
            }} />
          </div>
        ) : (
          <div className="mt-3">
            <button className="w-full font-semibold inline-flex items-center justify-center gap-2" data-testid="challenge-invite"
              style={{ minHeight: 48, borderRadius: 14, fontSize: 16, border: '1px solid var(--accent)', color: 'var(--accent)', background: 'var(--accent-soft)' }} onClick={() => setInvite(inviteData(progress))}>
              <Share2 size={16} aria-hidden="true" /> Invite a friend to {progress.name}
            </button>
            <div className="flex gap-5 mt-1">
              <button className="text-xs font-semibold" style={{ color: 'var(--accent)', minHeight: 44 }} onClick={() => setPicking(true)}>Switch challenge</button>
              <button className="text-xs" style={{ ...dimText, minHeight: 44 }} onClick={() => {
              if (!window.confirm(progress.finished ? 'Close this challenge?' : `End ${progress.name}? Your progress is kept in your habit history.`)) return;
              const removeHabits = window.confirm('Also remove the habits this challenge added? (Cancel keeps them.)');
              endChallenge(removeHabits);
            }}>{progress.finished ? 'Close challenge' : 'End challenge'}</button>
            </div>
          </div>
        )}
        {invite && (
          <Suspense fallback={null}>
            <ShareCardSheet kind="challenge" data={invite} onClose={() => setInvite(null)} />
          </Suspense>
        )}
      </Panel>
    );
  }

  return (
    <Panel title="🔥 Challenges" hint="Pick a reset. We'll add its daily habits and count the days for you.">
      {!picking ? (
        <BtnPrimary onClick={() => setPicking(true)} style={{ width: '100%' }}>Start a challenge</BtnPrimary>
      ) : (
        <ChallengeList onCancel={() => setPicking(false)} onPick={c => { startChallenge(c.id); setPicking(false); }} />
      )}
    </Panel>
  );
}
