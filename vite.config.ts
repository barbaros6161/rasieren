/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import pkg from './package.json' with { type: 'json' }
import { BRAND } from './src/config/brand.ts'

/** Stellt die Farben aus brand.ts als CSS-Variablen bereit, ohne dass beim Start etwas aufblitzt */
function brandColors(): Plugin {
  const id = 'virtual:farben.css'
  return {
    name: 'farben',
    resolveId: (source) => (source === id ? `\0${id}` : undefined),
    load: (source) => (source === `\0${id}` ? `:root{${Object.entries(BRAND.colors).map(([name, value]) => `--${name}:${value}`).join(';')}}` : undefined),
    transformIndexHtml: (html) => html.replace('%GRUND%', BRAND.colors.grund),
  }
}

/** Alles, was im fertigen Build steckt. Die Lizenzen verlangen, dass ihr Text jeder Kopie beiliegt. */
const SHIPPED = ['react', 'react-dom', 'scheduler', 'zustand', 'idb', '@noble/hashes', 'vite-plugin-pwa', 'workbox-core', 'workbox-precaching', 'workbox-routing', 'workbox-strategies', 'workbox-window']
function libraryLicenses(): Plugin {
  const read = (name: string, file: string): string => readFileSync(new URL(`./node_modules/${name}/${file}`, import.meta.url), 'utf8')
  return {
    name: 'lizenzen',
    apply: 'build',
    generateBundle() {
      const parts = SHIPPED.map((name) => `${name} ${(JSON.parse(read(name, 'package.json')) as { version: string }).version}\n\n${read(name, 'LICENSE').trim()}\n`)
      this.emitFile({ type: 'asset', fileName: 'licenses/bibliotheken.txt', source: `Lizenzen der verwendeten Bibliotheken\n\n${parts.join(`\n${'-'.repeat(72)}\n\n`)}` })
    },
  }
}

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
    brandColors(),
    libraryLicenses(),
    contentSecurityPolicy(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/*.png', 'favicon.svg'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}', 'licenses/*.txt'],
        // Übernimmt schon die erste Sitzung, sonst fehlen dort ohne Netz alle nachgeladenen Spiele
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        navigateFallback: '/rasieren/index.html',
      },
      manifest: {
        id: '/rasieren/',
        name: BRAND.name,
        short_name: BRAND.name,
        description: 'Privates Casino mit Spielgeld. Läuft komplett offline.',
        lang: 'de',
        dir: 'ltr',
        start_url: '/rasieren/',
        scope: '/rasieren/',
        display: 'standalone',
        orientation: 'any',
        background_color: BRAND.colors.grund,
        theme_color: BRAND.colors.grund,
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
