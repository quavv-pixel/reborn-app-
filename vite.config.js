import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  plugins: [react()],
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
