// The round letter at the top right. It opens a small menu (Back up, Lock app,
// Switch profile) instead of locking the app straight away. Colors come only
// from the theme variables in index.css. It closes on an outside tap, on Esc,
// and when you tab away; arrow keys move between the three items.
import { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Lock, ShieldCheck } from 'lucide-react';

const ITEMS = [
  { id: 'backup', label: 'Back up', hint: 'Save a copy of my data', Icon: ShieldCheck },
  { id: 'lock', label: 'Lock app', hint: 'Ask for my password again', Icon: Lock },
  { id: 'switch', label: 'Switch profile', hint: 'Pick another profile', Icon: ArrowLeftRight },
];

export default function ProfileMenu({ profile, onBackup, onLock, onSwitch }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  const btn = useRef(null);
  const items = useRef([]);
  const handlers = { backup: onBackup, lock: onLock, switch: onSwitch };

  const close = () => { setOpen(false); btn.current && btn.current.focus(); };

  useEffect(() => {
    if (!open) return undefined;
    items.current[0] && items.current[0].focus();
    const outside = e => { if (wrap.current && !wrap.current.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', outside, true);
    return () => document.removeEventListener('pointerdown', outside, true);
  }, [open]);

  function onKeyDown(e) {
    if (!open) return;
    const list = items.current.filter(Boolean);
    const i = list.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length].focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length].focus(); }
    else if (e.key === 'Home') { e.preventDefault(); list[0].focus(); }
    else if (e.key === 'End') { e.preventDefault(); list[list.length - 1].focus(); }
    else if (e.key === 'Tab') setOpen(false);
  }

  const letter = (String(profile || '?').trim()[0] || '?').toUpperCase();
  return (
    <div ref={wrap} className="relative flex-shrink-0 ml-0.5" onKeyDown={onKeyDown}>
      <button ref={btn} type="button" onClick={() => setOpen(o => !o)} data-testid="avatar-menu"
        aria-haspopup="menu" aria-expanded={open} aria-controls="avatar-menu-list"
        aria-label={`Profile menu (${profile})`} title="Profile menu: back up, lock app, switch profile"
        className="font-display font-bold flex items-center justify-center"
        style={{ width: 36, height: 36, borderRadius: 999, background: 'var(--accent-soft)', color: 'var(--accent)', fontSize: 15, border: open ? '1.5px solid var(--accent)' : '1.5px solid transparent' }}>
        {letter}
      </button>
      {open && (
        <div id="avatar-menu-list" role="menu" aria-label="Profile menu" data-testid="avatar-menu-list" className="menu-pop"
          style={{ position: 'absolute', right: 0, top: 'calc(100% + 8px)', zIndex: 50, width: 232, maxWidth: 'calc(100vw - 16px)', padding: 4, background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 16, boxShadow: '0 12px 32px rgba(0,0,0,.55)' }}>
          {ITEMS.map(({ id, label, hint, Icon }, n) => (
            <button key={id} ref={el => { items.current[n] = el; }} type="button" role="menuitem" data-testid={`menu-${id}`}
              onClick={() => { setOpen(false); handlers[id] && handlers[id](); }}
              className="menu-item w-full flex items-center gap-3 px-3 py-1 text-left"
              style={{ minHeight: 48, borderRadius: 12, background: 'transparent', color: 'var(--text)' }}>
              <Icon size={18} aria-hidden="true" style={{ color: 'var(--accent)', flexShrink: 0 }} />
              <span className="min-w-0 flex-1 break-words">
                <span className="block text-sm font-semibold">{label}</span>
                <span className="block text-xs" style={{ color: 'var(--dim)' }}>{hint}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
