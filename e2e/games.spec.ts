import type { Locator, Page } from '@playwright/test'
import { checkBooks, expect, go, main, setTurbo, start, table, test, topUp, type RoundRow } from './helpers.ts'

/** Was nach dem Setzen zu tun ist, bis die Runde beendet ist. Sofortspiele brauchen nichts. */
const GAMES: Record<string, { before?: (p: Page) => Promise<void>; step?: (p: Page) => Locator }> = {
  dice: {},
  limbo: {},
  mines: { step: (p) => p.getByRole('button', { name: /^Kachel \d+: Verdeckt/ }).first() },
  plinko: {},
  keno: { before: (p) => p.getByRole('button', { name: 'Zufallsauswahl' }).click() },
  gluecksrad: {},
  muenzwurf: {},
  turm: { step: (p) => p.locator('.turm-etage button:enabled').first() },
  crash: {
    before: async (p) => {
      const auto = p.getByRole('switch', { name: 'Automatischer Ausstieg' })
      if ((await auto.getAttribute('aria-checked')) === 'false') await auto.click()
      await p.getByLabel('Ausstieg bei').fill('1,01')
      await p.getByLabel('Ausstieg bei').blur()
    },
  },
  'schere-stein-papier': { step: (p) => p.getByRole('button', { name: 'Stein', exact: true }) },
  elfmeter: { step: (p) => p.getByLabel('Zonen im Tor').getByRole('button').first() },
  ueberlauf: { step: (p) => p.getByRole('button', { name: /^Füllen/ }) },
  parcours: { step: (p) => p.getByRole('button', { name: /^Weiter/ }) },
  'hoeher-tiefer': { step: (p) => p.getByRole('group', { name: 'Wie fällt die nächste Karte?' }).getByRole('button').first() },
  blackjack: { step: (p) => main(p) },
  roulette: { before: (p) => p.getByRole('button', { name: /^Rot/ }).click() },
  baccarat: { before: (p) => p.getByRole('button', { name: /^Spieler/ }).click() },
  nachtgarten: {},
  tiefsee: {},
  vulkanschmiede: {},
}

const done = async (page: Page, id: string): Promise<number> => (await table<RoundRow>(page, 'rounds')).filter((r) => r.gameId === id && r.status === 'done').length

async function playRound(page: Page, id: string): Promise<void> {
  const game = GAMES[id]!
  const count = await done(page, id)
  await game.before?.(page)
  await expect(main(page)).toBeEnabled()
  await main(page).click()
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(250)
    if ((await done(page, id)) > count) break
    if (!game.step) continue
    // Nach zwei Zügen auszahlen, sonst weiterspielen
    const cash = main(page).filter({ hasText: 'Auszahlen' })
    if (i >= 2 && id !== 'blackjack' && (await cash.count()) > 0 && (await cash.isEnabled())) await cash.click()
    else await game.step(page).click({ timeout: 1500 }).catch(() => undefined)
  }
  expect(await done(page, id), id).toBe(count + 1)
  await expect(page.locator('.ergebnisse li').first(), id).toBeVisible({ timeout: 15_000 })
}

test('Alle 20 Spiele ohne Netz: über die Lobby erreichbar, spielbar, RTP sichtbar, jede Runde nachprüfbar', async ({ page, context }) => {
  test.setTimeout(400_000)
  await start(page)
  await topUp(page, '100000')
  await setTurbo(page)
  await page.getByRole('switch', { name: /Bots bei Crash/ }).click()
  await expect(page.getByText(/Offline bereit/).first()).toBeVisible({ timeout: 30_000 })
  await context.setOffline(true)
  await go(page, '/')
  const links = page.locator('.lobby section').filter({ has: page.getByRole('heading', { name: /^(Slots|Originals)$/ }) }).locator('.kachel > a')
  await expect(links).toHaveCount(20)
  const ids = await links.evaluateAll((all) => all.map((a) => a.getAttribute('href')!.replace('#/spiel/', '')))
  expect([...ids].sort()).toEqual(Object.keys(GAMES).sort())

  for (const id of ids) {
    await go(page, '/')
    await page.locator('.lobby section').last().locator(`..`).locator(`a[href="#/spiel/${id}"]`).last().click()
    await expect(page.locator('.spiel h1')).toBeVisible()
    await expect(page.locator('.spiel .rtp')).toBeVisible()
    await expect(page.locator('.spiel .rtp')).toHaveText(/RTP .*\d\d,\d/)
    await playRound(page, id)
  }
  await checkBooks(page)

  await go(page, '/fairness')
  await page.getByRole('button', { name: 'Seed-Paar wechseln' }).click()
  await expect(page.getByText('Aufgedeckte Seeds (1)')).toBeVisible()
  const rounds = await table<RoundRow>(page, 'rounds')
  expect(new Set(rounds.map((r) => r.gameId)).size).toBe(20)
  for (const round of rounds) {
    await go(page, `/fairness?runde=${round.id}`)
    await expect(page.getByText(`Runde Nr. ${round.id},`)).toBeVisible()
    for (const text of ['Prüfsumme stimmt', 'Multiplikator stimmt', 'Auszahlung stimmt']) await expect(page.getByText(text), round.gameId).toBeVisible()
  }
})

test('Kein waagerechtes Scrollen ab 360 px, Hauptknopf immer im Bild', async ({ page }) => {
  test.setTimeout(200_000)
  await page.setViewportSize({ width: 360, height: 740 })
  await start(page)
  await topUp(page, '9999999')
  const wide = (): Promise<number> => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  for (const route of ['/', '/originals', '/slots', '/wallet', '/mehr', '/verlauf', '/fairness', '/einstellungen', '/profile']) {
    await go(page, route)
    await page.waitForTimeout(150)
    expect(await wide(), route).toBeLessThanOrEqual(0)
  }
  await go(page, '/')
  await page.locator('.kopf-avatar').click()
  await page.getByRole('button', { name: /^Tester/ }).first().click()
  await expect(page.locator('.lobby')).toBeVisible()
  for (const id of Object.keys(GAMES)) {
    await go(page, `/spiel/${id}`)
    await expect(page.locator('.spiel h1')).toBeVisible()
    await expect(main(page)).toBeInViewport({ ratio: 0.95 })
    expect(await wide(), id).toBeLessThanOrEqual(0)
    const auto = page.getByRole('radio', { name: 'Auto' })
    if ((await auto.count()) > 0) {
      await auto.click()
      await expect(main(page)).toBeInViewport({ ratio: 0.95 })
      expect(await wide(), `${id} mit Auto`).toBeLessThanOrEqual(0)
    }
    await page.getByRole('button', { name: 'Regeln und Auszahlungen' }).click()
    expect(await wide(), `${id} mit Regeln`).toBeLessThanOrEqual(0)
    await page.keyboard.press('Escape')
  }
})

test('Tippflächen im Spiel sind mindestens 44 Pixel hoch', async ({ page }, info) => {
  test.skip(info.project.name !== 'iphone', 'nur am Handy')
  await start(page)
  const small: string[] = []
  for (const id of ['dice', 'limbo', 'mines', 'plinko', 'keno', 'gluecksrad', 'muenzwurf', 'schere-stein-papier', 'baccarat', 'nachtgarten']) {
    await go(page, `/spiel/${id}`)
    await expect(page.locator('.spiel h1')).toBeVisible()
    small.push(...(await page.locator('.spiel button').evaluateAll((all, game) => all.map((b) => ({ b, r: b.getBoundingClientRect() })).filter(({ r }) => r.width > 0 && (r.height < 43.5 || r.width < 43.5)).map(({ b, r }) => `${game}: ${b.getAttribute('aria-label') ?? b.textContent} ${r.width.toFixed(0)}×${r.height.toFixed(0)}`), id)))
  }
  expect(small).toEqual([])
})

test('Blackjack: Karten sind in jeder Fenstergröße zu sehen', async ({ page }) => {
  await start(page)
  await go(page, '/spiel/blackjack')
  for (const [width, height] of [[360, 640], [390, 760], [900, 700], [844, 390], [1280, 800]] as const) {
    await page.setViewportSize({ width, height })
    if (await main(page).textContent().then((t) => t?.startsWith('Setzen') ?? false)) await main(page).click()
    const card = page.locator('.bj svg, .bj [class*=karte]').first()
    await expect(card).toBeVisible()
    const box = (await card.boundingBox())!
    expect(box.width, `${width}×${height}`).toBeGreaterThan(24)
    expect(box.height, `${width}×${height}`).toBeGreaterThan(30)
  }
})
