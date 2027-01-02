// A link to Privacy, Terms, Refunds or account deletion that opens the page INSIDE the app,
// with a way back. As plain links they replaced the app on a Home Screen iPhone, which has
// no browser back button, so the only way out was to close Trackrise.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft } from 'lucide-react';
import { legalUrl } from '../platform.js';

const TITLES = { privacy: 'Privacy', terms: 'Terms', refund: 'Refunds', 'delete-account': 'Delete my account' };
const pageOf = href => { const m = /(?:^|\/)([a-z-]+)\.html(#.*)?$/.exec(href || ''); return m && TITLES[m[1]] ? { page: m[1], hash: m[2] || '' } : null; };

function LegalPage({ start, onClose }) {
  const [at, setAt] = useState({ page: start, hash: '' }), [html, setHtml] = useState(null), [failed, setFailed] = useState(false);
  const back = useRef(null), scroll = useRef(null);
  const leave = () => (at.page === start ? onClose() : setAt({ page: start, hash: '' }));
  useEffect(() => { back.current && back.current.focus(); }, []);
  useEffect(() => {
    // Caught before the screen underneath sees it, so one press closes one thing.
    const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); leave(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });
  useEffect(() => {
    let here = true;
    setHtml(null); setFailed(false);
    // The pages ship with the app (also inside the store app), so this works offline too.
    fetch(`${import.meta.env.BASE_URL}${at.page}.html`).then(r => (r.ok ? r.text() : Promise.reject(new Error(String(r.status))))).then(text => {
      const main = new DOMParser().parseFromString(text, 'text/html').querySelector('main');
      if (!main) throw new Error('no page');
      main.querySelectorAll('script, [data-web-only]').forEach(n => n.remove());
      if (here) setHtml(main.innerHTML);
    }).catch(() => { if (here) setFailed(true); });
    return () => { here = false; };
  }, [at.page]);
  useEffect(() => {
    if (html === null || !scroll.current) return;
    const target = at.hash && scroll.current.querySelector(at.hash);
    if (target) target.scrollIntoView(); else scroll.current.scrollTop = 0;
  }, [html, at.hash]);
  const follow = e => {
    const a = e.target.closest && e.target.closest('a'), to = a && a.getAttribute('href');
    if (!to || to.startsWith('mailto:')) return;
    e.preventDefault();
    const next = pageOf(to);
    if (next) setAt(next); else if (to.startsWith('#')) setAt(x => ({ ...x, hash: to })); else if (to === './') onClose(); else window.open(a.href, '_blank', 'noopener');
  };
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={TITLES[at.page]} data-testid="legal-page" data-full-screen className="fixed inset-0 flex flex-col slide-over" style={{ zIndex: 80, background: 'var(--bg)', color: 'var(--text)' }} onClick={e => e.stopPropagation()}>
      <div className="flex-shrink-0 px-4 pb-2" style={{ paddingTop: 'calc(0.6rem + var(--top))', borderBottom: '1px solid var(--border)' }}>
        <div className="max-w-xl mx-auto flex items-center gap-1">
          <button ref={back} type="button" onClick={leave} aria-label="Back" className="flex items-center justify-center -ml-2" style={{ width: 44, height: 44, color: 'var(--text)', background: 'transparent' }}><ArrowLeft size={20} /></button>
          <span className="text-lg font-bold font-display">{TITLES[at.page]}</span>
        </div>
      </div>
      <div ref={scroll} tabIndex={0} role="region" aria-label={`${TITLES[at.page]} text`} className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden" style={{ overscrollBehavior: 'contain', paddingBottom: 'calc(24px + env(safe-area-inset-bottom, 0px))' }} onClick={follow}>
        {failed && <p className="max-w-xl mx-auto px-4 py-6 text-sm" role="alert">This page didn’t load. <a href={legalUrl(at.page)} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }} onClick={e => e.stopPropagation()}>Open it in your browser</a>.</p>}
        {html !== null && <div className="legal max-w-xl mx-auto px-4 py-4" dangerouslySetInnerHTML={{ __html: html }} />}
      </div>
    </div>, document.body);
}

export default function LegalLink({ page, children, ...rest }) {
  const [open, setOpen] = useState(false), link = useRef(null);
  return (
    <>
      <a {...rest} ref={link} href={legalUrl(page)} onClick={e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); setOpen(true); }}>{children}</a>
      {open && <LegalPage start={page} onClose={() => { setOpen(false); link.current && link.current.focus(); }} />}
    </>
  );
}
