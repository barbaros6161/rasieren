import { BRAND } from '../../config/brand.ts'
import { useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react'
import { play } from '../../core/audio/audio.ts'
import { changeStakes, type Stakes } from '../../core/autobet/autobet.ts'
import { LIMITS } from '../../config/limits.ts'
import { formatAmount } from '../../core/money/money.ts'
import { Icon } from '../../ui/Icon.tsx'
import type { PlayResult } from '../shared/useGame.ts'
import './chips.css'

/** Chipwerte in Hundertsteln */
export const CHIPS = [10, 100, 1_000, 10_000, 100_000, 1_000_000] as const

const sum = (bets: Stakes): number => Object.values(bets).reduce((a, b) => a + b, 0)
const same = (a: Stakes, b: Stakes): boolean => {
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((k) => a[k] === b[k])
}

/** Kurzform für Chips: ganze Beträge ohne Nachkommastellen, ab 100 KLG immer ohne */
export const chipText = (units: number): string => formatAmount(units >= 10_000 ? units - (units % 100) : units).replace(/,00$/, '')

/** Ein Satz zum Ergebnis. Rückzahlungen bis zur Höhe des Einsatzes bleiben neutral. */
export function resultText(r: PlayResult): { text: string; tone: string } {
  if (r.outcome === 'win') return { text: `Gewonnen, +${formatAmount(r.payout)} ${BRAND.coinCode}`, tone: 'gewinn' }
  if (r.payout === 0) return { text: 'Verloren', tone: 'verlust' }
  return { text: `${r.outcome === 'even' ? 'Einsatz zurück' : 'Teilweise zurück'}, ${formatAmount(r.payout)} ${BRAND.coinCode}`, tone: '' }
}

/** Gehört auf den Tisch, sobald die Runde insgesamt gewonnen ist. Bei Teilverlust bleiben getroffene Felder neutral. */
export const WIN_STYLE = { '--treffer': 'var(--gewinn)' } as CSSProperties

export type ChipTable = ReturnType<typeof useChips>

/** Wetten auf einem Tisch: Chip wählen, legen, zurücknehmen, wiederholen */
export function useChips(bets: Stakes, write: (bets: Stakes) => void, locked: boolean) {
  const [chip, setChip] = useState<number>(1_000)
  const [undo, setUndo] = useState<Stakes[]>([])
  const [played, setPlayed] = useState<Stakes | null>(null)
  const total = sum(bets)
  const change = (next: Stakes): void => {
    if (locked) return
    setUndo((u) => [...u, bets].slice(-100))
    write(next)
    play('tick')
  }
  return {
    bets, total, chip, setChip, locked,
    /** Grund, warum so nicht gespielt werden kann */
    blocked: total === 0 ? 'Lege zuerst einen Chip'
      : total < LIMITS.minStake ? `Mindestens ${formatAmount(LIMITS.minStake)} ${BRAND.coinCode}`
        : total > LIMITS.maxStake ? `Höchstens ${formatAmount(LIMITS.maxStake)} ${BRAND.coinCode}` : null,
    place: (key: string) => change({ ...bets, [key]: (bets[key] ?? 0) + chip }),
    canUndo: !locked && undo.length > 0,
    undo: () => {
      if (locked || undo.length === 0) return
      write(undo.at(-1)!)
      setUndo(undo.slice(0, -1))
      play('tick')
    },
    canClear: !locked && total > 0,
    clear: () => change({}),
    canRepeat: !locked && played !== null && !same(played, bets),
    repeat: () => played && change(played),
    canScale: !locked && total >= LIMITS.minStake,
    scale: (percent: number) => {
      const next = changeStakes(bets, percent)
      if (total >= LIMITS.minStake && sum(next) <= LIMITS.maxStake && !same(next, bets)) change(next)
    },
    /** Zu Beginn einer Runde aufrufen: merkt sich die Wetten für „Wiederholen“ */
    remember: () => setPlayed(bets),
    /** Liegen noch genau die Wetten der letzten Runde? Nur dann gehört ihr Ergebnis zu diesen Chips. */
    settled: played === bets,
  }
}

/** Gelegter Einsatz. Farbe nach dem größten Chip, der darin steckt. */
export function PlacedChip({ amount, state }: { amount: number; state?: 'win' | 'loss' | undefined }) {
  const level = Math.max(0, CHIPS.findLastIndex((c) => c <= amount))
  return <span key={amount} className={`chip-gelegt chip-${level} num ${state ?? ''}`} aria-hidden="true">{chipText(amount)}</span>
}

const ChipFace = ({ level }: { level: number }) => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="23" fill="var(--chip-rand)" />
    {Array.from({ length: 8 }, (_, i) => <path key={i} d="M21.500 0h7l-3 7h-4.500z" fill="var(--chip-farbe)" transform={`rotate(${i * 45} 24 24)`} />)}
    <circle cx="24" cy="24" r="17.500" fill="var(--chip-farbe)" />
    <path d="M8.500 18a16.500 16.500 0 0 1 31 0" fill="none" stroke="#fff" strokeWidth="1.300" opacity="0.45" />
    <text x="24" y="24.500" textAnchor="middle" dominantBaseline="central" fontSize={level > 4 ? 14 : level > 3 ? 16 : 18} fill="var(--chip-text)">{chipText(CHIPS[level]!)}</text>
  </svg>
)

/** Chipwahl mit „Rückgängig“, gehört direkt über den Hauptknopf */
export function ChipBar({ table }: { table: ChipTable }) {
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
    if (!step || table.locked) return
    e.preventDefault()
    const i = (CHIPS.findIndex((c) => c === table.chip) + step + CHIPS.length) % CHIPS.length
    table.setChip(CHIPS[i]!)
    e.currentTarget.querySelectorAll('button')[i]!.focus()
  }
  return (
    <div className="chip-leiste">
      <div className="chip-wahl" role="radiogroup" aria-label="Chip" onKeyDown={onKeyDown}>
        {CHIPS.map((c, level) => (
          <button key={c} type="button" role="radio" className={`chip-knopf chip-${level}`} aria-checked={c === table.chip} tabIndex={c === table.chip ? 0 : -1} aria-label={`${formatAmount(c)} ${BRAND.coinCode}`} title={`Taste ${level + 1}`} disabled={table.locked} onClick={() => table.setChip(c)}>
            <ChipFace level={level} />
          </button>
        ))}
      </div>
      <button type="button" className="symbolknopf chip-zurueck" aria-label="Rückgängig" title="Rückgängig" disabled={!table.canUndo} onClick={table.undo}><Icon name="undo" /><span>Rückgängig</span></button>
    </div>
  )
}

const Repeat = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <path d="M4.500 11V9.500a3 3 0 0 1 3-3H19M15.500 3 19 6.500 15.500 10M19.500 13v1.500a3 3 0 0 1-3 3H5M8.500 21 5 17.500 8.500 14" />
  </svg>
)

/** Knöpfe auf dem Tisch. part trennt sie in zwei Paare, falls sie an verschiedenen Ecken stehen. */
export function ChipActions({ table, part }: { table: ChipTable; part: 'legen' | 'menge' }) {
  const press = (work: () => void) => (e: MouseEvent): void => {
    if (table.locked) return
    e.stopPropagation()
    work()
  }
  return part === 'legen' ? (
    <div className="chip-aktionen">
      <button type="button" title="Leeren" aria-label="Leeren" aria-disabled={!table.canClear} onClick={press(() => table.canClear && table.clear())}><Icon name="trash" size={20} /><span>Leeren</span></button>
      <button type="button" title="Wiederholen" aria-label="Wiederholen" aria-disabled={!table.canRepeat} onClick={press(() => table.canRepeat && table.repeat())}><Repeat /><span>Wiederholen</span></button>
    </div>
  ) : (
    <div className="chip-aktionen">
      <button type="button" title="Alle Wetten halbieren (A)" aria-label="Alle Wetten halbieren" aria-disabled={!table.canScale} onClick={press(() => table.scale(-50))}><b>½</b></button>
      <button type="button" title="Alle Wetten verdoppeln (D)" aria-label="Alle Wetten verdoppeln" aria-disabled={!table.canScale} onClick={press(() => table.scale(100))}><b>2×</b></button>
    </div>
  )
}
