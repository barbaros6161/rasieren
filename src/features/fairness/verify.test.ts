import 'fake-indexeddb/auto'
import { beforeAll, describe, expect, it } from 'vitest'
import type { GameEngine, GameId } from '../../core/engine/types.ts'
import { LEVELS } from '../../core/engine/levels.ts'
import { actOnRound, createProfile, getSeed, listRounds, placeBet, PlayError, rotateSeed, topUp } from '../../core/rounds/service.ts'
import { toInput } from '../../core/money/money.ts'
import { fromFields, toFields } from '../../games/describe.ts'
import { ENGINES } from '../../games/engines.ts'
import { ROULETTE_BETS } from '../../games/roulette/engine.ts'
import { GAMES } from '../../games/registry.tsx'
import { verify } from './Fairness.tsx'

type Any = GameEngine<unknown, unknown, unknown>
const int = (n: number): number => Math.floor(Math.random() * n)
const pick = <T,>(list: readonly T[]): T => list[int(list.length)]!
const level = () => ({ level: pick(LEVELS) })
const cash = { type: 'cashout' }

/** Zufällige, erlaubte Optionen und Aktionen je Spiel */
const PLAY: Record<GameId, { options: () => unknown; act?: () => unknown }> = {
  dice: { options: () => ({ chance: 1 + int(9800), direction: pick(['under', 'over']) }) },
  limbo: { options: () => ({ target: 101 + int(2000) }) },
  mines: { options: () => ({ mines: 1 + int(24) }), act: () => pick([cash, { type: 'open', index: int(25) }, { type: 'open', index: int(25) }]) },
  plinko: { options: () => ({ rows: pick([8, 12, 16]), risk: pick(LEVELS) }) },
  keno: { options: () => ({ picks: [...new Set(Array.from({ length: 1 + int(10) }, () => 1 + int(40)))], risk: pick(['leicht', 'mittel', 'schwer']) }) },
  gluecksrad: { options: () => ({ risk: pick(['leicht', 'mittel', 'schwer']), segments: pick([10, 20, 30, 50]) }) },
  muenzwurf: { options: () => { const count = 1 + int(10); return { count, side: pick(['klinge', 'griff']), min: Math.max(1, Math.ceil(count / 2)) } } },
  turm: { options: level, act: () => pick([cash, { type: 'pick', field: int(4) }, { type: 'pick', field: int(2) }]) },
  crash: { options: () => ({ auto: pick([null, 101 + int(300)]) }), act: () => pick([{ type: 'settle' }, { type: 'cashout', at: 101 + int(200) }]) },
  'schere-stein-papier': { options: () => ({}), act: () => pick([cash, { type: 'throw', hand: int(3) }, { type: 'throw', hand: int(3) }]) },
  elfmeter: { options: level, act: () => pick([cash, { type: 'shoot', zone: int(5) }, { type: 'shoot', zone: int(5) }]) },
  ueberlauf: { options: level, act: () => pick([cash, { type: 'fill' }, { type: 'fill' }]) },
  parcours: { options: level, act: () => pick([cash, { type: 'step' }, { type: 'step' }, { type: 'step' }]) },
  'hoeher-tiefer': { options: () => ({}), act: () => pick([cash, { type: 'skip' }, { type: 'guess', side: 'a' }, { type: 'guess', side: 'b' }]) },
  blackjack: {
    options: () => ({ seats: Array.from({ length: 1 + int(5) }, () => 100 + int(5000)) }),
    act: () => pick([{ type: 'hit' }, { type: 'stand' }, { type: 'double' }, { type: 'split' }, { type: 'insurance', take: true }, { type: 'insurance', take: false }]),
  },
  roulette: { options: () => ({ bets: { rot: 100, ...Object.fromEntries(Array.from({ length: 6 }, () => [pick([...ROULETTE_BETS.keys()]), 10 + int(900)])) } }) },
  baccarat: { options: () => ({ bets: { [pick(['spieler', 'bank', 'gleich'])]: 100 + int(900), gleich: 100 + int(90) } }) },
  nachtgarten: { options: () => ({}) },
  tiefsee: { options: () => ({}) },
  vulkanschmiede: { options: () => ({}) },
}

describe('Prüfseite', () => {
  let profileId = ''
  beforeAll(async () => {
    profileId = (await createProfile('Prüfer', 0)).id
    await topUp(profileId, 1_000_000_000_00)
    for (const { id } of GAMES) {
      const engine = ENGINES[id] as unknown as Any
      for (let i = 0; i < 25; i++) {
        let current = await placeBet(profileId, engine, PLAY[id].options(), 100 + int(5000), { startedAt: 1 })
        while (!current.finished) {
          try {
            current = await actOnRound(engine, current.round.id!, PLAY[id].act!())
          } catch (error) {
            if (!(error instanceof PlayError)) throw error // unerlaubte Zufallsaktion: nächste versuchen
          }
        }
      }
    }
    await rotateSeed(profileId, 'zweiter Seed')
  })

  it.each(GAMES.map((g) => [g.name, g.id] as const))('%s: jede Runde wird allein aus den Eingabefeldern bestätigt', async (_name, id) => {
    const rounds = await listRounds(profileId, { gameId: id }, 100)
    expect(rounds).toHaveLength(25)
    for (const round of rounds) {
      const seed = (await getSeed(round.seedId))!
      expect(seed.revealedAt).toBeDefined()
      const fields = toFields(id, round.options)
      expect(fromFields(id, fields)).toEqual(round.options)
      const form = { gameId: id, serverSeed: seed.serverSeed, clientSeed: seed.clientSeed, nonce: String(round.nonce), stake: toInput(round.baseStake), hash: seed.serverHash, fields }
      const result = verify(form, round)
      if (typeof result === 'string') throw new Error(result)
      expect(result.hash).toBe(result.expected)
      expect(result.compare).toHaveLength(2)
      expect(result.compare.every((c) => c.ok)).toBe(true)
      // Ohne gespeicherte Runde: Ergebnis der Ziehung, bei Spielen mit Aktionen die gezogene Folge
      const plain = verify(form, null)
      if (typeof plain === 'string') throw new Error(plain)
      expect(plain.lines.length).toBeGreaterThan(0)
    }
  })

  it('meldet ungültige Eingaben und falsche Seeds', () => {
    const form = { gameId: 'dice' as const, serverSeed: 'x', clientSeed: 'y', nonce: '0', stake: '10', hash: '', fields: { chance: '50', direction: 'under' } }
    expect(typeof verify({ ...form, serverSeed: '' }, null)).toBe('string')
    expect(typeof verify({ ...form, clientSeed: 'a:b' }, null)).toBe('string')
    expect(typeof verify({ ...form, nonce: '-1' }, null)).toBe('string')
    expect(typeof verify({ ...form, fields: { chance: '99', direction: 'under' } }, null)).toBe('string')
    const wrong = verify({ ...form, hash: 'ab'.repeat(32) }, null)
    expect(typeof wrong !== 'string' && wrong.hash === wrong.expected).toBe(false)
  })
})
