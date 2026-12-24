import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Pages have real nested addresses (/jumps/lutz/), so assets need an absolute base.
// The deploy passes the site's path: '/edgework/' on the GitHub project site, '/' on a custom domain.
const base = process.env.BASE_PATH || '/';

export default defineConfig(({ isSsrBuild }) => ({
  base,
  plugins: [
    react(),
    // The server bundle is only used to pre-render pages; it needs no service worker.
    !isSsrBuild && VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Edgework: figure skating glossary',
        short_name: 'Edgework',
        description: 'Figure skating jumps, spins, turns and steps with ISU base values and GOE.',
        theme_color: '#0A6AB0',
        background_color: '#F3F7FB',
        display: 'standalone',
        start_url: './',
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // The PDF reader is only needed to import a score sheet: fetched on first use, then cached.
        // The same goes for the 3D skater on the jump pages.
        globIgnores: ['**/assets/pdf-*.js', '**/assets/pdf.worker*', '**/assets/skater3d-*', '**/assets/s3d-*', '**/assets/cloth.worker-*'],
        cleanupOutdatedCaches: true,
        // Every address opens the app shell offline, except files meant for crawlers.
        navigateFallbackDenylist: [/\.(xml|txt)$/],
        clientsClaim: true,
        skipWaiting: true,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /\/assets\/pdf[.-]/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'pdf-reader', expiration: { maxEntries: 6 } }
          },
          {
            urlPattern: ({ url }) => /\/assets\/(skater3d|s3d|cloth\.worker)-/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'skater-3d', expiration: { maxEntries: 40 } }
          },
          {
            // The competition library: always the latest when online (new timings and sheets show at once),
            // the cached copy offline or when the network is slow.
            urlPattern: ({ url }) => /\/library\/[\w-]+\.json$/.test(url.pathname),
            handler: 'NetworkFirst',
            options: { cacheName: 'library', networkTimeoutSeconds: 4, expiration: { maxEntries: 20 } }
          },
          {
            urlPattern: ({ url }) => url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com',
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'google-fonts' }
          }
        ]
      }
    })
  ],
  test: { environment: 'node' }
}));
