import { BRAND } from '../../config/brand.ts'
import { memo, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { E4, formatAmount, formatMult } from '../../core/money/money.ts'
import { PlacedChip } from './chips.tsx'
import { colorOf, ROULETTE_BETS, type BetInfo } from './engine.ts'

export type Mode = 'zahl' | 'split' | 'reihe' | 'ecke' | 'doppel'

/**
 * Innenwette auf dem Zahlenfeld. u läuft über die drei Kolonnen (0 bis 3), v über die zwölf Reihen (0 bis 12);
 * die Null liegt bei v = -1 bis 0, die Kolonnenfelder bei 12 bis 13. So passt dieselbe Rechnung
 * für das senkrechte und das waagerechte Tableau.
 */
interface Spot {
  key: string
  info: BetInfo
  /** Bei welcher Wettart große Trefferzonen erscheinen; null: immer */
  mode: Mode | null
  u: number
  v: number
  /** Trefferzone: u0, u1, v0, v1 */
  box: [number, number, number, number]
  /** raute: zwischen zwei Zahlen, zipfel: Split mit der Null; u oder v: Richtung der Kante für die Maus */
  shape: string
  /** Wo die Marke steht, falls nicht dort, wo der Chip landet */
  mark?: [number, number]
}

function toSpot(key: string, info: BetInfo): Spot | null {
  const kind = /^n\d/.test(key) ? 'n' : key.split(':')[0]
  const inner = info.numbers.filter((n) => n > 0)
  const mean = (f: (n: number) => number): number => inner.reduce((a, n) => a + f(n), 0) / (inner.length || 1) + 0.5
  const u = mean((n) => (n - 1) % 3)
  const v = mean((n) => Math.floor((n - 1) / 3))
  const zero = info.numbers[0] === 0
  /** Am linken Rand reicht die Zone etwas hinaus, damit auch die Marke selbst trifft */
  const edge = -0.14
  /** Randzonen wachsen bis zum Rand des Tableaus */
  const wide = (c: number, end: number): [number, number] => [c === 1 ? 0 : c - 0.5, c === end ? end + 1 : c + 0.5]
  const spot = (mode: Mode | null, cu: number, cv: number, box: Spot['box'], shape = '', mark?: Spot['mark']): Spot => ({ key, info, mode, u: cu, v: cv, box, shape, ...(mark && { mark }) })
  switch (kind) {
    case 'n': return zero ? spot('zahl', 1.5, -0.5, [0, 3, -1, 0]) : spot('zahl', u, v, [u - 0.5, u + 0.5, v - 0.5, v + 0.5])
    case 'split': return zero ? spot('split', u, 0, [u - 0.5, u + 0.5, -1, 0.5], 'zipfel v') : spot('split', u, v, [u - 0.5, u + 0.5, v - 0.5, v + 0.5], `raute ${u % 1 ? 'v' : 'u'}`)
    case 'trio': return spot('reihe', u, 0, u === 1 ? [0, 1.5, -1, 0] : [1.5, 3, -1, 0], 'punkt', [u, -0.24])
    case 'reihe': return spot('reihe', 0, v, [edge, 3, v - 0.5, v + 0.5], 'u')
    case 'ecke': return spot('ecke', u, v, [...wide(u, 2), ...wide(v, 11)], 'punkt')
    case 'vier': return spot('ecke', 0, 0, [edge, 3, -1, 0], 'punkt', [0.16, -0.24])
    case 'doppel': return spot('doppel', 0, v, [edge, 3, ...wide(v, 11)], 'punkt')
    case 'kolonne': return spot(null, u, 12.5, [u - 0.5, u + 0.5, 12, 13])
    default: return null
  }
}

const SPOTS = [...ROULETTE_BETS].map(([key, info]) => toSpot(key, info)).filter((s) => s !== null)
const NUMBERS = SPOTS.filter((s) => s.mode === 'zahl')
const EDGES = SPOTS.filter((s) => s.mode !== 'zahl' && s.mode !== null)
const COLUMNS = SPOTS.filter((s) => s.mode === null)
const DOZENS = ['dutzend:1', 'dutzend:2', 'dutzend:3']
const CHANCES = ['tief', 'gerade', 'rot', 'schwarz', 'ungerade', 'hoch']

const place = ({ u, v, box: [u0, u1, v0, v1], mark: [mu, mv] = [u, v] }: Spot): CSSProperties => ({
  '--u': u, '--v': v, '--u0': u0, '--u1': u1, '--v0': v0, '--v1': v1, '--pu': (mu - u0) / (u1 - u0), '--pv': (mv - v0) / (v1 - v0),
}) as CSSProperties

type Bets = Record<string, number>

/** Gemeinsame Eigenschaften aller Felder. Ereignisse fängt das Tableau, so bleiben die vielen Knöpfe leicht. */
const bind = (key: string, bets: Bets, tab: string, on = true) => {
  const info = ROULETTE_BETS.get(key)!
  const color = /^n\d/.test(key) ? { null: ', Grün', rot: ', Rot', schwarz: ', Schwarz' }[colorOf(info.numbers[0]!)] : ''
  return {
    type: 'button' as const,
    'data-wette': key,
    'data-aktiv': on || undefined,
    tabIndex: on && key === tab ? 0 : -1,
    'aria-hidden': on ? undefined : true,
    'aria-label': `${info.label}${color}, zahlt ${formatMult(info.pays * E4)}${bets[key] ? `, ${formatAmount(bets[key])} ${BRAND.coinCode} gesetzt` : ''}`,
  }
}

const Numbers = memo(function Numbers({ bets, mode, tab, hover, hit }: { bets: Bets; mode: Mode; tab: string; hover: string | null; hit: number | null }) {
  const covered = hover === null ? [] : ROULETTE_BETS.get(hover)!.numbers
  return NUMBERS.map((s) => {
    const n = s.info.numbers[0]!
    return (
      <button key={s.key} {...bind(s.key, bets, tab, mode === 'zahl')} style={place(s)} className={`rl-feld rl-platz zahl ${colorOf(n)} ${bets[s.key] ? 'belegt' : ''} ${covered.includes(n) ? 'gedeckt' : ''} ${hit === n ? 'gefallen' : ''}`}>
        <span>{n}</span>
      </button>
    )
  })
})

const Edges = memo(function Edges({ bets, mode, tab }: { bets: Bets; mode: Mode; tab: string }) {
  return EDGES.map((s) => (
    <button key={s.key} {...bind(s.key, bets, tab, s.mode === mode)} style={place(s)} className={`rl-kante ${s.mode === mode ? 'rl-platz gross' : 'fein'} ${s.shape} ${bets[s.key] ? 'belegt' : ''}`} />
  ))
})

interface Props {
  bets: Bets
  mode: Mode
  locked: boolean
  /** Gefallene Zahl, erst nach der Animation */
  hit: number | null
  /** Gewonnene Wetten, solange die Chips der letzten Runde noch liegen */
  wins: readonly string[] | null
  hover: string | null
  onHover: (key: string | null) => void
  onPlace: (key: string) => void
  /** Bedienung in den freien Ecken */
  corners: [ReactNode, ReactNode]
}

const keyOf = (target: EventTarget): string | null => (target as Element).closest<HTMLElement>('[data-wette]')?.dataset.wette ?? null

export function Board({ bets, mode, locked, hit, wins, hover, onHover, onPlace, corners }: Props) {
  const [focused, setFocused] = useState('n0')
  const active = (s: Spot): boolean => s.mode === null || s.mode === mode
  // Genau ein Feld ist per Tab erreichbar, von dort geht es mit den Pfeiltasten weiter
  const tab = [...CHANCES, ...DOZENS].includes(focused) || SPOTS.some((s) => s.key === focused && active(s)) ? focused : SPOTS.find(active)!.key
  const chip = (key: string): ReactNode => (bets[key] ? <PlacedChip amount={bets[key]} state={wins ? (wins.includes(key) ? 'win' : 'loss') : undefined} /> : null)
  const outer = (key: string): ReactNode => (
    <button key={key} {...bind(key, bets, tab)} className={`rl-feld aussen ${bets[key] ? 'belegt' : ''} ${key === 'rot' || key === 'schwarz' ? key : ''} ${wins?.includes(key) ? 'treffer' : ''}`}>
      <span>{ROULETTE_BETS.get(key)!.label}</span>
      {chip(key)}
    </button>
  )

  /** Springt mit den Pfeiltasten zum nächsten Feld in dieser Richtung */
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    const dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key]
    if (!dir || keyOf(e.target) === null) return
    e.preventDefault()
    const center = (el: Element): [number, number] => {
      const r = el.getBoundingClientRect()
      return [r.left + r.width / 2, r.top + r.height / 2]
    }
    const [x, y] = center(e.target as Element)
    let best: HTMLElement | null = null
    let least = Infinity
    for (const el of e.currentTarget.querySelectorAll<HTMLElement>('[data-aktiv]')) {
      const [ex, ey] = center(el)
      const ahead = (ex - x) * dir[0]! + (ey - y) * dir[1]!
      const aside = Math.abs((ex - x) * dir[1]!) + Math.abs((ey - y) * dir[0]!)
      const score = ahead + aside * 2.5
      if (el !== e.target && ahead > 4 && score < least) [best, least] = [el, score]
    }
    best?.focus()
  }

  return (
    <div
      className="rl-tableau"
      data-art={mode}
      role="group"
      aria-label="Tableau"
      aria-disabled={locked}
      onKeyDown={onKeyDown}
      onClick={(e) => {
        const key = keyOf(e.target)
        if (locked || key === null) return
        e.stopPropagation()
        setFocused(key)
        onPlace(key)
      }}
      onPointerOver={(e) => onHover(keyOf(e.target))}
      onPointerOut={() => onHover(null)}
      onFocus={(e) => {
        const key = keyOf(e.target)
        if (key === null || !e.target.matches(':focus-visible')) return
        setFocused(key)
        onHover(key)
      }}
      onBlur={() => onHover(null)}
    >
      <div className="rl-winkel-a">{corners[0]}</div>
      <div className="rl-chancen">{CHANCES.map(outer)}</div>
      <div className="rl-dutzende">{DOZENS.map(outer)}</div>
      <div className="rl-zahlen">
        <Numbers bets={bets} mode={mode} tab={tab} hover={hover} hit={hit} />
        {COLUMNS.map((s) => (
          <button key={s.key} {...bind(s.key, bets, tab)} style={place(s)} className={`rl-feld rl-platz aussen kolonne ${bets[s.key] ? 'belegt' : ''} ${wins?.includes(s.key) ? 'treffer' : ''}`}>
            <span>{s.key.at(-1)}.<small>Kolonne</small></span>
            {chip(s.key)}
          </button>
        ))}
        <Edges bets={bets} mode={mode} tab={tab} />
        {[...NUMBERS, ...EDGES].map((s) => bets[s.key] && (
          <span key={s.key} className={`rl-chip ${s.mode === 'zahl' ? 'auf-zahl' : ''}`} style={place(s)}>{chip(s.key)}</span>
        ))}
      </div>
      <div className="rl-winkel-b">{corners[1]}</div>
    </div>
  )
}
