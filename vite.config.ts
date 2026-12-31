import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// Relative base so the app works both at a domain root and under a
// GitHub Pages project subpath (e.g. /paperless-pdf/). Routing uses
// HashRouter, which keeps deep links working under any base.
export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    {
      // The dev server injects an inline React Refresh preamble, which the CSP
      // in index.html blocks. Production builds keep the policy.
      name: 'dev-only-skip-csp-meta',
      apply: 'serve',
      transformIndexHtml: (html) =>
        html.replace(/<meta\s+http-equiv="Content-Security-Policy"[\s\S]*?\/>/, ''),
    },
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['favicon.svg', 'icon.svg'],
      manifest: {
        name: 'paperless-pdf: private PDF tools',
        short_name: 'paperless-pdf',
        description:
          'A fully client-side, privacy-first PDF toolkit. No file ever leaves your browser.',
        theme_color: '#f3f6f6',
        background_color: '#f3f6f6',
        display: 'standalone',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Precache the app shell, the OCR engine and data, and the pdf.js fonts and
        // decoders, so every tool works offline after the first load.
        globPatterns: ['**/*.{js,mjs,css,html,svg,gz,woff2,bcmap,pfb,ttf,wasm,icc}'],
        // The largest tesseract core is ~4MB; raise the per-file cache limit.
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
    }),
  ],
  worker: {
    format: 'es',
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    css: true,
    // Unit tests live in src/; Playwright owns tests/e2e (which use *.spec.ts too).
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
  },
});
