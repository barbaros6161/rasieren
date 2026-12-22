import { checkBooks, expect, go, main, start, table, test, type RoundRow } from './helpers.ts'

const auto = async (page: import('@playwright/test').Page, at: string): Promise<void> => {
  await go(page, '/spiel/crash')
  await page.getByRole('switch', { name: 'Automatischer Ausstieg' }).click()
  await page.getByLabel('Ausstieg bei').fill(at)
  await page.getByLabel('Ausstieg bei').blur()
}
const noBots = async (page: import('@playwright/test').Page): Promise<void> => {
  await go(page, '/einstellungen')
  await page.getByRole('switch', { name: /Bots bei Crash/ }).click()
}

test('Crash: eine gescheiterte Abrechnung wird nachgeholt', async ({ page }) => {
  await start(page)
  await noBots(page)
  await auto(page, '1,20')
  await main(page).click()
  await expect.poll(async () => (await table<RoundRow>(page, 'rounds')).length).toBe(1)
  // Der nächste Schreibzugriff scheitert, wie es nach einer Rückkehr aus dem Hintergrund vorkommen kann
  await page.evaluate(() => {
    const original = IDBDatabase.prototype.transaction
    IDBDatabase.prototype.transaction = function (this: IDBDatabase, ...args: Parameters<IDBDatabase['transaction']>) {
      if (args[1] === 'readwrite') {
        IDBDatabase.prototype.transaction = original
        throw new DOMException('Künstlicher Fehler', 'InvalidStateError')
      }
      return original.apply(this, args)
    } as IDBDatabase['transaction']
  })
  await expect.poll(async () => (await table<RoundRow>(page, 'rounds'))[0]!.status, { timeout: 30_000 }).toBe('done')
  await expect(main(page)).toHaveText('Setzen', { timeout: 60_000 })
  await expect(page.locator('.ergebnisse li').first()).toBeVisible()
  await checkBooks(page)
})

test('Crash: Ersetzen des Profils bei offener Runde führt nicht in eine Fehlerschleife', async ({ page }) => {
  await start(page)
  await noBots(page)
  const wait = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Spielstand sichern' }).click()
  const file = await (await wait).path()
  await auto(page, '1,70')
  await main(page).click()
  await expect.poll(async () => (await table<RoundRow>(page, 'rounds')).length).toBe(1)
  await go(page, '/einstellungen')
  await page.getByLabel('Spielstand-Datei auswählen').setInputFiles(file)
  await page.getByRole('dialog').getByRole('button', { name: /ersetzen/ }).click()
  await expect(page.locator('.meldung').last()).toContainText('eingespielt')
  expect(await table(page, 'rounds')).toHaveLength(0)
  await go(page, '/spiel/crash')
  await expect(main(page)).toHaveText('Setzen')
  await page.waitForTimeout(3000)
  await expect(page.locator('.meldung.error')).toHaveCount(0)
  await main(page).click()
  await expect.poll(async () => (await table<RoundRow>(page, 'rounds')).length).toBe(1)
  await checkBooks(page)
})

test('Crash: Doppeltippen setzt nur einmal und steigt nicht sofort aus', async ({ page }) => {
  await start(page)
  await noBots(page)
  await go(page, '/spiel/crash')
  await main(page).click()
  await page.waitForTimeout(150)
  await main(page).click({ force: true })
  await page.waitForTimeout(100)
  const rounds = await table<RoundRow>(page, 'rounds')
  expect(rounds).toHaveLength(1)
  expect(rounds[0]!.payout).toBe(0)
})
