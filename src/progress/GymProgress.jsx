// Gym Progress: a separate app that shows everything you've logged on
// Trackrise's Gym tab — sessions, volume, strength over time, records and
// muscle balance. It only reads; logging still happens in Trackrise.
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Download, RefreshCw } from 'lucide-react';
import { Panel, SecretInput, Stat, dimText, inputStyle } from '../components/ui.jsx';
import { ExerciseFigure, useGymBook, Credit } from '../components/GymBook.jsx';
import { MONO, RADIUS_SM } from '../lib/constants.js';
import { findInBook } from '../lib/gymBook.js';
import { verifyPassword } from '../lib/profiles.js';
import { fmtDate, todayStr } from '../lib/utils.js';
import { DATA_KEY, exerciseHistory, heatmap, muscleSplit, overview, readProfiles, recordTimeline, toCSV, weeklySeries } from '../lib/gymStats.js';
import { getState as cloudState, subscribe as cloudSubscribe, syncNow } from '../sync/cloud.js';
import { isNativeApp, pageUrl } from '../platform.js';

const REBORN_URL = pageUrl('');
const LAST_PROFILE = 'gym-progress:profile';
const UNLOCKED = 'gym-progress:unlocked';

function readAll() {
  try { return JSON.parse(localStorage.getItem(DATA_KEY)) || {}; } catch { return {}; }
}

// Keeps a live copy of Trackrise's data. A `storage` event fires the instant
// Trackrise (open in another tab or window) saves; the check on focus and the
// light poll cover a phone switching between the two home-screen apps.
function useRebornData() {
  const [raw, setRaw] = useState(() => localStorage.getItem(DATA_KEY));
  const [checkedAt, setCheckedAt] = useState(Date.now());
  useEffect(() => {
    const check = () => { setRaw(localStorage.getItem(DATA_KEY)); setCheckedAt(Date.now()); };
    const onStorage = e => { if (!e.key || e.key === DATA_KEY) check(); };
    const onVisible = () => { if (document.visibilityState === 'visible') check(); };
    window.addEventListener('storage', onStorage);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', check);
    const t = setInterval(check, 4000);
    const unsub = cloudSubscribe(() => check());
    return () => {
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', check);
      clearInterval(t);
      unsub();
    };
  }, []);
  const profiles = useMemo(() => {
    let all = {};
    try { all = JSON.parse(raw) || {}; } catch {}
    return readProfiles(all);
  }, [raw]);
  return { profiles, checkedAt, refresh: () => { setRaw(localStorage.getItem(DATA_KEY)); setCheckedAt(Date.now()); } };
}

export default function GymProgress() {
  const { profiles, checkedAt, refresh } = useRebornData();
  const [name, setName] = useState(() => {
    try { return localStorage.getItem(LAST_PROFILE) || ''; } catch { return ''; }
  });
  const [unlocked, setUnlocked] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem(UNLOCKED)) || []; } catch { return []; }
  });

  // Only one profile on this device: go straight to it (its password, if it
  // has one, is still asked for below).
  const profile = profiles.find(p => p.name === name)
    || (profiles.length === 1 ? profiles[0] : null);
  const choose = n => { setName(n); try { localStorage.setItem(LAST_PROFILE, n); } catch {} };
  const unlock = n => {
    const next = [...new Set([...unlocked, n])];
    setUnlocked(next);
    try { sessionStorage.setItem(UNLOCKED, JSON.stringify(next)); } catch {}
  };

  return (
    <div className="min-h-screen" style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'calc(env(safe-area-inset-bottom) + 24px)' }}>
      <div className="max-w-3xl mx-auto px-3">
        <TopBar profile={profile} onSwitch={profiles.length > 1 ? () => choose('') : null} checkedAt={checkedAt} refresh={refresh} />
        {profiles.length === 0 ? (
          <Empty />
        ) : !profile ? (
          <Picker profiles={profiles} onChoose={choose} />
        ) : profile.passHash && !unlocked.includes(profile.name) ? (
          <Lock profile={profile} onUnlock={() => unlock(profile.name)} onBack={profiles.length > 1 ? () => choose('') : null} />
        ) : (
          <Dashboard profile={profile} />
        )}
      </div>
    </div>
  );
}

function TopBar({ profile, onSwitch, checkedAt, refresh }) {
  const [cloud, setCloud] = useState(cloudState());
  useEffect(() => cloudSubscribe(setCloud), []);
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick(x => x + 1), 15000); return () => clearInterval(t); }, []);
  const ago = Math.max(0, Math.round((Date.now() - checkedAt) / 1000));
  const status = cloud.user
    ? (cloud.status === 'syncing' ? 'Syncing with your account…' : cloud.status === 'error' || cloud.status === 'offline' ? 'Offline — showing this device' : 'Synced with Trackrise + your account')
    : 'Synced with Trackrise on this device';
  return (
    <header className="flex items-center justify-between gap-2 py-3">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold">Gym Progress</h1>
        <p className="text-xs truncate" style={dimText} data-testid="sync-status">
          {status}{profile ? ` · ${profile.name}` : ''} · checked {ago < 10 ? 'just now' : `${ago}s ago`}
        </p>
      </div>
      <div className="flex items-center gap-1.5 flex-shrink-0">
        <button onClick={() => { refresh(); if (cloud.user) syncNow(); }} aria-label="Refresh" className="p-2"
          style={{ border: '1px solid var(--border)', borderRadius: RADIUS_SM }}><RefreshCw size={16} /></button>
        {onSwitch && <button onClick={onSwitch} className="text-xs px-2.5 py-2" style={{ border: '1px solid var(--border)', borderRadius: RADIUS_SM }}>Switch</button>}
        <a href={REBORN_URL} className="text-xs px-2.5 py-2 flex items-center gap-1" style={{ background: 'var(--accent)', color: 'var(--on-accent)', borderRadius: RADIUS_SM }}>
          <ArrowLeft size={14} /> Trackrise
        </a>
      </div>
    </header>
  );
}

function Empty() {
  return (
    <Panel title="Nothing to show yet">
      <p className="text-sm mb-3" style={dimText}>
        This app shows the lifts you log in Trackrise. Open Trackrise on this device, sign in to your profile and log a set on the Gym tab — it'll appear here right away.
      </p>
      <a href={REBORN_URL} className="inline-block text-sm font-semibold px-4 py-2.5" style={{ background: 'var(--accent)', color: 'var(--on-accent)', borderRadius: RADIUS_SM }}>Open Trackrise</a>
    </Panel>
  );
}

function Picker({ profiles, onChoose }) {
  return (
    <Panel title="Whose progress?">
      <div className="space-y-2">
        {profiles.map(p => (
          <button key={p.name} onClick={() => onChoose(p.name)} className="w-full flex justify-between items-center px-3 py-3 text-left"
            style={{ background: 'var(--field)', border: '1px solid var(--border)', borderRadius: RADIUS_SM }}>
            <span className="font-medium">{p.name}{p.passHash ? ' 🔒' : ''}</span>
            <span className="text-xs" style={dimText}>{new Set(p.workouts.map(w => w.date)).size} sessions</span>
          </button>
        ))}
      </div>
    </Panel>
  );
}

// Same password as the profile in Trackrise, checked the same way.
function Lock({ profile, onUnlock, onBack }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  async function submit(e) {
    e.preventDefault();
    const v = await verifyPassword(profile, pw);
    if (v && v.ok) onUnlock();
    else setErr('That password doesn\'t match this profile in Trackrise.');
  }
  return (
    <Panel title={`${profile.name} is locked`} hint="Enter the profile password you use in Trackrise.">
      <form onSubmit={submit}>
        <SecretInput autoFocus value={pw} onChange={e => { setPw(e.target.value); setErr(''); }} aria-label="Profile password"
          className="w-full text-sm px-3 py-2 mb-2 focus:outline-none" style={inputStyle} />
        {err && <p className="text-xs mb-2" style={{ color: 'var(--danger)' }}>{err}</p>}
        <div className="flex gap-2">
          <button type="submit" className="text-sm font-semibold px-4 py-2.5" style={{ background: 'var(--accent)', color: 'var(--on-accent)', borderRadius: RADIUS_SM }}>Unlock</button>
          {onBack && <button type="button" onClick={onBack} className="text-sm px-4 py-2.5" style={{ border: '1px solid var(--border)', borderRadius: RADIUS_SM }}>Back</button>}
        </div>
      </form>
    </Panel>
  );
}

const fmtNum = n => n.toLocaleString(undefined, { maximumFractionDigits: 0 });
const fmtLb = n => (n >= 100000 ? `${(n / 1000).toFixed(0)}k` : n >= 10000 ? `${(n / 1000).toFixed(1)}k` : fmtNum(n));

function Dashboard({ profile }) {
  const today = todayStr();
  const { workouts } = profile;
  const ov = useMemo(() => overview(workouts, today), [workouts, today]);
  const weeks = useMemo(() => weeklySeries(workouts, today, 12), [workouts, today]);
  const heat = useMemo(() => heatmap(workouts, today, 16), [workouts, today]);
  const exercises = useMemo(() => exerciseHistory(workouts), [workouts]);
  const records = useMemo(() => recordTimeline(workouts), [workouts]);
  const split = useMemo(() => muscleSplit(workouts), [workouts]);
  const { catalog } = useGymBook();

  if (!workouts.length) {
    return (
      <Panel title={`No lifts yet for ${profile.name}`}>
        <p className="text-sm mb-3" style={dimText}>Log a set on Trackrise's Gym tab and it shows up here automatically.</p>
        <a href={REBORN_URL} className="inline-block text-sm font-semibold px-4 py-2.5" style={{ background: 'var(--accent)', color: 'var(--on-accent)', borderRadius: RADIUS_SM }}>Open Trackrise</a>
      </Panel>
    );
  }

  return (
    <div data-testid="dashboard">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3">
        <Stat label="Sessions" value={fmtNum(ov.sessions)} />
        <Stat label="This week" value={`${ov.thisWeek} day${ov.thisWeek === 1 ? '' : 's'}`} />
        <Stat label="Week streak" value={`${ov.weekStreak} wk`} />
        <Stat label="Total volume (lb)" value={fmtLb(ov.volume)} />
        <Stat label="Sets logged" value={fmtNum(ov.sets)} />
        <Stat label="Exercises" value={fmtNum(ov.exercises)} />
        <Stat label="This month" value={`${ov.thisMonth} day${ov.thisMonth === 1 ? '' : 's'}`} />
        <Stat label="Training since" value={ov.first ? fmtDate(ov.first).replace(/^\w+, /, '') : '—'} />
      </div>

      <div className="md:grid md:grid-cols-2 md:gap-3 md:items-start">
        <div>
          <Panel title="Weekly volume" hint="Last 12 weeks · sets × reps × weight">
            <Bars data={weeks.map(w => ({ label: w.week.slice(5).replace('-', '/'), value: w.volume, note: `${w.sessions} session${w.sessions === 1 ? '' : 's'}` }))} format={fmtLb} />
          </Panel>
          <Panel title="Consistency" hint="Last 16 weeks · darker = more lifts that day">
            <Heatmap cols={heat} />
          </Panel>
          <Panel title="Muscle balance" hint="Share of all sets you've logged">
            <div className="space-y-2">
              {split.map(s => (
                <div key={s.group}>
                  <div className="flex justify-between text-xs mb-0.5"><span>{s.group}</span><span style={dimText}>{s.sets} sets · {Math.round(s.share * 100)}%</span></div>
                  <div style={{ height: 8, background: 'var(--field)', borderRadius: 999 }}>
                    <div style={{ width: `${Math.max(2, s.share * 100)}%`, height: '100%', background: 'var(--accent)', borderRadius: 999 }} />
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>
        <div>
          <ExerciseProgress exercises={exercises} catalog={catalog} />
          <Panel title="Personal records" hint="Every time you beat your best weight">
            {records.length === 0 ? (
              <p className="text-sm" style={dimText}>Beat a previous weight on any lift and it'll be listed here.</p>
            ) : (
              <div className="space-y-1 max-h-72 overflow-y-auto" data-testid="records">
                {records.slice(0, 40).map((r, i) => (
                  <div key={i} className="flex justify-between items-center text-sm px-2 py-1.5" style={{ background: 'var(--field)', borderRadius: RADIUS_SM }}>
                    <span className="min-w-0 truncate">🏆 {r.exercise}</span>
                    <span className="flex-shrink-0 text-xs" style={dimText}>
                      <b style={{ color: 'var(--accent)' }}>{r.weight} lb</b> (was {r.previous}) · {fmtDate(r.date)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Panel>
          <Export profile={profile} />
        </div>
      </div>
      {catalog && <Credit />}
    </div>
  );
}

function ExerciseProgress({ exercises, catalog }) {
  const [pick, setPick] = useState('');
  const [metric, setMetric] = useState('top');
  const ex = exercises.find(e => e.name === pick) || exercises[0];
  if (!ex) return null;
  const guide = findInBook(catalog, ex.name);
  const hasWeight = ex.points.some(p => p.top > 0);
  const m = hasWeight ? metric : 'reps';
  const series = ex.points.map(p => ({ date: p.date, value: m === 'top' ? p.top : m === 'e1rm' ? p.e1rm : m === 'volume' ? Math.round(p.volume) : p.reps }));
  const unit = m === 'reps' ? 'reps' : 'lb';
  return (
    <Panel title="Strength over time">
      <select value={ex.name} onChange={e => setPick(e.target.value)} aria-label="Exercise"
        className="w-full text-sm px-3 py-2 mb-2 focus:outline-none" style={inputStyle}>
        {exercises.map(e => <option key={e.name} value={e.name}>{e.name} ({e.sessions})</option>)}
      </select>
      <div className="flex gap-3 items-center mb-2">
        {guide && <ExerciseFigure slug={guide.slug} size={64} animate label={`How to do ${guide.name}`} />}
        <div className="text-xs space-y-0.5" style={dimText}>
          {ex.maxMinutes > 0 && <div>Longest: <b style={{ color: 'var(--text)' }}>{ex.maxMinutes} min</b></div>}
          {hasWeight && <div>Best: <b style={{ color: 'var(--text)' }}>{ex.best.weight} lb × {ex.best.reps || '–'}</b> ({fmtDate(ex.best.date)})</div>}
          {hasWeight && <div>Est. 1-rep max: <b style={{ color: 'var(--text)' }}>{ex.bestE1rm} lb</b></div>}
          {!hasWeight && <div>Most reps: <b style={{ color: 'var(--text)' }}>{ex.maxReps}</b></div>}
          <div>{ex.sessions} session{ex.sessions === 1 ? '' : 's'}{hasWeight && ex.change ? ` · ${ex.change > 0 ? '+' : ''}${ex.change} lb since the first` : ''}</div>
        </div>
      </div>
      {hasWeight && (
        <div className="flex gap-1.5 mb-2" role="group" aria-label="Chart shows">
          {[['top', 'Top weight'], ['e1rm', 'Est. 1RM'], ['volume', 'Volume'], ['reps', 'Reps']].map(([id, label]) => (
            <button key={id} onClick={() => setMetric(id)} aria-pressed={m === id} className="text-xs px-2.5 py-1"
              style={{ border: `1px solid ${m === id ? 'var(--accent)' : 'var(--border)'}`, background: m === id ? 'var(--accent-soft)' : 'transparent', color: m === id ? 'var(--accent)' : 'var(--dim)' }}>{label}</button>
          ))}
        </div>
      )}
      <LineChart points={series} unit={unit} />
      <div className="mt-2 max-h-40 overflow-y-auto space-y-1">
        {[...ex.points].reverse().map(p => (
          <div key={p.date} className="flex justify-between text-xs px-2 py-1" style={{ background: 'var(--field)', borderRadius: RADIUS_SM }}>
            <span>{fmtDate(p.date)}</span>
            <span style={dimText}>{p.minutes ? `${p.minutes} min${p.miles ? ` · ${Math.round(p.miles * 100) / 100} mi` : ''}` : `${p.sets} set${p.sets === 1 ? '' : 's'} · ${p.top ? `${p.top} lb × ${p.topReps || '–'}` : `${p.reps} reps`}`}</span>
          </div>
        ))}
      </div>
    </Panel>
  );
}

// One line, the accent color, a dot per session, min/max labelled.
function LineChart({ points, unit }) {
  const W = 320, H = 140, P = { l: 34, r: 8, t: 10, b: 20 };
  if (points.length === 0) return null;
  const vals = points.map(p => p.value);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (lo === hi) { lo = Math.max(0, lo - 5); hi = hi + 5; }
  const pad = (hi - lo) * 0.1; lo = Math.max(0, lo - pad); hi += pad;
  const x = i => P.l + (points.length === 1 ? (W - P.l - P.r) / 2 : (i / (points.length - 1)) * (W - P.l - P.r));
  const y = v => P.t + (1 - (v - lo) / (hi - lo)) * (H - P.t - P.b);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const label = v => (v >= 10000 ? `${Math.round(v / 1000)}k` : Math.round(v));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Chart of ${points.length} sessions, from ${points[0].value} to ${points[points.length - 1].value} ${unit}`} data-testid="line-chart">
      {[hi, (hi + lo) / 2, lo].map((v, i) => (
        <g key={i}>
          <line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeWidth="1" />
          <text x={P.l - 4} y={y(v) + 3} textAnchor="end" fontSize="9" fill="var(--dim)">{label(v)}</text>
        </g>
      ))}
      <path d={d} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i) => (
        <circle key={p.date} cx={x(i)} cy={y(p.value)} r="3" fill="var(--panel)" stroke="var(--accent)" strokeWidth="1.5">
          <title>{`${fmtDate(p.date)}: ${p.value} ${unit}`}</title>
        </circle>
      ))}
      <text x={P.l} y={H - 4} fontSize="9" fill="var(--dim)">{points[0].date.slice(5).replace('-', '/')}</text>
      {points.length > 1 && <text x={W - P.r} y={H - 4} fontSize="9" fill="var(--dim)" textAnchor="end">{points[points.length - 1].date.slice(5).replace('-', '/')}</text>}
    </svg>
  );
}

function Bars({ data, format }) {
  const max = Math.max(1, ...data.map(d => d.value));
  return (
    <div>
      <div className="flex items-end gap-1" style={{ height: 120 }} data-testid="weekly-bars">
        {data.map((d, i) => (
          <div key={i} className="flex-1 flex flex-col justify-end items-center h-full" title={`Week of ${d.label}: ${format(d.value)} lb · ${d.note}`}>
            <div style={{ width: '100%', height: `${(d.value / max) * 100}%`, minHeight: d.value ? 3 : 0, background: i === data.length - 1 ? 'var(--accent)' : 'var(--accent-soft)', border: d.value ? '1px solid var(--accent)' : 'none', borderRadius: '4px 4px 0 0' }} />
          </div>
        ))}
      </div>
      <div className="flex gap-1 mt-1">
        {data.map((d, i) => <div key={i} className="flex-1 text-center text-[12px]" style={dimText}>{i % 3 === 0 || i === data.length - 1 ? d.label : ''}</div>)}
      </div>
      <p className="text-xs mt-1" style={dimText}>This week: <b style={{ color: 'var(--text)' }}>{format(data[data.length - 1].value)} lb</b> · {data[data.length - 1].note}</p>
    </div>
  );
}

function Heatmap({ cols }) {
  const max = Math.max(1, ...cols.flat().map(c => c.count || 0));
  return (
    <div className="flex gap-[3px]" data-testid="heatmap">
      <div className="flex flex-col gap-[3px] mr-1">
        {['M', '', 'W', '', 'F', '', 'S'].map((l, i) => <div key={i} className="text-[12px] leading-none flex items-center" style={{ height: 14, ...dimText }}>{l}</div>)}
      </div>
      {cols.map((col, c) => (
        <div key={c} className="flex flex-col gap-[3px] flex-1">
          {col.map(cell => (
            <div key={cell.date} title={cell.count == null ? '' : `${fmtDate(cell.date)}: ${cell.count} lift${cell.count === 1 ? '' : 's'}`}
              style={{
                height: 14, borderRadius: 3,
                background: cell.count == null ? 'transparent' : cell.count === 0 ? 'var(--field)' : 'var(--accent)',
                opacity: cell.count ? 0.35 + 0.65 * (cell.count / max) : 1,
              }} />
          ))}
        </div>
      ))}
    </div>
  );
}

function Export({ profile }) {
  async function download(name, text, type) {
    if (isNativeApp) {
      await (await import('../native/share.js')).shareFile({ name, title: name, blob: new Blob([text], { type }) }).catch(() => window.alert('Could not share the file. Please try again.'));
      return;
    }
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement('a');
    a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const stamp = todayStr();
  return (
    <Panel title="Take your data with you">
      <div className="flex gap-2">
        <button onClick={() => download(`gym-progress-${stamp}.csv`, toCSV(profile.workouts), 'text/csv')} className="flex-1 text-xs px-3 py-2 flex items-center justify-center gap-1"
          style={{ border: '1px solid var(--border)', borderRadius: RADIUS_SM }}><Download size={14} /> Spreadsheet (CSV)</button>
        <button onClick={() => download(`gym-progress-${stamp}.json`, JSON.stringify({ profile: profile.name, exportedAt: new Date().toISOString(), workouts: profile.workouts, split: profile.split }, null, 2), 'application/json')} className="flex-1 text-xs px-3 py-2 flex items-center justify-center gap-1"
          style={{ border: '1px solid var(--border)', borderRadius: RADIUS_SM }}><Download size={14} /> Backup (JSON)</button>
      </div>
      <p className="text-xs mt-2" style={{ fontFamily: MONO, ...dimText }}>{profile.workouts.length} lifts · {profile.name}</p>
    </Panel>
  );
}
