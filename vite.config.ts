/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // 'prompt' so an update never reloads the page while someone is typing; the user taps the toast.
      registerType: 'prompt',
      includeAssets: ['icons/favicon.svg', 'icons/apple-touch-icon.png'],
      workbox: {
        // Indic font files are not precached; they are cached the first time Indic typing is turned on.
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        // Rarely used heavy chunks (PDF export, QR scan) are cached on first use, not at install.
        globIgnores: ['**/splash/**', '**/ocr/**', '**/jspdf*.js', '**/html2canvas*.js', '**/index.es-*.js', '**/jsQR*.js'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /\/assets\/(jspdf|html2canvas|index\.es|jsQR)/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'heavy-chunks', expiration: { maxEntries: 8, maxAgeSeconds: 60 * 60 * 24 * 90 } },
          },
          {
            // OCR engine and data: fetched the first time a photo is scanned, then kept for offline use.
            urlPattern: ({ url }) => url.pathname.startsWith('/ocr/'),
            handler: 'CacheFirst',
            options: { cacheName: 'ocr', expiration: { maxEntries: 8, maxAgeSeconds: 60 * 60 * 24 * 365 }, cacheableResponse: { statuses: [0, 200] } },
          },
          {
            urlPattern: ({ request }) => request.destination === 'font' || request.destination === 'image',
            handler: 'CacheFirst',
            options: { cacheName: 'static-media', expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 365 } },
          },
        ],
      },
      manifest: {
        name: 'A1Notes',
        short_name: 'A1Notes',
        description: 'Your brain, on sticky notes. Offline-first notes.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#fffbea',
        theme_color: '#fffbea',
        lang: 'en-IN',
        categories: ['productivity', 'utilities'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'New note', url: '/?new=1', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
          { name: 'Today', url: '/today', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
          { name: 'Expense', url: '/?new=expense', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
          { name: 'Journal', url: '/?new=journal', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
          { name: 'Voice note', url: '/?new=voice', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
          { name: 'Add birthday', url: '/?new=birthday', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
        ],
        share_target: { action: '/', method: 'GET', params: { title: 'title', text: 'text', url: 'url' } },
      } as never,
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
  },
});
