import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';

// Content Security Policy: tells the browser which places the app may load
// code from and talk to. If someone ever slipped a bad <script> into a note
// or a page, the browser would refuse to run it.
// Only for real builds (dev mode injects its own helper scripts).
// The one small inline script in index.html is allowed by its exact hash, so
// changing it without rebuilding can't sneak anything in.
function contentSecurityPolicy() {
  let supabase = '';
  try {
    const url = process.env.VITE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (url) { const u = new URL(url); supabase = ` ${u.origin} wss://${u.host}`; }
  } catch { /* bad URL: the *.supabase.co rule below still covers normal projects */ }
  return {
    name: 'reborn-csp',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const hashes = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)]
          .map(m => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
        const policy = [
          "default-src 'self'",
          `script-src 'self' ${hashes.join(' ')} https://vercel.live`,
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob:",
          "font-src 'self' data:",
          `connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.sentry.io https://gateway.umami.is https://vercel.live${supabase}`,
          "frame-src https://vercel.live",
          "worker-src 'self'",
          "manifest-src 'self'",
          "object-src 'none'",
          "base-uri 'self'",
          "form-action 'self'",
        ].join('; ');
        return html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`);
      },
    },
  };
}

// The App Store / Google Play build (`vite build --mode native`) has no
// Vercel behind it, so anything marked web-only in index.html (Vercel's
// analytics scripts) is left out.
function stripWebOnly() {
  let native = false;
  return {
    name: 'reborn-web-only',
    configResolved(c) { native = c.mode === 'native'; },
    transformIndexHtml: {
      order: 'pre',
      handler: html => (native ? html.replace(/[ \t]*<!-- web-only:start -->[\s\S]*?<!-- web-only:end -->\n?/g, '') : html),
    },
  };
}

export default defineConfig({
  plugins: [react(), stripWebOnly(), contentSecurityPolicy()],
  // Vercel (and any custom domain) serves this at its own root, so the
  // default stays "/" — unchanged from before. Only the GitHub Pages
  // workflow (via `npm run build:pages`) sets VITE_BASE, since a Pages
  // project site is served at /<repo-name>/ instead of the domain root;
  // without that prefix the built index.html would request /assets/...
  // at the domain root and 404.
  base: process.env.VITE_BASE || '/',
  // Settings starting with these prefixes are baked into the app. NEXT_PUBLIC_
  // is accepted too, so the Supabase values can be pasted into Vercel exactly
  // as Supabase's "Connect" screen shows them. Both prefixes mean "public by
  // design" — never use either for a secret key.
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  // Two pages from one build: REBORN itself, and the Gym Progress app at
  // /gym-progress/. Same site, so both read the same on-device data.
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        progress: resolve(__dirname, 'gym-progress/index.html'),
      },
    },
  },
});
