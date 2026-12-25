// Shareable cards: the player card ("Alex · Powerhouse · OVR 67 · Day 30 of Winter
// Arc") and the challenge invite ("Start Winter Arc with me"), painted on a
// canvas so they can be shared as a real picture. No library, nothing to
// download. Colors are read from the theme (the CSS variables in index.css), so
// the card always matches the app. The picture IS the preview: what you see in
// the share sheet is exactly what gets sent.
import { ICON_PATHS, archetypeIcon } from './archetypeIcons.js';
import { FLAG_CLOTH, FLAG_COLOR, FLAG_POLE, LANE, LANE_COLOR, TRACK } from './logoMark.js';
import { isNativeApp } from '../platform.js';

export const PLAYER_SIZE = { w: 1080, h: 1350 };      // 4:5, fits Instagram and message apps
export const CHALLENGE_SIZE = { w: 1200, h: 630 };    // 1.91:1, the shape of a link preview

// ---- painting (needs a browser) ---------------------------------------------

const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const fade = color => (/^rgba\(/.test(color) ? color.replace(/[\d.]+\)$/, '0)') : 'rgba(0,0,0,0)');

function theme() {
  return {
    bg: css('--bg') || '#0A0A0C', panel: css('--panel') || '#151517', field: css('--field') || '#212125', border: css('--border') || '#2B2B31',
    text: css('--text') || '#F2F2F5', dim: css('--dim') || '#A6A8B0', gold: css('--gold') || '#E0B45C',
    goldLight: css('--gold-light') || '#F6DD92', goldDeep: css('--gold-deep') || '#9C7428', goldSoft: css('--gold-soft') || '#2A2418',
    glow: css('--glow') || 'rgba(212,168,75,.4)', glowSoft: css('--glow-soft') || 'rgba(212,168,75,.16)', glowStrong: css('--glow-strong') || 'rgba(212,168,75,.55)',
    onAccent: css('--on-accent') || '#121214', ink: css('--brand-ink') || '#E2C27A',
  };
}

// Make sure the two app fonts are ready before painting (otherwise the card falls back to Arial).
async function loadFonts() {
  if (!document.fonts || !document.fonts.load) return;
  await Promise.all([
    document.fonts.load('900 100px "Outfit Variable"'), document.fonts.load('800 60px "Outfit Variable"'),
    document.fonts.load('800 36px "Nunito Variable"'), document.fonts.load('700 36px "Nunito Variable"'),
  ]).catch(() => {});
}
const DISPLAY = w => `${w} __PX__px "Outfit Variable", "Outfit", "Nunito Variable", system-ui, sans-serif`;
const BODY = w => `${w} __PX__px "Nunito Variable", "Nunito", system-ui, sans-serif`;
const font = (tpl, px) => tpl.replace('__PX__', String(px));

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
const goldGradient = (ctx, c, x0, y0, x1, y1) => {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, c.goldLight); g.addColorStop(0.5, c.gold); g.addColorStop(1, c.goldDeep);
  return g;
};
const metalGradient = (ctx, c, x0, x1) => {          // silver flowing into gold, like the wordmark
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, c.text); g.addColorStop(0.45, c.dim); g.addColorStop(0.72, c.goldLight); g.addColorStop(1, c.gold);
  return g;
};

// Draw text with space between letters (canvas letterSpacing is not on every phone yet).
function spaced(ctx, text, cx, y, spacing) {
  const chars = [...text];
  const widths = chars.map(ch => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
  const align = ctx.textAlign;
  ctx.textAlign = 'left';
  let x = align === 'center' ? cx - total / 2 : align === 'right' ? cx - total : cx;
  chars.forEach((ch, i) => { ctx.fillText(ch, x, y); x += widths[i] + spacing; });
  ctx.textAlign = align;
  return total;
}
// Shrink a font until the text fits the width.
function fit(ctx, tpl, text, maxW, startPx, minPx = 28) {
  let px = startPx;
  ctx.font = font(tpl, px);
  while (px > minPx && ctx.measureText(text).width > maxW) { px -= 2; ctx.font = font(tpl, px); }
  return px;
}

function icon(ctx, name, cx, cy, size, color) {
  const paths = ICON_PATHS[name] || ICON_PATHS.shield;
  const s = size / 24;
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2); ctx.scale(s, s);
  ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const d of paths) ctx.stroke(new Path2D(d));
  ctx.restore();
}

// The mark (the gold road and its flag), from the same drawing as the app icon.
function logoMark(ctx, c, x, y, size) {
  const s = size / 100;
  ctx.save();
  ctx.translate(x, y); ctx.scale(s, s);
  ctx.lineCap = 'round'; ctx.strokeStyle = goldGradient(ctx, c, 0, 0, 100, 100);
  for (const { d, w } of TRACK) { ctx.lineWidth = w; ctx.stroke(new Path2D(d)); }
  ctx.lineCap = 'butt'; ctx.lineJoin = 'round'; ctx.strokeStyle = LANE_COLOR;
  for (const { d, w } of LANE) { ctx.lineWidth = w; ctx.stroke(new Path2D(d)); }
  ctx.lineCap = 'round'; ctx.strokeStyle = ctx.fillStyle = FLAG_COLOR; ctx.lineWidth = 4.5; ctx.stroke(new Path2D(FLAG_POLE)); ctx.fill(new Path2D(FLAG_CLOTH));
  ctx.restore();
}

function wordmark(ctx, c, cx, cy, markSize, textPx, { left = false } = {}) {
  ctx.save();
  ctx.font = font(DISPLAY(800), textPx);
  const word = 'Trackrise'.toUpperCase(), gap = 18, spacing = textPx * 0.14;
  ctx.textAlign = 'left';
  const textW = [...word].reduce((a, ch) => a + ctx.measureText(ch).width, 0) + spacing * (word.length - 1);
  const total = markSize + gap + textW, x0 = left ? cx : cx - total / 2;
  logoMark(ctx, c, x0, cy - markSize / 2, markSize);
  ctx.fillStyle = metalGradient(ctx, c, x0 + markSize + gap, x0 + total);
  ctx.textBaseline = 'middle';
  spaced(ctx, word, x0 + markSize + gap, cy + 2, spacing);
  ctx.restore();
}

// Background shared by both cards: black, a gold glow, and a gold frame.
function frame(ctx, c, W, H, glowAt) {
  ctx.fillStyle = c.bg; ctx.fillRect(0, 0, W, H);
  const r = ctx.createRadialGradient(W / 2, glowAt, 0, W / 2, glowAt, Math.max(W, H) * 0.7);
  r.addColorStop(0, c.glowStrong); r.addColorStop(0.5, c.glowSoft); r.addColorStop(1, fade(c.glow));
  ctx.fillStyle = r; ctx.fillRect(0, 0, W, H);
  const m = Math.round(Math.min(W, H) * 0.033);
  roundRect(ctx, m, m, W - 2 * m, H - 2 * m, 56);
  const body = ctx.createLinearGradient(0, 0, 0, H);
  body.addColorStop(0, c.panel); body.addColorStop(1, c.bg);
  ctx.globalAlpha = 0.82; ctx.fillStyle = body; ctx.fill(); ctx.globalAlpha = 1;
  ctx.save();
  ctx.shadowColor = c.glow; ctx.shadowBlur = 36;
  ctx.strokeStyle = goldGradient(ctx, c, 0, 0, W, H); ctx.lineWidth = 7;
  roundRect(ctx, m, m, W - 2 * m, H - 2 * m, 56); ctx.stroke();
  ctx.restore();
}

function setup(canvas, size) {
  canvas.width = size.w; canvas.height = size.h;
  const ctx = canvas.getContext('2d');
  ctx.textBaseline = 'alphabetic';
  return ctx;
}

export async function drawPlayerCard(canvas, d) {
  await loadFonts();
  const { w: W, h: H } = PLAYER_SIZE;
  const ctx = setup(canvas, PLAYER_SIZE), c = theme();
  frame(ctx, c, W, H, 560);
  ctx.textAlign = 'center';

  wordmark(ctx, c, W / 2, 138, 74, 50);

  // Archetype medallion
  const cy = 300;
  ctx.save();
  ctx.shadowColor = c.glow; ctx.shadowBlur = 40;
  ctx.fillStyle = c.goldSoft; ctx.beginPath(); ctx.arc(W / 2, cy, 92, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = goldGradient(ctx, c, W / 2 - 92, cy - 92, W / 2 + 92, cy + 92); ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(W / 2, cy, 92, 0, Math.PI * 2); ctx.stroke();
  icon(ctx, archetypeIcon(d.archetype), W / 2, cy, 104, c.goldLight);

  // Title (silver into gold) and the line under it. Private by default: with no
  // name on the card the archetype is the title ("Scholar"), and the line says what this is.
  const title = d.name || d.archetype;
  const nameTpl = DISPLAY(800);
  const px = fit(ctx, nameTpl, title, 820, 104, 44);
  ctx.font = font(nameTpl, px);
  const nw = ctx.measureText(title).width;
  ctx.fillStyle = metalGradient(ctx, c, W / 2 - nw / 2, W / 2 + nw / 2);
  ctx.fillText(title, W / 2, 500);
  ctx.font = font(BODY(800), 36); ctx.fillStyle = c.gold;
  spaced(ctx, (d.name ? d.archetype : 'Real-Life Build').toUpperCase(), W / 2, 560, 9);

  // The big OVR
  ctx.save();
  ctx.font = font(DISPLAY(900), 340);
  ctx.shadowColor = c.glowStrong; ctx.shadowBlur = 60;
  ctx.fillStyle = goldGradient(ctx, c, 0, 580, 0, 860);
  ctx.fillText(String(d.ovr), W / 2, 850);
  ctx.restore();
  ctx.font = font(BODY(800), 38); ctx.fillStyle = c.text;
  spaced(ctx, 'SCORE', W / 2, 912, 18);

  // "Day 30 of Winter Arc"
  ctx.font = font(BODY(800), 40);
  const lw = Math.min(ctx.measureText(d.label).width + 90, W - 200);
  const lpx = fit(ctx, BODY(800), d.label, lw - 70, 40, 26);
  ctx.font = font(BODY(800), lpx);
  roundRect(ctx, W / 2 - lw / 2, 954, lw, 78, 39);
  ctx.fillStyle = c.goldSoft; ctx.fill(); ctx.strokeStyle = c.gold; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = c.ink; ctx.fillText(d.label, W / 2, 954 + 39 + lpx * 0.35);

  // Three small stats
  const cells = [['LEVEL', String(d.level)], ['SHOWN UP', String(d.daysShown)], ['BEST STREAK', d.bestStreak > 0 ? String(d.bestStreak) : '–']];
  const gap = 20, cw = (W - 2 * 96 - 2 * gap) / 3;
  cells.forEach(([label, value], i) => {
    const x = 96 + i * (cw + gap);
    roundRect(ctx, x, 1070, cw, 124, 24); ctx.fillStyle = c.field; ctx.fill(); ctx.strokeStyle = c.border; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = font(DISPLAY(800), 58); ctx.fillStyle = c.text; ctx.fillText(value, x + cw / 2, 1136);
    ctx.font = font(BODY(700), 22); ctx.fillStyle = c.dim; spaced(ctx, label, x + cw / 2, 1176, 4);
  });

  // The short link, so a screenshot of the card still points somewhere.
  const site = String(d.link || '').replace(/^https?:\/\//, '').replace(/\/$/, '');
  ctx.font = font(BODY(700), 28); ctx.fillStyle = c.dim;
  if (site) ctx.fillText(site, W / 2, 1262); else spaced(ctx, 'ONE TAP A DAY', W / 2, 1262, 8);
  return canvas;
}

export async function drawChallengeCard(canvas, d) {
  await loadFonts();
  const { w: W, h: H } = CHALLENGE_SIZE;
  const ctx = setup(canvas, CHALLENGE_SIZE), c = theme();
  frame(ctx, c, W, H, 330);
  ctx.textAlign = 'left';

  // Left: the invite
  const L = 96;
  ctx.font = font(BODY(800), 30); ctx.fillStyle = c.gold;
  spaced(ctx, "I'M STARTING", L, 168, 8);
  const px = fit(ctx, DISPLAY(900), d.name, 640, 118, 52);
  ctx.save();
  ctx.font = font(DISPLAY(900), px);
  ctx.shadowColor = c.glow; ctx.shadowBlur = 30;
  ctx.fillStyle = goldGradient(ctx, c, 0, 190, 0, 190 + px);
  ctx.fillText(d.name, L, 168 + px * 0.95);
  ctx.restore();
  ctx.font = font(DISPLAY(800), 60); ctx.fillStyle = c.text;
  ctx.fillText('Start with me.', L, 168 + px * 0.95 + 84);
  ctx.font = font(BODY(700), 30); ctx.fillStyle = c.dim;
  ctx.fillText(`${d.habits} daily habits · no sign-up needed`, L, 168 + px * 0.95 + 136);

  // Right: the big number of days
  const cx = 930;
  ctx.textAlign = 'center';
  ctx.save();
  ctx.font = font(DISPLAY(900), d.days >= 100 ? 190 : 230);
  ctx.shadowColor = c.glowStrong; ctx.shadowBlur = 50;
  ctx.fillStyle = goldGradient(ctx, c, 0, 190, 0, 420);
  ctx.fillText(String(d.days), cx, 380);
  ctx.restore();
  ctx.font = font(BODY(800), 36); ctx.fillStyle = c.text;
  spaced(ctx, 'DAYS', cx, 438, 16);

  // Footer
  wordmark(ctx, c, 96, 528, 46, 34, { left: true });
  if (d.url) {
    ctx.textAlign = 'right'; ctx.font = font(BODY(700), 26); ctx.fillStyle = c.dim;
    ctx.fillText(d.url, W - 96, 538);
  }
  return canvas;
}

// ---- sharing -----------------------------------------------------------------

export const canShareFiles = () => {
  if (isNativeApp) return true;
  try {
    if (typeof navigator === 'undefined' || !navigator.share || !navigator.canShare || typeof File === 'undefined') return false;
    return navigator.canShare({ files: [new File([''], 'x.png', { type: 'image/png' })] });
  } catch { return false; }
};

export const canvasToBlob = canvas => new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('no image'))), 'image/png'));

// Share the picture with the phone's share sheet; where that can't send files
// (most desktops), save it as a file instead. Returns 'shared' | 'saved' | 'cancelled'.
export async function shareImage(canvas, { text, title, filename }) {
  const blob = await canvasToBlob(canvas);
  if (isNativeApp) return (await import('../native/share.js')).shareFile({ name: filename, blob, title, text });
  if (canShareFiles()) {
    const file = new File([blob], filename, { type: 'image/png' });
    try { await navigator.share({ files: [file], text, title }); return 'shared'; }
    catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; /* else fall through to saving */ }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'saved';
}
