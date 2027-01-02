// "Back up" from the round-letter menu: asks for the profile password (it
// locks the file), then saves the backup file. Esc, the Cancel button or a tap
// outside the box closes it.
import { useEffect, useRef, useState } from 'react';
import { SecretInput, dimText, glassCard, inputStyle } from './ui.jsx';

export default function BackupSheet({ onSave, onClose }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); }
      if (e.key === 'Tab' && box.current) {
        const f = [...box.current.querySelectorAll('input, button')].filter(x => !x.disabled);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function submit(e) {
    e.preventDefault();
    if (!pw) { setErr('Type your profile password.'); return; }
    setBusy(true);
    try {
      const res = await onSave(pw);
      if (res === 'wrong-password') setErr('Wrong password.');
      else if (res) onClose();
      else setErr('The backup was not saved. Try again.');
    } finally { setBusy(false); }
  }
  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)' }}
      onPointerDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <form ref={box} onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="backup-title" data-testid="backup-sheet"
        className="w-full max-w-sm p-4 menu-pop" style={{ ...glassCard(20), border: '1px solid var(--accent)' }}>
        <h2 id="backup-title" className="text-lg font-bold">Back up my data</h2>
        <p className="text-xs mt-1 mb-3" style={dimText}>Everything is saved only on this phone. Your profile password locks the backup file, so only you can open it.</p>
        <SecretInput autoFocus value={pw} onChange={e => { setPw(e.target.value); setErr(''); }}
          aria-label="Profile password for the backup" placeholder="Profile password"
          className="w-full text-sm px-3 py-2 focus:outline-none" style={{ ...inputStyle, minHeight: 44, borderRadius: 12 }} />
        {err && <p className="text-xs mt-1.5" role="alert" style={{ color: 'var(--danger)' }}>{err}</p>}
        <div className="flex gap-2 mt-3">
          <button type="submit" disabled={busy} className="text-sm font-semibold px-4"
            style={{ minHeight: 44, background: 'var(--accent)', color: 'var(--on-accent)', borderRadius: 12, opacity: busy ? 0.6 : 1 }}>
            {busy ? 'Saving…' : 'Save backup'}
          </button>
          <button type="button" onClick={onClose} className="text-sm px-4" style={{ minHeight: 44, color: 'var(--dim)', background: 'transparent' }}>Cancel</button>
        </div>
      </form>
    </div>
  );
}
