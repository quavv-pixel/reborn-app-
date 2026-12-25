// "Not saved" banner: shows when the phone couldn't save a change (usually
// because it's out of space). See src/storage.js for how unsaved changes
// are kept and retried.
import { useEffect, useState } from 'react';

export default function SaveProblem() {
  const [problem, setProblem] = useState(false);
  const [stillFull, setStillFull] = useState(false);

  useEffect(() => {
    const onStatus = e => {
      setProblem(!e.detail.ok);
      if (e.detail.ok) setStillFull(false);
    };
    window.addEventListener('reborn:save-status', onStatus);
    return () => window.removeEventListener('reborn:save-status', onStatus);
  }, []);

  if (!problem) return null;
  return (
    <div role="alert" data-testid="save-problem" style={{
      position: 'fixed', left: 12, right: 12, top: 'calc(env(safe-area-inset-top, 0px) + 12px)', zIndex: 70,
      margin: '0 auto', maxWidth: 420, padding: 14, borderRadius: 16,
      background: 'var(--panel)', color: 'var(--text)', border: '2px solid var(--danger)',
      boxShadow: '0 10px 30px rgba(0,0,0,.25)', fontSize: 14,
    }}>
      <div style={{ fontWeight: 700, marginBottom: 4 }}>Not saved: your phone is out of space</div>
      <div style={{ color: 'var(--dim)', fontSize: 13, marginBottom: 10 }}>
        Your latest changes are still here, but they'll be lost if you close Trackrise.
        Free up some space on your phone (delete old photos, videos or apps), then tap Try again.
      </div>
      <button type="button" onClick={() => setStillFull(!window.storage.retrySave())}
        style={{ background: 'var(--danger)', color: 'var(--on-accent)', border: 0, borderRadius: 999, padding: '8px 16px', fontWeight: 700 }}>
        Try again
      </button>
      {stillFull && (
        <span style={{ marginLeft: 10, fontSize: 12, color: 'var(--danger)' }}>Still full. Free up more space first.</span>
      )}
    </div>
  );
}
