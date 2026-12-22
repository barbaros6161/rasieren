import { BRAND } from '../../config/brand.ts'
import { useRef, useState, type CSSProperties } from 'react'
import { play } from '../../core/audio/audio.ts'
import { binomial } from '../../core/engine/math.ts'
import { clamp, formatAmount, formatMult, payoutFor, toInput } from '../../core/money/money.ts'
import { Icon } from '../../ui/Icon.tsx'
import { Segmented, Slider } from '../../ui/controls.tsx'
import { GameFrame } from '../shared/GameFrame.tsx'
import { useGame } from '../shared/useGame.ts'
import { coinsEngine, coinsMult, type CoinSide, type CoinsOptions, type CoinsState } from './engine.ts'
import { Face, SIDE_LABEL } from './faces.tsx'
import './coins.css'

const SIDES: readonly CoinSide[] = ['klinge', 'griff']
const DEFAULTS: CoinsOptions = { count: 3, side: 'klinge', min: 2 }

/** Münzen je Reihe, damit sie im Hochformat möglichst groß bleiben */
const ROWS: readonly (readonly number[])[] = [[1], [2], [2, 1], [2, 2], [3, 2], [3, 3], [2, 3, 2], [3, 2, 3], [3, 3, 3], [3, 4, 3]]
/** Spalten der Mindestzahl-Auswahl */
const PICKER_COLUMNS = [1, 2, 3, 4, 5, 3, 4, 4, 5, 5]

/** Kleinste erlaubte Mindestzahl. Alles darüber ist ebenfalls erlaubt. */
const lowestMin = (count: number): number => {
  let k = 1
  while (coinsMult(count, k) === null) k++
  return k
}

/** Gewinnchance in Hundertstelprozent */
function chanceOf(count: number, min: number): number {
  let ways = 0
  for (let k = min; k <= count; k++) ways += Number(binomial(count, k))
  return Math.round((ways / 2 ** count) * 10_000)
}

interface Throw {
  from: CoinSide[]
  coins: CoinSide[]
  landed: number
  flight: number
  gap: number
}

export default function View() {
  // null: Vorschau, alle Münzen zeigen die gewählte Seite
  const [toss, setToss] = useState<Throw | null>(null)
  // Jeder Wurf baut die Münzen neu auf, damit die Flugbewegung sicher von vorn beginnt
  const [round, setRound] = useState(0)
  const game = useGame<CoinsOptions, CoinsState, never, CoinsState>(coinsEngine, {
    defaults: DEFAULTS,
    async present({ coins }, clock) {
      const flight = clock.turbo ? 70 : 620
      const gap = clock.turbo || coins.length === 1 ? 0 : Math.min(120, 420 / (coins.length - 1))
      setRound((n) => n + 1)
      setToss((old) => ({
        from: coins.map((_, i) => old?.coins[i] ?? o.side),
        coins, landed: 0, flight, gap,
      }))
      await clock.wait(flight, flight)
      for (let i = 1; i <= coins.length; i++) {
        if (i > 1) await clock.wait(gap, 0)
        if (!clock.skipped && (gap > 0 || i === 1)) play('tick')
        setToss((t) => t && { ...t, landed: i })
      }
      await clock.wait(60, 0)
    },
  })
  const { options: o, last } = game
  const mult = coinsMult(o.count, o.min)!
  const locked = game.status !== 'idle' || game.auto.running
  const change = (next: Partial<CoinsOptions>): void => {
    setToss(null)
    game.setOptions(next)
  }
  const setCount = (count: number): void => change({ count, min: clamp(o.min, lowestMin(count), count) })
  const setMin = (min: number): void => {
    if (!locked && coinsMult(o.count, min) !== null) change({ min })
  }

  const done = toss !== null && toss.landed === toss.coins.length
  const matches = toss ? toss.coins.slice(0, toss.landed).filter((c) => c === o.side).length : 0
  const result = done ? last : null
  const side = SIDE_LABEL[o.side]

  return (
    <GameFrame
      id="muenzwurf"
      locked={locked}
      stake={{ value: game.stake, onChange: game.setStake }}
      main={{ label: 'Setzen', sub: `Zahlt ${formatAmount(payoutFor(game.stake, mult))} ${BRAND.coinCode}`, kind: 'bet', disabled: game.status !== 'idle', onPress: () => void game.bet() }}
      auto={game.auto}
      recent={game.recent}
      onSkip={game.skip}
      onNumber={setMin}
      stage={
        <div className={`coins ${result && result.payout > 0 ? 'gewonnen' : ''}`}>
          <div className="coins-kopf num">
            <span><small>Passend</small><b>{toss ? `${matches} von ${o.count}` : '–'}</b></span>
            <span><small>Nötig</small><b>{o.min === o.count ? (o.count === 1 ? side : `alle ${o.count}`) : `mindestens ${o.min}`}</b></span>
            <span className="coins-marken" aria-hidden="true">
              {Array.from({ length: o.count }, (_, i) => <i key={i} className={`${i < o.min ? 'noetig' : ''} ${i < matches ? 'voll' : ''}`} />)}
            </span>
          </div>
          <Coins key={round} toss={toss} count={o.count} side={o.side} />
          <p className="coins-text num">
            {result
              ? result.payout > 0
                ? <><b className="gewinn">Gewonnen</b> {formatMult(result.mult)}, <span className="gewinn">+{formatAmount(result.payout)} {BRAND.coinCode}</span></>
                : <><b className="verlust">Verloren</b>, {o.count === 1 ? `„${SIDE_LABEL[toss!.coins[0]!]}“ liegt oben` : `${o.min - matches === 1 ? 'eine Münze' : `${o.min - matches} Münzen`} zu wenig`}</>
              : toss
                ? o.count === 1 ? 'Die Münze fällt …' : 'Die Münzen fallen …'
                : o.count === 1 ? `Die Münze muss auf „${side}“ landen` : `${o.min === o.count ? `Alle ${o.count}` : `Mindestens ${o.min} von ${o.count}`} auf „${side}“`}
          </p>
        </div>
      }
      controls={
        <>
          <Slider label="Münzen" min={1} max={10} value={o.count} hint={o.count} disabled={locked} onChange={setCount} />
          <Segmented label="Deine Seite" disabled={locked} value={o.side} onChange={(s) => change({ side: s })} options={SIDES.map((s) => ({ value: s, label: SIDE_LABEL[s] }))} />
          <MinPicker count={o.count} value={o.min} side={side} disabled={locked} onChange={setMin} />
        </>
      }
    />
  )
}

/** Umdrehungen im Flug. Eine halbe mehr, wenn am Ende die andere Seite oben liegt. */
const TURNS = 3

function Coins({ toss, count, side }: { toss: Throw | null; count: number; side: CoinSide }) {
  const rows = ROWS[count - 1]!
  const columns = Math.max(...rows)
  const label = !toss
    ? `${count === 1 ? 'Eine Münze' : `${count} Münzen`}, ${SIDE_LABEL[side]} oben`
    : toss.landed < count ? 'Der Wurf läuft' : `Gefallen: ${toss.coins.map((c) => SIDE_LABEL[c]).join(', ')}`
  const place = (i: number): CSSProperties => {
    let row = 0
    let before = 0
    while (i >= before + rows[row]!) before += rows[row++]!
    return { gridRow: row + 1, gridColumn: `${columns - rows[row]! + (i - before) * 2 + 1} / span 2` }
  }
  const table = { '--spalten': columns, '--reihen': rows.length, '--flug': `${toss?.flight ?? 0}ms`, gridTemplateColumns: `repeat(${columns * 2}, calc(var(--d) / 2 + 6px))` }
  return (
    <div className="coins-raum">
      <div className="coins-tisch" role="img" aria-label={label} style={table as CSSProperties}>
        {Array.from({ length: count }, (_, i) => {
          const landed = toss !== null && i < toss.landed
          const flying = toss !== null && !landed
          const up = !toss ? side : landed ? toss.coins[i]! : toss.from[i]!
          const match = landed && up === side
          const flight = flying && { '--drehungen': TURNS + (toss.coins[i] === up ? 0 : 0.5), '--warten': `${i * toss.gap}ms` }
          return (
            <div
              key={toss ? i : `${i}-${side}`}
              className={`coin ${flying ? 'fliegt' : match ? 'passt' : landed ? 'daneben' : 'wartet'}`}
              style={{ ...place(i), ...flight } as CSSProperties}
            >
              <i className="coin-schatten" />
              <div className="coin-wurf">
                <i className="coin-kante" />
                <div className="coin-koerper">
                  {SIDES.map((s) => (
                    <svg key={s} className={`coin-seite ${s === up ? 'vorn' : 'hinten'}`} viewBox="0 0 100 100"><Face side={s} /></svg>
                  ))}
                </div>
              </div>
              {match && <span className="coin-haken"><Icon name="check" /></span>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

const Lock = () => (
  <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
    <path d="M4.800 7V5a3.200 3.200 0 0 1 6.400 0v2" fill="none" stroke="currentColor" strokeWidth="1.700" />
    <path d="M3 7h8.500L13 8.500V14H3z" fill="currentColor" />
  </svg>
)

/** Mindestzahl mit Multiplikator und Chance. Gesperrte Kombinationen bleiben sichtbar, aber nicht wählbar. */
function MinPicker({ count, value, side, disabled, onChange }: { count: number; value: number; side: string; disabled: boolean; onChange: (min: number) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const lowest = lowestMin(count)
  const move = (step: number): void => {
    const size = count - lowest + 1
    onChange(lowest + ((value - lowest + step + size) % size))
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus())
  }
  return (
    <div className="feld">
      <span className="titel">Mindestens passend</span>
      <div
        ref={box}
        className="coins-ziele num"
        role="radiogroup"
        aria-label={`Wie viele Münzen mindestens ${side} zeigen müssen`}
        style={{ gridTemplateColumns: `repeat(${PICKER_COLUMNS[count - 1]}, minmax(0, 1fr))` }}
        onKeyDown={(e) => {
          if (disabled) return
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); move(1) }
          if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); move(-1) }
        }}
      >
        {Array.from({ length: count }, (_, i) => {
          const min = i + 1
          const mult = coinsMult(count, min)
          const chance = `${toInput(chanceOf(count, min))} %`
          return (
            <button
              key={min}
              type="button"
              role="radio"
              className={mult === null ? 'gesperrt' : ''}
              aria-checked={min === value}
              aria-label={mult === null ? `Mindestens ${min}: gesperrt` : `Mindestens ${min}: ${formatMult(mult)}, Chance ${chance}`}
              tabIndex={min === value ? 0 : -1}
              disabled={disabled || mult === null}
              onClick={() => onChange(min)}
            >
              <span>{mult === null && <Lock />}{min}</span>
              <b>{mult === null ? 'gesperrt' : formatMult(mult)}</b>
              <small>{chance}</small>
            </button>
          )
        })}
      </div>
    </div>
  )
}
