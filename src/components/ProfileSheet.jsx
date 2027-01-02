// Change name, change password or delete this profile, from Settings. Each one
// asks for the profile password first. Esc, Cancel or a tap outside closes it.
import { useEffect, useRef, useState } from 'react';
import { getState } from '../sync/cloud.js';
import { SecretInput, dimText, glassCard, inputStyle } from './ui.jsx';

const TEXT = {
  rename: { title: 'Change my name', about: 'Everything you logged stays. Your password stays the same too.', go: 'Save name' },
  password: { title: 'Change my password', about: 'Backup files you already saved still open with the old password.', go: 'Save password' },
  delete: { title: 'Delete this profile?', about: 'This erases its workouts, habits, budget and notes. There is no undo, so save a backup first if you might want them.', go: 'Delete forever' },
};
const box = { ...inputStyle, minHeight: 48, borderRadius: 12 };

export default function ProfileSheet({ kind, profile, onSubmit, onClose }) {
  const [name, setName] = useState(profile), [pw, setPw] = useState(''), [next, setNext] = useState(''), [again, setAgain] = useState('');
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const form = useRef(null), text = TEXT[kind];
  useEffect(() => {
    const onKey = e => {
      // stopPropagation: only this box closes, not the Settings page under it.
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); }
      if (e.key === 'Tab' && form.current) {
        const f = [...form.current.querySelectorAll('input, button')].filter(x => !x.disabled), first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    if (!pw) { setErr('Type your password.'); return; }
    if (kind === 'password' && !next) { setErr('Type a new password.'); return; }
    if (kind === 'password' && next !== again) { setErr('The new passwords don’t match.'); return; }
    setBusy(true);
    let problem;
    try { problem = await onSubmit({ name, password: pw, next }); } catch { problem = 'That didn’t work. Please try again.'; }
    if (problem) { setErr(problem); setBusy(false); } else onClose();
  }
  const secret = (label, value, set, focus) => (
    <label className="block text-sm mt-3" style={dimText}>{label}
      <SecretInput autoFocus={focus} value={value} onChange={e => { set(e.target.value); setErr(''); }} className="w-full px-3 mt-1" style={box} />
    </label>
  );
  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)' }} onPointerDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <form ref={form} onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="profile-sheet-title" data-testid="profile-sheet" className="w-full max-w-sm p-4 menu-pop" style={glassCard(20)}>
        <h2 id="profile-sheet-title" className="text-lg font-bold">{text.title}</h2>
        <p className="text-sm mt-1" style={dimText}>{text.about}{kind === 'delete' && getState().user ? ' You’re signed in, so it goes from your account and your other devices too.' : ''}</p>
        {kind === 'rename' && (
          <label className="block text-sm mt-3" style={dimText}>New name
            <input autoFocus value={name} onChange={e => { setName(e.target.value); setErr(''); }} className="w-full px-3 mt-1" style={box} />
          </label>
        )}
        {secret(kind === 'password' ? 'Password now' : 'Your password', pw, setPw, kind !== 'rename')}
        {kind === 'password' && secret('New password', next, setNext)}
        {kind === 'password' && secret('New password again', again, setAgain)}
        {err && <p className="text-sm mt-2" role="alert" style={{ color: 'var(--danger)' }}>{err}</p>}
        <div className="flex gap-2 mt-4">
          <button type="submit" disabled={busy} className="text-sm font-bold px-5"
            style={{ minHeight: 48, borderRadius: 999, background: kind === 'delete' ? 'var(--danger)' : 'var(--accent)', color: kind === 'delete' ? 'var(--panel)' : 'var(--on-accent)', opacity: busy ? 0.6 : 1 }}>{busy ? 'One moment…' : text.go}</button>
          <button type="button" onClick={onClose} className="text-sm px-4" style={{ minHeight: 48, color: 'var(--dim)', background: 'transparent' }}>Cancel</button>
        </div>
      </form>
    </div>
  );
}
