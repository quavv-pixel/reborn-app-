// A sheet that shows a shareable picture (player card or challenge invite) and
// a gold Share button. The picture is painted on a canvas (src/lib/shareCard.js);
// the preview you see here is the very same image that gets shared.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Share2, X } from 'lucide-react';
import { canShareFiles, canvasToBlob, drawChallengeCard, drawPlayerCard, shareImage } from '../lib/shareCard.js';
import { challengeCardData, challengeCardText, playerCardAlt, playerCardText } from '../lib/shareData.js';

// kind: 'player' (data = playerCardData(...), NO name in it) or 'challenge' (data = { challenge, url }).
// `firstName` is only ever drawn when the person turns the "Show my first name" switch on.
export default function ShareCardSheet({ kind = 'player', data, firstName = '', onClose }) {
  const [src, setSrc] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [showName, setShowName] = useState(false);       // private by default
  const canvas = useRef(null);
  const closeBtn = useRef(null);
  const root = useRef(null);
  const sendsFiles = canShareFiles();

  const card = useMemo(() => (kind === 'player' ? { ...data, name: showName ? firstName : '' } : data), [kind, data, showName, firstName]);
  const text = kind === 'player' ? playerCardText(card) : challengeCardText(card.challenge, card.url);
  const filename = kind === 'player' ? 'reborn-player-card.png' : 'reborn-challenge.png';
  const alt = kind === 'player'
    ? playerCardAlt(card)
    : `Trackrise invite card: ${card.challenge.name}, ${card.challenge.days} days. Start with me.`;

  useEffect(() => {
    let alive = true, url = '';
    const c = document.createElement('canvas');
    canvas.current = c;
    (kind === 'player' ? drawPlayerCard(c, card) : drawChallengeCard(c, challengeCardData(card.challenge, card.url)))
      .then(() => canvasToBlob(c))
      .then(blob => { if (alive) { url = URL.createObjectURL(blob); setSrc(url); } })
      .catch(() => { if (alive) setStatus('Could not make the picture. Try again.'); });
    return () => { alive = false; if (url) URL.revokeObjectURL(url); };
  }, [kind, card]);

  useEffect(() => { if (closeBtn.current) closeBtn.current.focus(); }, []);

  // Escape closes; Tab stays inside the sheet.
  function onKeyDown(e) {
    if (e.key === 'Escape') { e.stopPropagation(); onClose(); return; }
    if (e.key !== 'Tab' || !root.current) return;
    const items = [...root.current.querySelectorAll('button:not([disabled])')];
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  async function share() {
    if (!canvas.current || busy) return;
    setBusy(true); setStatus('');
    try {
      const res = await shareImage(canvas.current, { text, title: 'Trackrise', filename });
      if (res === 'saved') setStatus('Saved to your downloads. Send it from there.');
      else if (res === 'shared') setStatus('Sent!');
    } catch { setStatus('Could not share. Try again.'); }
    finally { setBusy(false); }
  }

  return createPortal(
    <div ref={root} role="dialog" aria-modal="true" aria-label={kind === 'player' ? 'Share your player card' : 'Invite a friend'} data-testid="share-sheet"
      onKeyDown={onKeyDown} className="fixed inset-0 flex flex-col items-center justify-center px-4"
      style={{ zIndex: 90, background: 'var(--bg)', paddingTop: 'max(16px, env(safe-area-inset-top, 0px))', paddingBottom: 'max(16px, env(safe-area-inset-bottom, 0px))' }}>
      <div className="w-full flex justify-end" style={{ maxWidth: 380 }}>
        <button ref={closeBtn} type="button" onClick={onClose} aria-label="Close" className="flex items-center justify-center"
          style={{ minWidth: 44, minHeight: 44, background: 'transparent', color: 'var(--dim)' }}><X size={22} /></button>
      </div>

      <div className="w-full flex-1 min-h-0 flex items-center justify-center" style={{ maxWidth: 380 }}>
        {src
          ? <img src={src} alt={alt} data-testid="share-image" className={kind === 'player' ? 'bounce-in' : 'stagger'}
              style={{ maxWidth: '100%', maxHeight: '100%', borderRadius: 20, boxShadow: '0 0 24px var(--glow)' }} />
          : <p className="text-sm" style={{ color: 'var(--dim)' }} role="status">Making your card…</p>}
      </div>

      <div className="w-full mt-3" style={{ maxWidth: 380 }}>
        {kind === 'player' && firstName && (
          <button type="button" role="switch" aria-checked={showName} onClick={() => { setShowName(v => !v); setStatus(''); }} data-testid="share-name-switch"
            className="w-full flex items-center justify-between gap-3 px-4 mb-2 text-left"
            style={{ minHeight: 48, borderRadius: 14, background: 'var(--field)', border: '1px solid var(--border)', color: 'var(--text)' }}>
            <span className="text-sm">Show my first name</span>
            <span aria-hidden="true" className="flex-shrink-0 relative" style={{ width: 44, height: 26, borderRadius: 999, background: showName ? 'var(--accent)' : 'var(--border)', transition: 'background-color .15s ease' }}>
              <span className="absolute" style={{ top: 3, left: showName ? 21 : 3, width: 20, height: 20, borderRadius: 999, background: showName ? 'var(--on-accent)' : 'var(--dim)', transition: 'left .15s ease' }} />
            </span>
          </button>
        )}
        <button type="button" onClick={share} disabled={!src || busy} data-testid="share-go"
          className="w-full font-bold inline-flex items-center justify-center gap-2"
          style={{ minHeight: 54, borderRadius: 16, fontSize: 17, background: 'var(--accent)', color: 'var(--on-accent)', boxShadow: '0 0 12px var(--glow)', opacity: !src || busy ? 0.6 : 1 }}>
          {sendsFiles ? <Share2 size={18} aria-hidden="true" /> : <Download size={18} aria-hidden="true" />}
          {sendsFiles ? 'Share' : 'Save picture'}
        </button>
        <p className="text-sm text-center mt-2" style={{ color: 'var(--dim)', minHeight: 20 }} role="status" aria-live="polite">{status}</p>
      </div>
    </div>,
    document.body,
  );
}
