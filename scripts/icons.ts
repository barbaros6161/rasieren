/** Erzeugt Favicon und App-Symbole aus dem eigenen Logo. Aufruf: node scripts/icons.ts */
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const LOGO = `
  <defs><linearGradient id="k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7d8e9d"/><stop offset=".45" stop-color="#dfe9f1"/><stop offset=".7" stop-color="#7fd4f5"/><stop offset="1" stop-color="#c9f0ff"/></linearGradient></defs>
  <path d="M12 21c0-3 2.200-5 5-5s5.200 2 5.200 5l1.300 31c.1 3-2.200 5.500-5.800 5.500S11.600 55 11.800 52z" fill="#5b6a78"/>
  <path d="M14.800 26c.2 8 .2 16-.2 25" stroke="#8b9aa8" stroke-width="2" stroke-linecap="round" fill="none"/>
  <path d="M17 13.500C24 9 38 6.500 56 8l2.500 3.500L55 27c-11-.5-20 .2-28 3.500-4.500-.8-8.500-4-10-9.500z" fill="url(#k)"/>
  <path d="M55 27c-11-.5-20 .2-28 3.500" stroke="#fff" stroke-width="1.400" fill="none" opacity=".9"/>
  <circle cx="17.500" cy="21" r="3.300" fill="#0b0e12" stroke="#a9b7c4" stroke-width="1.600"/>`

/** scale: Anteil des Logos an der Kachel. Maskierbare Symbole brauchen mehr Rand. */
const icon = (scale: number): string => {
  const size = 64 / scale
  const pad = (size - 64) / 2
  // Das Logo sitzt optisch etwas links oben, deshalb leicht verschoben
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${size} ${size}"><rect x="${-pad}" y="${-pad}" width="${size}" height="${size}" fill="#141a21"/><path d="M${64 + pad} ${-pad}v${size * 0.34}l${-size * 0.34} ${-size * 0.34}z" fill="#1d2832"/><g transform="translate(-3 0)">${LOGO}</g></svg>`
}

mkdirSync('public/icons', { recursive: true })
writeFileSync('public/favicon.svg', icon(0.86))
const browser = await chromium.launch()
const page = await browser.newPage()
for (const [name, size, scale] of [['icon-180', 180, 0.72], ['icon-192', 192, 0.72], ['icon-512', 512, 0.72], ['icon-maskable-512', 512, 0.56]] as const) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${icon(scale)}`)
  await page.screenshot({ path: `public/icons/${name}.png` })
}
await browser.close()
