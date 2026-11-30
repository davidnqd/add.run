import fs from 'node:fs';
import yaml from 'js-yaml';
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { yamlModules } from './build/yaml.js';
import { staticPages } from './build/pages.js';
import { VALIDATORS } from './src/lib/tools/schema.js';

const read = (file) => yaml.load(fs.readFileSync(new URL(file, import.meta.url), 'utf8'));
const { pages, sections } = read('./src/routes.yml');
// Cached when the app installs, so they work offline before first use.
const libraries = [...read('./src/libraries.yml'), ...Object.values(VALIDATORS)];

export default defineConfig({
  // Lets other devices on the local network open `npm run preview -- --host` by a .local name.
  preview: { allowedHosts: ['.local'] },
  build: {
    // Nothing inline: the Content Security Policy forbids it.
    modulePreload: { polyfill: false },
    assetsInlineLimit: 0,
  },
  plugins: [
    yamlModules(),
    preact(),
    staticPages(pages, sections),
    VitePWA({
      filename: 'sw.js',
      registerType: 'prompt',
      injectRegister: false,
      includeManifestIcons: false,
      manifest: {
        name: 'add.run',
        short_name: 'add.run',
        description: 'Simple tools that run entirely in your browser.',
        id: '/',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#000000',
        theme_color: '#000000',
        icons: [
          { src: '/assets/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/assets/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/assets/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,gif}'],
        globIgnores: ['sw-cleanup.js'],
        importScripts: ['sw-cleanup.js'],
        navigateFallback: null,
        cleanupOutdatedCaches: true,
        // A query can hold whatever was typed into a tool: match the page without it, never store it.
        ignoreURLParametersMatching: [/.*/],
        additionalManifestEntries: libraries.map(({ src, integrity }) => ({ url: src, revision: null, integrity })),
        runtimeCaching: [{ urlPattern: /^https:\/\/cdnjs\.cloudflare\.com\//, handler: 'CacheFirst', options: { cacheName: 'cdn', cacheableResponse: { statuses: [200] } } }],
      },
    }),
  ],
});
