import { readFile } from 'node:fs/promises'
import { checkBooks, expect, go, main, setTurbo, start, table, test, topUp, type LedgerRow, type ProfileRow, type RoundRow } from './helpers.ts'

const balance = 'header .kopf-guthaben'

test('Wallet: beliebiger Betrag ist sofort da und steht in der Buchungsliste', async ({ page }) => {
  await start(page)
  await go(page, '/wallet')
  await page.getByLabel('Betrag').fill('1234,56')
  await page.getByRole('button', { name: 'Spielgeld hinzufügen' }).click()
  await expect(page.locator(balance)).toContainText('2.234,56')
  await expect(page.locator('.buchungen li').first()).toContainText('Aufladung')
  await expect(page.locator('.buchungen li').first()).toContainText('+1.234,56')

  // Punkt als Dezimaltrenner, Mindestbetrag und Schnellwahl
  await page.getByLabel('Betrag').fill('1.5')
  await page.getByRole('button', { name: 'Spielgeld hinzufügen' }).click()
  await expect(page.locator(balance)).toContainText('2.236,06')
  await page.getByLabel('Betrag').fill('0,20')
  await page.getByRole('button', { name: 'Spielgeld hinzufügen' }).click()
  await expect(page.locator(balance)).toContainText('2.237,06')
  await page.getByRole('button', { name: '100.000', exact: true }).click()
  await page.getByRole('button', { name: 'Spielgeld hinzufügen' }).click()
  await expect(page.locator('.guthaben')).toContainText('102.237,06')

  // Sehr hohe Beträge bis zum Höchstguthaben
  await page.getByLabel('Betrag').fill('99999999999999999')
  await page.getByRole('button', { name: 'Spielgeld hinzufügen' }).click()
  await expect.poll(async () => (await table<ProfileRow>(page, 'profiles'))[0]!.balance).toBe(1_000_000_000_000_000)
  await checkBooks(page)

  await page.getByRole('button', { name: 'Aufladung', exact: true }).click()
  await expect(page.locator('.buchungen li')).toHaveCount(5)
  await page.getByRole('button', { name: 'Guthaben zurücksetzen' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Zurücksetzen' }).click()
  await expect(page.locator('.guthaben')).toContainText('1.000,00')
  await checkBooks(page)
})

test('Profile sind getrennt', async ({ page }) => {
  await start(page, 'Anna')
  await go(page, '/spiel/dice')
  await main(page).click()
  await expect(page.locator('.ergebnisse li')).toHaveCount(1)
  await page.locator('.kachel button').first().waitFor({ state: 'detached' })
  await go(page, '/')
  await page.getByRole('button', { name: 'Mines als Favorit' }).first().click()
  const before = (await table<ProfileRow>(page, 'profiles'))[0]!

  await page.locator('.kopf-avatar').click()
  await page.getByRole('button', { name: 'Neues Profil' }).click()
  await page.getByLabel('Name', { exact: true }).fill('anna')
  await page.getByRole('button', { name: 'Profil anlegen' }).click()
  await expect(page.locator('.meldung.error')).toBeVisible() // Name vergeben
  await page.getByLabel('Name', { exact: true }).fill('Ben')
  await page.getByRole('button', { name: 'Profil anlegen' }).click()
  await expect(page.locator(balance)).toContainText('1.000,00')
  await expect(page.getByRole('heading', { name: 'Favoriten' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Zuletzt gespielt' })).toHaveCount(0)
  await go(page, '/verlauf')
  await expect(page.getByRole('heading', { name: 'Keine Runden' })).toBeVisible()
  await topUp(page, '500')
  await go(page, '/spiel/limbo')
  await main(page).click()
  await expect(page.locator('.ergebnisse li')).toHaveCount(1)

  const after = await table<ProfileRow>(page, 'profiles')
  expect(after.find((p) => p.name === 'Anna')!.balance).toBe(before.balance)
  await checkBooks(page)
  await go(page, '/profile')
  await page.getByRole('button', { name: /^Anna/ }).first().click()
  await expect(page.getByRole('heading', { name: 'Favoriten' })).toBeVisible()
})

test('Export, Löschen und Import stellen ein Profil vollständig wieder her', async ({ page }) => {
  await start(page, 'Übertrag')
  await setTurbo(page)
  for (const id of ['dice', 'limbo', 'plinko']) {
    await go(page, `/spiel/${id}`)
    for (let i = 0; i < 4; i++) {
      await expect(main(page)).toBeEnabled()
      await main(page).click()
      await expect(page.locator('.ergebnisse li')).toHaveCount(i + 1)
    }
  }
  // Eine offene Runde muss den Umzug ebenfalls überstehen
  await go(page, '/spiel/mines')
  await main(page).click()
  await expect(page.locator('.ergebnisse li')).toHaveCount(0)
  await expect.poll(async () => (await table<RoundRow>(page, 'rounds')).filter((r) => r.status === 'open').length).toBe(1)

  // Neue IDs sind erlaubt, alles andere muss gleich bleiben
  const strip = (rows: object[]) => rows.map((r) => JSON.stringify(Object.entries({ ...r, id: 0, roundId: 0, seedId: 0, profileId: 0 }).sort())).sort()
  const read = async () => {
    const out: Record<string, string[]> = {}
    for (const t of ['profiles', 'ledger', 'rounds', 'seeds', 'dailyStats', 'streaks']) out[t] = strip(await table(page, t))
    return out
  }
  await go(page, '/einstellungen')
  const wait = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Spielstand sichern' }).click()
  const file = await wait
  expect(file.suggestedFilename()).toMatch(/^rasieren-.+-\d{4}-\d{2}-\d{2}\.json$/)
  const content = await readFile(await file.path(), 'utf8')
  const before = await read()

  await go(page, '/profile')
  await page.getByRole('button', { name: 'Übertrag bearbeiten' }).click()
  await page.getByRole('button', { name: 'Profil löschen' }).click()
  await page.getByLabel(/Gib zum Löschen/).fill('Übertrag')
  await page.getByRole('button', { name: 'Endgültig löschen' }).click()
  await expect(page.getByRole('heading', { name: /Willkommen/ })).toBeVisible()
  for (const t of ['profiles', 'ledger', 'rounds', 'seeds', 'dailyStats', 'streaks']) expect(await table(page, t)).toEqual([])

  // Beschädigte Datei ändert nichts
  const input = page.getByLabel('Spielstand-Datei auswählen')
  await input.setInputFiles({ name: 'kaputt.json', mimeType: 'application/json', buffer: Buffer.from(content.replace(/"balance":\s*\d+/, '"balance":99999999')) })
  await expect(page.locator('.meldung.error')).toBeVisible()
  expect(await table(page, 'profiles')).toEqual([])

  await input.setInputFiles({ name: file.suggestedFilename(), mimeType: 'application/json', buffer: Buffer.from(content) })
  await page.getByRole('dialog').getByRole('button', { name: 'Profil anlegen' }).click()
  await expect(page.locator('.meldung').last()).toContainText('eingespielt')
  const after = await read()
  for (const t of Object.keys(before)) expect(after[t], t).toEqual(before[t])
  await page.getByRole('button', { name: /^Übertrag/ }).first().click()
  await expect(page.locator('.lobby')).toBeVisible()
  await go(page, '/spiel/mines')
  await expect(main(page)).not.toHaveText('Setzen')
  await checkBooks(page)
})

test('1.000 Auto-Bet-Runden im Turbo laufen ohne Hänger und Buchungsfehler', async ({ page, browserName }) => {
  // WebKit unter Windows braucht je Datenbankanfrage einen Zeitgeber-Takt (15 ms), dort dauert der Lauf Minuten
  const slow = browserName === 'webkit' && process.platform === 'win32'
  test.setTimeout(slow ? 1_200_000 : 400_000)
  await start(page)
  await topUp(page, '1000000')
  await setTurbo(page)
  await go(page, '/spiel/dice')
  await page.getByRole('radio', { name: 'Auto' }).click()
  await page.getByLabel('Anzahl der Runden').fill('1000')
  await page.getByLabel('Anzahl der Runden').blur()
  await main(page).click()
  await expect(main(page)).toContainText('Serie stoppen')
  await expect(page.locator('.auto-stand')).toContainText('1000 Runden', { timeout: slow ? 1_100_000 : 380_000 })
  await expect(main(page)).toContainText('Serie starten')
  const rounds = await table<RoundRow>(page, 'rounds')
  const ledger = await table<LedgerRow>(page, 'ledger')
  expect(rounds).toHaveLength(1000)
  expect(rounds.every((r) => r.status === 'done')).toBe(true)
  expect(ledger.filter((l) => l.type === 'stake')).toHaveLength(1000)
  expect(ledger.filter((l) => l.type === 'payout').reduce((s, l) => s + l.amount, 0)).toBe(rounds.reduce((s, r) => s + r.payout, 0))
  await checkBooks(page)
})

test('Auto-Bet: Einsatzänderung, Verlustgrenze und Abbruch beim Verlassen', async ({ page }) => {
  await start(page)
  await topUp(page, '100000')
  await setTurbo(page)
  await go(page, '/spiel/limbo')
  await page.getByLabel('Einsatz', { exact: true }).fill('5')
  await page.getByRole('radio', { name: 'Auto' }).click()
  await page.getByRole('radio', { name: 'Bis Stopp' }).click()
  await page.getByRole('radiogroup', { name: 'Nach Verlust' }).getByRole('radio', { name: 'Ändern' }).click()
  await page.getByLabel('Stopp bei Verlust').fill('100')
  await page.getByLabel('Stopp bei Verlust').blur()
  await main(page).click()
  await go(page, '/')
  await page.waitForTimeout(700)
  const stopped = (await table<RoundRow>(page, 'rounds')).length
  await page.waitForTimeout(700)
  expect((await table<RoundRow>(page, 'rounds')).length).toBe(stopped)
  await go(page, '/spiel/limbo')
  await expect(page.getByLabel('Einsatz', { exact: true })).toHaveValue('5,00')
  await checkBooks(page)
})

test('Tastenkürzel am PC', async ({ page }, info) => {
  test.skip(info.project.name !== 'pc', 'nur am PC')
  await start(page)
  await go(page, '/spiel/dice')
  const stake = page.getByLabel('Einsatz', { exact: true })
  await expect(stake).toHaveValue('10,00')
  await page.keyboard.press('d')
  await expect(stake).toHaveValue('20,00')
  await page.keyboard.press('a')
  await page.keyboard.press('a')
  await expect(stake).toHaveValue('5,00')
  await page.keyboard.press('t')
  await expect(page.getByRole('button', { name: 'Turbo' })).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('m')
  await expect(page.getByRole('button', { name: 'Ton' })).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.press('Space')
  await expect(page.locator('.ergebnisse li')).toHaveCount(1)
  // Im Eingabefeld sind die Kürzel aus
  await stake.focus()
  await page.keyboard.press('t')
  await expect(page.getByRole('button', { name: 'Turbo' })).toHaveAttribute('aria-pressed', 'true')
  await stake.blur()
  await page.getByRole('button', { name: 'Regeln und Auszahlungen' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await go(page, '/einstellungen')
  await page.getByRole('switch', { name: /Tastenkürzel/ }).click()
  await go(page, '/spiel/dice')
  await page.keyboard.press('Space')
  await page.waitForTimeout(400)
  expect(await table(page, 'rounds')).toHaveLength(1)
})

test('Doppeltes Tippen bucht nur einen Einsatz, offene Runden überstehen Neuladen', async ({ page }) => {
  await start(page)
  await go(page, '/spiel/turm')
  await main(page).dblclick()
  await expect.poll(async () => (await table(page, 'rounds')).length).toBe(1)
  await page.reload()
  await page.waitForTimeout(400)
  await expect(page.locator('.spiel')).toBeVisible()
  expect((await table<LedgerRow>(page, 'ledger')).filter((l) => l.type === 'stake')).toHaveLength(1)
  await expect(main(page)).not.toHaveText('Setzen')
  await go(page, '/fairness')
  await expect(page.getByRole('button', { name: 'Seed-Paar wechseln' })).toBeDisabled()
  await expect(page.getByRole('link', { name: 'Turm' })).toBeVisible()
})
