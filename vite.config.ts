import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages serves the repo at /<repo-name>/. Override with BASE_PATH if you rename the repo.
const base = process.env.BASE_PATH ?? '/closet/'

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Closet',
        short_name: 'Closet',
        description: 'Your closet, outfits and ideas — offline, on your phone.',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#f4f4f2',
        background_color: '#f4f4f2',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        // Optional background removal (library + ONNX runtime) is large: not precached,
        // cached at runtime the first time it's used instead.
        globIgnores: ['**/bgremoval.lib-*', '**/ort*'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes('/assets/ort') || url.pathname.includes('/assets/bgremoval.lib-'),
            handler: 'CacheFirst',
            options: { cacheName: 'bg-removal-runtime', expiration: { maxEntries: 20 } },
          },
          {
            urlPattern: ({ url }) => url.hostname === 'staticimgly.com',
            handler: 'CacheFirst',
            options: {
              cacheName: 'bg-removal-model',
              expiration: { maxEntries: 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: 'index.html',
      },
    }),
  ],
})
