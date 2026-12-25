// car-fund/ has no build step of its own — this just carries it into the
// Vite output so it deploys as its own path alongside the Trackrise app,
// on whatever static host serves dist/ (Vercel, GitHub Pages, etc).
import { cpSync } from 'node:fs';

const out = process.argv[2] || 'dist'; // test builds pass their own folder
cpSync('car-fund', `${out}/car-fund`, { recursive: true });
console.log(`Copied car-fund/ -> ${out}/car-fund/`);
