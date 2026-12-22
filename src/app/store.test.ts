import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { diceEngine } from '../games/dice/engine.ts'
import { createProfile, placeBet } from '../core/rounds/service.ts'
import { activateProfile, announce, refreshProfiles, syncProfile, useApp } from './store.ts'

it('übernimmt beim Aktivieren immer den gespeicherten Stand', async () => {
  const old = await createProfile('Mia', 0)
  await refreshProfiles()
  await activateProfile(old)
  // Abrechnung im Hintergrund, während die Profilauswahl noch das alte Objekt zeigt
  const { profile } = await placeBet(old.id, diceEngine, { chance: 1, direction: 'under' }, 1_000)
  await activateProfile(old)
  expect(useApp.getState().profile!.balance).toBe(profile.balance)
  expect(useApp.getState().profiles[0]!.balance).toBe(profile.balance)
})

it('hält auch die Karte in der Profilauswahl aktuell', async () => {
  const { profile } = useApp.getState()
  syncProfile({ ...profile!, balance: 5 })
  expect(useApp.getState().profiles.find((p) => p.id === profile!.id)!.balance).toBe(5)
})

it('gibt gleichlautenden Ansagen eine neue Kennung', () => {
  announce('Verloren')
  const first = useApp.getState().announcement.id
  announce('Verloren')
  expect(useApp.getState().announcement.id).not.toBe(first)
})
