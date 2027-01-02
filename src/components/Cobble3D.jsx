// Cobble in 3D on Home: the same drawing (Mended.jsx) split into layers at different depths,
// tilted together. Drag him or tilt the phone to look around him; he sways gently on his own.
// Hold him to finish the next habit (a gold ring fills while you hold), tap him to open Me.
// With "Reduce motion" on he stands still, and holding still works.
import { useEffect, useRef, useState } from 'react';
import { Mended } from './Mended.jsx';

const HOLD_MS = 800;
// When the last hold finished. Kept outside the component: finishing a habit can redraw Home and
// give Cobble fresh state, and the release that follows must still not count as a tap.
let lastHoldAt = 0;
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function Cobble3D({ stage, gold, mood, label, canHold, onHold, onTap, onShortHold, glow = 0, burstKey = 0, compact = false }) {
  const rig = useRef(null), ring = useRef(null);
  const state = useRef({ drag: false, x: 0, y: 0, moved: false, start: 0, raf: 0, held: false, idle: true });
  const [holding, setHolding] = useState(false);
  const [shards, setShards] = useState([]);

  const tilt = (x, y) => {
    if (!rig.current) return;
    const rx = Math.max(-26, Math.min(26, x)), ry = Math.max(-20, Math.min(20, y));
    rig.current.style.transform = `rotateY(${rx}deg) rotateX(${-ry}deg)`;
  };

  // Idle sway and phone tilt (skipped entirely with Reduce motion).
  useEffect(() => {
    if (reducedMotion()) return undefined;
    let raf = 0, idleTimer = 0;
    const s = state.current;
    const sway = t => { if (s.idle && !s.drag) tilt(Math.sin(t / 1400) * 12, Math.cos(t / 1900) * 5); raf = requestAnimationFrame(sway); };
    raf = requestAnimationFrame(sway);
    const onTilt = e => {
      if (e.gamma == null || s.drag) return;
      s.idle = false; tilt(e.gamma * 0.6, (e.beta - 45) * 0.5);
      clearTimeout(idleTimer); idleTimer = setTimeout(() => { s.idle = true; }, 2500);
    };
    window.addEventListener('deviceorientation', onTilt);
    return () => { cancelAnimationFrame(raf); clearTimeout(idleTimer); window.removeEventListener('deviceorientation', onTilt); };
  }, []);

  // Gold shards fly out whenever a habit is finished (burstKey changes).
  useEffect(() => {
    if (!burstKey || reducedMotion()) return undefined;
    setShards(Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2 + Math.random() * 0.4, r = 80 + Math.random() * 60;
      return { id: `${burstKey}-${i}`, dx: Math.cos(a) * r, dy: Math.sin(a) * r, rot: Math.random() * 540 - 270 };
    }));
    const t = setTimeout(() => setShards([]), 950);
    return () => clearTimeout(t);
  }, [burstKey]);

  const setRing = f => { if (ring.current) ring.current.style.strokeDashoffset = String(289 * (1 - f)); };
  const stopHold = () => { const s = state.current; cancelAnimationFrame(s.raf); setHolding(false); setRing(0); };

  function down(e) {
    const s = state.current;
    s.drag = true; s.idle = false; s.moved = false; s.held = false; s.x = e.clientX; s.y = e.clientY; s.downAt = performance.now();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if (!canHold) return;
    s.start = performance.now(); setHolding(true);
    const step = now => {
      const f = Math.min(1, (now - s.start) / HOLD_MS);
      setRing(f);
      if (f < 1) { s.raf = requestAnimationFrame(step); return; }
      s.held = true; lastHoldAt = performance.now(); stopHold(); navigator.vibrate?.([20, 30, 40]); onHold?.();
    };
    s.raf = requestAnimationFrame(step);
  }
  function move(e) {
    const s = state.current;
    if (!s.drag) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (Math.abs(dx) + Math.abs(dy) > 10) s.moved = true;
    if (!reducedMotion()) tilt(dx / 3, dy / 3);
  }
  function up() {
    const s = state.current;
    s.drag = false; stopHold(); tilt(0, 0);
    setTimeout(() => { s.idle = true; }, 1500);
  }
  function click() {
    const s = state.current;
    const now = performance.now(), justHeld = now - lastHoldAt < 700;
    if (s.held || s.moved || justHeld) { s.held = false; s.moved = false; return; } // a hold or a drag isn't a tap
    // Let go halfway through a hold: that was a try, not a tap, so Me doesn't pop open.
    if (canHold && now - (s.downAt || now) > 250) { onShortHold?.(); return; }
    onTap?.();
  }

  const layers = ['back', 'body', 'head'];
  return (
    <button type="button" className={`cobble3d${holding ? ' holding' : ''}${compact ? ' compact' : ''}`} data-testid="open-me"
      style={{ '--glow': glow }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      onClick={click} onContextMenu={e => e.preventDefault()}>
      <span className="cobble3d-rig" ref={rig}>
        <span className="cobble3d-halo" />
        {layers.map((l, i) => (
          <span key={l} className="cobble3d-layer" style={{ transform: `translateZ(${[-28, 0, 24][i]}px)` }}>
            <Mended stage={stage} gold={gold} mood={mood} layer={l} label={l === 'body' ? label : undefined} />
          </span>
        ))}
      </span>
      <svg className="cobble3d-ring" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="46" ref={ring} style={{ strokeDasharray: 289, strokeDashoffset: 289 }} />
      </svg>
      {shards.map(s => <i key={s.id} className="cobble3d-shard" style={{ '--dx': `${s.dx}px`, '--dy': `${s.dy}px`, '--r': `${s.rot}deg` }} />)}
    </button>
  );
}
