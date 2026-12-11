import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'icon.svg', '.well-known/assetlinks.json'],
        manifest: {
          id: '/',
          name: 'BARRY FOOT AI - Pronostics & Coupons IA',
          short_name: 'BarryFootAI',
          description: 'BARRY FOOT AI : Pronostics football experts, 5 coupons IA quotidiens de 7 matchs et analyses mathématiques avancées.',
          lang: 'fr',
          dir: 'ltr',
          theme_color: '#0B0E14',
          background_color: '#0B0E14',
          display: 'standalone',
          orientation: 'portrait-primary',
          prefer_related_applications: false,
          categories: ['sports', 'utilities'],
          start_url: '/',
          scope: '/',
          icons: [
            { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
          shortcuts: [
            { name: 'Matchs du Jour', short_name: 'Matchs', description: 'Voir tous les matchs et scores en direct (GMT)', url: '/?tab=all_matches', icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }] },
            { name: '5 Coupons IA', short_name: 'Coupons', description: 'Ouvrir les 5 coupons quotidiens de 7 matchs', url: '/?tab=coupons', icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }] },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          navigateFallback: '/index.html',
          runtimeCaching: [
            { urlPattern: /\/api\/football\/.*/i, handler: 'NetworkFirst', options: { cacheName: 'barry-football-api-cache', networkTimeoutSeconds: 5, expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 }, cacheableResponse: { statuses: [0, 200] } } },
            { urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i, handler: 'CacheFirst', options: { cacheName: 'google-fonts-cache', expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 }, cacheableResponse: { statuses: [0, 200] } } },
            { urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i, handler: 'CacheFirst', options: { cacheName: 'gstatic-fonts-cache', expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 }, cacheableResponse: { statuses: [0, 200] } } },
          ],
        },
        devOptions: { enabled: true, type: 'module' },
      }),
    ],
    resolve: { alias: { '@': path.resolve(import.meta.dirname, '.') } },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
