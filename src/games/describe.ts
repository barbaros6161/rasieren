import { cardName, drawCard, newShoe, type Card } from '../core/engine/cards.ts'
import { LEVEL_LABEL, LEVELS, type Level } from '../core/engine/levels.ts'
import type { GameId } from '../core/engine/types.ts'
import { FairStream, limboHundredths } from '../core/fairness/stream.ts'
import { formatAmount, formatMult, parseDecimal, toInput } from '../core/money/money.ts'
import { BACCARAT_BETS, BACCARAT_LABEL, handTotal, type BaccaratOptions, type BaccaratState } from './baccarat/engine.ts'
import { total, type BlackjackOptions, type BlackjackState } from './blackjack/engine.ts'
import type { CoinsOptions, CoinsState } from './coins/engine.ts'
import type { CrashOptions, CrashState } from './crash/engine.ts'
import type { DiceOptions, DiceState } from './dice/engine.ts'
import type { HiloState } from './hilo/engine.ts'
import type { KenoOptions, KenoState } from './keno/engine.ts'
import type { LimboOptions, LimboState } from './limbo/engine.ts'
import type { MinesOptions, MinesState } from './mines/engine.ts'
import type { OverflowOptions, OverflowState } from './overflow/engine.ts'
import { PARCOURS_TRAPS, PLATFORMS, type ParcoursOptions, type ParcoursState } from './parcours/engine.ts'
import { PENALTY_COVERED, PENALTY_SHOTS, PENALTY_ZONES, type PenaltyOptions, type PenaltyState } from './penalty/engine.ts'
import type { PlinkoOptions, PlinkoState } from './plinko/engine.ts'
import { colorOf, ROULETTE_BETS, type RouletteOptions, type RouletteState } from './roulette/engine.ts'
import { HAND_LABEL, type RpsState } from './rps/engine.ts'
import { S1_SYMBOLS } from './slot-nachtgarten/config.ts'
import type { GardenState } from './slot-nachtgarten/engine.ts'
import { S2_SYMBOLS } from './slot-tiefsee/config.ts'
import type { SeaState } from './slot-tiefsee/engine.ts'
import { S3_SYMBOLS } from './slot-vulkanschmiede/config.ts'
import type { ForgeState } from './slot-vulkanschmiede/engine.ts'
import { TOWER_FLOORS, TOWER_RULES, towerIsSafe, type TowerOptions, type TowerState } from './tower/engine.ts'
import type { WheelOptions, WheelState } from './wheel/engine.ts'

export type Line = [label: string, value: string]
const TWO = (hundredths: number): string => formatMult(hundredths * 100)
const cards = (list: readonly Card[]): string => list.map(cardName).join(', ')
const COLOR = { null: 'Grün', rot: 'Rot', schwarz: 'Schwarz' }
const SIDE = { klinge: 'Klinge', griff: 'Griff' }
const COLUMN_NAMES = (grid: readonly number[], names: readonly string[]): string =>
  Array.from({ length: grid.length / 3 }, (_, r) => grid.slice(r * 3, r * 3 + 3).map((s) => names[s]).join(', ')).join(' | ')

/** Lesbare Fassung der Spieloptionen */
export function describeOptions(id: GameId, options: unknown): Line[] {
  switch (id) {
    case 'dice': {
      const o = options as DiceOptions
      return [['Gewinnchance', `${toInput(o.chance)} %`], ['Richtung', o.direction === 'under' ? 'Darunter' : 'Darüber']]
    }
    case 'limbo': return [['Ziel', TWO((options as LimboOptions).target)]]
    case 'mines': return [['Minen', String((options as MinesOptions).mines)]]
    case 'plinko': {
      const o = options as PlinkoOptions
      return [['Reihen', String(o.rows)], ['Risiko', LEVEL_LABEL[o.risk]]]
    }
    case 'keno': {
      const o = options as KenoOptions
      return [['Auswahl', [...o.picks].sort((a, b) => a - b).join(', ')], ['Risiko', LEVEL_LABEL[o.risk]]]
    }
    case 'gluecksrad': {
      const o = options as WheelOptions
      return [['Segmente', String(o.segments)], ['Risiko', LEVEL_LABEL[o.risk]]]
    }
    case 'muenzwurf': {
      const o = options as CoinsOptions
      return [['Münzen', String(o.count)], ['Seite', SIDE[o.side]], ['Mindestens', String(o.min)]]
    }
    case 'turm': case 'elfmeter': case 'ueberlauf': case 'parcours': return [['Stufe', LEVEL_LABEL[(options as { level: Level }).level]]]
    case 'crash': {
      const auto = (options as CrashOptions).auto
      return [['Automatischer Ausstieg', auto === null ? 'Aus' : TWO(auto)]]
    }
    case 'blackjack': return [['Plätze', (options as BlackjackOptions).seats.map(formatAmount).join(' · ')]]
    case 'roulette': return Object.entries((options as RouletteOptions).bets).map(([k, v]): Line => [ROULETTE_BETS.get(k)?.label ?? k, formatAmount(v)])
    case 'baccarat': return BACCARAT_BETS.flatMap((b): Line[] => {
      const v = (options as BaccaratOptions).bets[b]
      return v ? [[BACCARAT_LABEL[b], formatAmount(v)]] : []
    })
    default: return []
  }
}

/** Lesbare Fassung einer gespielten Runde, berechnet aus dem Zustand */
export function describeState(id: GameId, state: unknown): Line[] {
  switch (id) {
    case 'dice': return [['Gezogen', toInput((state as DiceState).roll)]]
    case 'limbo': return [['Ergebnis', TWO((state as LimboState).result)]]
    case 'mines': {
      const s = state as MinesState
      const list = (l: readonly number[]): string => (l.length ? l.map((i) => i + 1).join(', ') : 'keine')
      return [['Aufgedeckt', list(s.opened)], ['Minen auf Kachel', list([...s.positions].sort((a, b) => a - b))]]
    }
    case 'plinko': {
      const s = state as PlinkoState
      return [['Weg', s.path.map((p) => (p ? 'R' : 'L')).join(' ')], ['Fach', `${s.slot + 1} von ${s.path.length + 1}`]]
    }
    case 'keno': {
      const s = state as KenoState
      return [['Gezogen', s.drawn.join(', ')], ['Treffer', s.hits.length ? `${s.hits.length} (${s.hits.join(', ')})` : '0']]
    }
    case 'gluecksrad': return [['Segment', String((state as WheelState).index + 1)]]
    case 'muenzwurf': {
      const s = state as CoinsState
      return [['Münzen', s.coins.map((c) => SIDE[c]).join(', ')], ['Passend', String(s.matches)]]
    }
    case 'turm': {
      const s = state as TowerState
      return [
        ['Gewählt', s.picks.map((p) => p + 1).join(', ') || 'nichts'],
        ['Etagen geschafft', String(s.picks.length - (s.status === 'lost' ? 1 : 0))],
        [s.level === 'extrem' ? 'Sicheres Feld je Etage' : 'Falle je Etage', s.marks.map((m) => m + 1).join(', ')],
      ]
    }
    case 'crash': {
      const s = state as CrashState
      return [['Ausstieg', s.exit === null ? 'keiner' : TWO(s.exit)], ['Abbruchpunkt', TWO(s.crashAt)]]
    }
    case 'schere-stein-papier': {
      const s = state as RpsState
      return [['Siege', String(s.wins)], ['Verlauf', s.duels.map((d) => `${HAND_LABEL[d.mine]} gegen ${HAND_LABEL[d.theirs]}`).join(', ') || 'keiner']]
    }
    case 'elfmeter': {
      const s = state as PenaltyState
      return [['Tore', String(s.shots.filter((x) => x.goal).length)], ['Schüsse', s.shots.map((x) => `Zone ${x.zone + 1} (gedeckt ${x.covered.map((c) => c + 1).join(', ')})`).join(', ') || 'keine']]
    }
    case 'ueberlauf': {
      const s = state as OverflowState
      return [['Füllungen gehalten', String(s.fills)], ['Ende', s.status === 'lost' ? 'Übergelaufen' : 'Ausgezahlt']]
    }
    case 'parcours': {
      const s = state as ParcoursState
      return [['Schritte', String(s.steps)], ['Fallen auf Plattform', [...s.traps].sort((a, b) => a - b).map((t) => t + 1).join(', ')]]
    }
    case 'hoeher-tiefer': {
      const s = state as HiloState
      return [['Richtig getippt', String(s.hits)], ['Karten', cards(s.steps.map((x) => x.card))]]
    }
    case 'blackjack': {
      const s = state as BlackjackState
      const result = { blackjack: 'Blackjack', win: 'gewonnen', push: 'unentschieden', loss: 'verloren', bust: 'überkauft' }
      return [
        ['Dealer', `${cards(s.dealer)} (${total(s.dealer).value})`],
        ...s.seats.flatMap((seat, i): Line[] => [
          ...seat.hands.map((h, j): Line => [
            `Platz ${i + 1}${seat.hands.length > 1 ? `, Hand ${j + 1}` : ''}`,
            `${cards(h.cards)} (${total(h.cards).value})${h.doubled ? ', verdoppelt' : ''}${h.result ? `, ${result[h.result]}` : ''}`,
          ]),
          ...(seat.insurance ? [[`Platz ${i + 1}, Versicherung`, formatAmount(seat.insurance)] as Line] : []),
        ]),
      ]
    }
    case 'roulette': {
      const n = (state as RouletteState).number
      return [['Zahl', `${n} (${COLOR[colorOf(n)]})`]]
    }
    case 'baccarat': {
      const s = state as BaccaratState
      return [['Spieler', `${cards(s.player)} (${handTotal(s.player)})`], ['Bank', `${cards(s.banker)} (${handTotal(s.banker)})`], ['Gewinner', BACCARAT_LABEL[s.winner]]]
    }
    case 'nachtgarten': return [['Walzen', COLUMN_NAMES((state as GardenState).grid, S1_SYMBOLS)]]
    case 'tiefsee': {
      const s = state as SeaState
      return [['Walzen', COLUMN_NAMES(s.spins[0]!.grid, S2_SYMBOLS)], ['Freispiele', String(s.spins.length - 1)]]
    }
    case 'vulkanschmiede': {
      const s = state as ForgeState
      const first = s.spins[0]!
      return [
        ['Walzen', COLUMN_NAMES(first.cascades[0]?.grid ?? first.final, S3_SYMBOLS)],
        ['Lawinen im Grundspiel', String(first.cascades.length)],
        ['Freispiele', String(s.spins.length - 1)],
      ]
    }
  }
}

/** Reine Ziehung ohne Spieleraktionen, bei endlosen Folgen die ersten 50 Werte */
export function describeDraw(id: GameId, options: unknown, stream: FairStream): Line[] | null {
  const many = <T,>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i))
  switch (id) {
    case 'mines': return [['Minen auf Kachel', stream.sample(25, (options as MinesOptions).mines).map((i) => i + 1).join(', ')]]
    case 'turm': {
      const { level } = options as TowerOptions
      const { fields } = TOWER_RULES[level]
      return many(TOWER_FLOORS, (i): Line => {
        const mark = stream.nextInt(fields)
        return [`Etage ${i + 1}, sicher`, many(fields, (f) => f).filter((f) => towerIsSafe(level, mark, f)).map((f) => f + 1).join(', ')]
      })
    }
    case 'crash': return [['Abbruchpunkt', TWO(limboHundredths(stream.nextU32()))]]
    case 'schere-stein-papier': return [['Hände des Gegners', many(50, () => HAND_LABEL[stream.nextInt(3)]).join(', ')]]
    case 'elfmeter': {
      const covered = PENALTY_COVERED[(options as PenaltyOptions).level]
      return many(PENALTY_SHOTS, (i): Line => [`Schuss ${i + 1}, gedeckt`, stream.sample(PENALTY_ZONES, covered).map((z) => z + 1).join(', ')])
    }
    case 'ueberlauf': {
      const steps = { leicht: 10, mittel: 8, schwer: 6, extrem: 4 }[(options as OverflowOptions).level]
      return [['Gezogene Werte je Füllung (hält unter der Chance)', many(steps, () => `${toInput(stream.nextInt(10_000))} %`).join(', ')]]
    }
    case 'parcours': return [['Fallen auf Plattform', stream.sample(PLATFORMS, PARCOURS_TRAPS[(options as ParcoursOptions).level]).sort((a, b) => a - b).map((t) => t + 1).join(', ')]]
    case 'hoeher-tiefer': return [['Karten', cards(many(50, () => ({ rank: stream.nextInt(13) + 1, suit: stream.nextInt(4) })))]]
    case 'blackjack': {
      const shoe = newShoe()
      return [['Karten in Ziehreihenfolge', cards(many(50, () => drawCard(shoe, stream)))]]
    }
    default: return null // Sofortspiele: Das Ergebnis der Runde ist die Ziehung
  }
}

// ---------- Eingabefelder der Prüfseite ----------

export interface OptionField {
  key: string
  label: string
  /** Auswahlliste; ohne sie ein Textfeld */
  choices?: [value: string, label: string][]
  hint?: string
}

const levelField = (key: string, label = 'Stufe', levels: readonly Level[] = LEVELS): OptionField => ({ key, label, choices: levels.map((l) => [l, LEVEL_LABEL[l]]) })
const THREE: readonly Level[] = ['leicht', 'mittel', 'schwer']
const pick = (key: string, label: string, values: readonly (string | number)[]): OptionField => ({ key, label, choices: values.map((v) => [String(v), String(v)]) })

export const OPTION_FIELDS: Record<GameId, OptionField[]> = {
  dice: [{ key: 'chance', label: 'Gewinnchance in %' }, { key: 'direction', label: 'Richtung', choices: [['under', 'Darunter'], ['over', 'Darüber']] }],
  limbo: [{ key: 'target', label: 'Ziel' }],
  mines: [{ key: 'mines', label: 'Minen' }],
  plinko: [pick('rows', 'Reihen', [8, 12, 16]), levelField('risk', 'Risiko')],
  keno: [{ key: 'picks', label: 'Auswahl', hint: 'Zahlen mit Leerzeichen' }, levelField('risk', 'Risiko', THREE)],
  gluecksrad: [pick('segments', 'Segmente', [10, 20, 30, 50]), levelField('risk', 'Risiko', THREE)],
  muenzwurf: [{ key: 'count', label: 'Münzen' }, { key: 'side', label: 'Seite', choices: [['klinge', 'Klinge'], ['griff', 'Griff']] }, { key: 'min', label: 'Mindestens' }],
  turm: [levelField('level')],
  crash: [{ key: 'auto', label: 'Automatischer Ausstieg', hint: 'leer = aus' }],
  'schere-stein-papier': [],
  elfmeter: [levelField('level')],
  ueberlauf: [levelField('level')],
  parcours: [levelField('level')],
  'hoeher-tiefer': [],
  blackjack: [{ key: 'seats', label: 'Einsatz je Platz', hint: 'mit Leerzeichen' }],
  roulette: [{ key: 'bets', label: 'Wetten', hint: 'z. B. rot=10 n7=5' }],
  baccarat: [{ key: 'spieler', label: 'Spieler' }, { key: 'gleich', label: 'Unentschieden' }, { key: 'bank', label: 'Bank' }],
  nachtgarten: [],
  tiefsee: [],
  vulkanschmiede: [],
}

export const DEFAULT_FIELDS: Record<GameId, Record<string, string>> = {
  dice: { chance: '50,00', direction: 'under' },
  limbo: { target: '2,00' },
  mines: { mines: '3' },
  plinko: { rows: '16', risk: 'mittel' },
  keno: { picks: '3 7 11 24 38', risk: 'mittel' },
  gluecksrad: { segments: '30', risk: 'mittel' },
  muenzwurf: { count: '3', side: 'klinge', min: '2' },
  turm: { level: 'mittel' },
  crash: { auto: '' },
  'schere-stein-papier': {},
  elfmeter: { level: 'mittel' },
  ueberlauf: { level: 'mittel' },
  parcours: { level: 'mittel' },
  'hoeher-tiefer': {},
  blackjack: { seats: '10,00' },
  roulette: { bets: 'rot=10,00' },
  baccarat: { spieler: '10,00', gleich: '', bank: '' },
  nachtgarten: {},
  tiefsee: {},
  vulkanschmiede: {},
}

/** Optionen einer gespeicherten Runde als Text für die Eingabefelder */
export function toFields(id: GameId, options: unknown): Record<string, string> {
  const o = options as Record<string, unknown>
  switch (id) {
    case 'dice': return { chance: toInput(o.chance as number), direction: o.direction as string }
    case 'limbo': return { target: toInput(o.target as number) }
    case 'keno': return { picks: (o.picks as number[]).join(' '), risk: o.risk as string }
    case 'crash': return { auto: o.auto === null ? '' : toInput(o.auto as number) }
    case 'blackjack': return { seats: (o.seats as number[]).map((s) => toInput(s)).join(' ') }
    case 'roulette': return { bets: Object.entries(o.bets as Record<string, number>).map(([k, v]) => `${k}=${toInput(v)}`).join(' ') }
    case 'baccarat': {
      const bets = o.bets as Record<string, number>
      return Object.fromEntries(BACCARAT_BETS.map((b) => [b, bets[b] ? toInput(bets[b]) : '']))
    }
    default: return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, String(v)]))
  }
}

/** Liest die Eingabefelder. Ungültige Zahlen werden zu NaN und fallen in der Prüfung der Spiellogik auf. */
export function fromFields(id: GameId, f: Record<string, string>): unknown {
  const dec = (s: string | undefined): number => parseDecimal(s ?? '') ?? Number.NaN
  const int = (s: string | undefined): number => (/^\d+$/.test((s ?? '').trim()) ? Number(s) : Number.NaN)
  const parts = (s: string | undefined): string[] => (s ?? '').trim().split(/[\s;]+/).filter(Boolean)
  switch (id) {
    case 'dice': return { chance: dec(f.chance), direction: f.direction }
    case 'limbo': return { target: dec(f.target) }
    case 'mines': return { mines: int(f.mines) }
    case 'plinko': return { rows: int(f.rows), risk: f.risk }
    case 'keno': return { picks: parts(f.picks).map((p) => int(p.replace(/,$/, ''))), risk: f.risk }
    case 'gluecksrad': return { segments: int(f.segments), risk: f.risk }
    case 'muenzwurf': return { count: int(f.count), side: f.side, min: int(f.min) }
    case 'crash': return { auto: (f.auto ?? '').trim() === '' ? null : dec(f.auto) }
    case 'blackjack': return { seats: parts(f.seats).map((p) => dec(p)) }
    case 'roulette': return { bets: Object.fromEntries(parts(f.bets).map((p) => { const [k = '', v] = p.split('='); return [k, dec(v)] })) }
    case 'baccarat': return { bets: Object.fromEntries(BACCARAT_BETS.filter((b) => (f[b] ?? '').trim() !== '').map((b) => [b, dec(f[b])])) }
    case 'turm': case 'elfmeter': case 'ueberlauf': case 'parcours': return { level: f.level }
    default: return {}
  }
}
