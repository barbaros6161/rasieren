/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import pkg from './package.json' with { type: 'json' }

/** Strenge Richtlinie nur im fertigen Build: der Entwicklungsserver braucht Inline-Styles. */
function contentSecurityPolicy(): Plugin {
  return {
    name: 'csp-meta',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: {
          'http-equiv': 'Content-Security-Policy',
          content: "default-src 'self'; object-src 'none'; base-uri 'self'",
        },
        injectTo: 'head-prepend',
      },
    ],
  }
}

export default defineConfig({
  base: '/rasieren/',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: { assetsInlineLimit: 0, target: 'es2022' },
  plugins: [
    react(),
    contentSecurityPolicy(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/*.png', 'favicon.svg'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        cleanupOutdatedCaches: true,
        navigateFallback: '/rasieren/index.html',
      },
      manifest: {
        id: '/rasieren/',
        name: 'rasieren',
        short_name: 'rasieren',
        description: 'Privates Casino mit Spielgeld. Läuft komplett offline.',
        lang: 'de',
        dir: 'ltr',
        start_url: '/rasieren/',
        scope: '/rasieren/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#0B0E12',
        theme_color: '#0B0E12',
        categories: ['games', 'entertainment'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    testTimeout: 60_000,
  },
})
