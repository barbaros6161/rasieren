import { expect, test as base, type Page } from '@playwright/test'

/** Jeder Test scheitert auch an Konsolenfehlern, an verletzter Sicherheitsrichtlinie und an fremden Adressen */
export const test = base.extend<{ watch: void }>({
  watch: [async ({ page, baseURL }, use) => {
    const problems: string[] = []
    const origin = new URL(baseURL!).origin
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.text()} (${m.location().url})`) })
    page.on('pageerror', (e) => problems.push(String(e)))
    page.on('request', (r) => { if (!r.url().startsWith(origin) && !/^(blob|data):/.test(r.url())) problems.push(`Fremde Adresse: ${r.url()}`) })
    await use()
    expect(problems).toEqual([])
  }, { auto: true }],
})
export { expect }

export const main = (page: Page) => page.locator('.hauptknopf').last()

/** Wechselt den Bildschirm ohne Neuladen, wie ein Tipp in der App */
export async function go(page: Page, path: string): Promise<void> {
  await page.evaluate((p) => { location.hash = p }, path)
  await expect.poll(() => page.evaluate(() => location.hash)).toBe(`#${path}`)
}

export async function start(page: Page, name = 'Tester'): Promise<void> {
  await page.goto('./')
  await page.getByLabel('Name', { exact: true }).fill(name)
  await page.getByRole('button', { name: 'Profil anlegen' }).click()
  await expect(page.locator('.lobby')).toBeVisible()
}

type Row = Record<string, unknown>
/** Liest eine Tabelle direkt aus der Datenbank */
export const table = <T = Row>(page: Page, name: string): Promise<T[]> =>
  page.evaluate((store) => new Promise<never>((resolve, reject) => {
    const open = indexedDB.open('rasieren')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const all = db.transaction(store).objectStore(store).getAll()
      all.onsuccess = () => { db.close(); resolve(all.result as never) }
      all.onerror = () => reject(all.error)
    }
  }), name)

export interface ProfileRow { id: string; name: string; balance: number; prunedSum: number; doneRounds: number }
export interface LedgerRow { id: number; profileId: string; type: string; amount: number; balanceAfter: number }
export interface RoundRow { id: number; profileId: string; gameId: string; status: string; stake: number; payout: number }

/** Guthaben, Buchungen und Runden müssen immer zusammenpassen */
export async function checkBooks(page: Page): Promise<void> {
  const profiles = await table<ProfileRow>(page, 'profiles')
  const ledger = await table<LedgerRow>(page, 'ledger')
  for (const p of profiles) {
    const own = ledger.filter((l) => l.profileId === p.id).sort((a, b) => a.id - b.id)
    expect(p.prunedSum + own.reduce((sum, l) => sum + l.amount, 0)).toBe(p.balance)
    expect(own.at(-1)!.balanceAfter).toBe(p.balance)
    expect(Math.min(...own.map((l) => l.balanceAfter))).toBeGreaterThanOrEqual(0)
  }
}

export async function setTurbo(page: Page): Promise<void> {
  await go(page, '/einstellungen')
  const turbo = page.getByRole('switch', { name: /Turbo/ })
  if ((await turbo.getAttribute('aria-checked')) === 'false') await turbo.click()
  await expect(turbo).toHaveAttribute('aria-checked', 'true')
}

export async function topUp(page: Page, amount: string): Promise<void> {
  await go(page, '/wallet')
  await page.getByLabel('Betrag').fill(amount)
  await page.getByRole('button', { name: 'Spielgeld hinzufügen' }).click()
  await expect(page.locator('.meldung').filter({ hasText: 'hinzugefügt' }).first()).toBeVisible()
}
