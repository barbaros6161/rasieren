import { readdir, readFile, stat } from 'node:fs/promises'
import { expect, go, main, start, test } from './helpers.ts'

const files = async (): Promise<string[]> => (await readdir('dist', { recursive: true, withFileTypes: true })).filter((e) => e.isFile()).map((e) => `${e.parentPath}/${e.name}`.replaceAll('\\', '/'))

test('Erster Download bleibt unter 5 MB und alles liegt im Offline-Speicher', async () => {
  let size = 0
  const all = await files()
  for (const f of all) size += (await stat(f)).size
  expect(size).toBeLessThan(5 * 1024 * 1024)
  const worker = await readFile('dist/sw.js', 'utf8')
  for (const f of all) {
    const name = f.replace('dist/', '')
    if (/^(sw|workbox-.*)\.js$|robots\.txt|^licenses\//.test(name)) continue
    expect(worker, name).toContain(name)
  }
  const html = await readFile('dist/index.html', 'utf8')
  expect(html).toContain('noindex')
  expect(html).toContain('Content-Security-Policy')
})

test('Startet ohne Netz neu, und jedes Spiel öffnet sich', async ({ page, context }) => {
  await start(page)
  await go(page, '/einstellungen')
  await expect(page.getByText(/Offline bereit/).first()).toBeVisible({ timeout: 30_000 })
  await page.reload() // erst danach steuert der Service Worker die Seite
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)
  await context.setOffline(true)
  await page.reload()
  await go(page, '/')
  await expect(page.locator('.lobby')).toBeVisible()
  const ids = await page.locator('.lobby .kachel > a').evaluateAll((links) => [...new Set(links.map((a) => a.getAttribute('href')!.slice(1)))])
  expect(ids).toHaveLength(20)
  for (const id of ids) {
    await go(page, id)
    await expect(page.locator('.spiel h1')).toBeVisible()
    await expect(main(page)).toBeVisible()
  }
  await go(page, '/spiel/dice')
  await main(page).click()
  await expect(page.locator('.ergebnisse li')).toHaveCount(1)
})
