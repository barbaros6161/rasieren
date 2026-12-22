import { BRAND } from '../../config/brand.ts'
import { memo, useRef, useState, type Ref } from 'react'
import { play } from '../../core/audio/audio.ts'
import { formatAmount, formatMult, payoutFor } from '../../core/money/money.ts'
import { Segmented } from '../../ui/controls.tsx'
import { GameFrame } from '../shared/GameFrame.tsx'
import { LevelPicker } from '../shared/ladder.tsx'
import { useGame } from '../shared/useGame.ts'
import { WHEEL_PARTS, WHEEL_RING, WHEEL_RISKS, WHEEL_SEGMENTS, type WheelRisk, type WheelSegments } from './config.ts'
import { wheelEngine, type WheelOptions, type WheelState } from './engine.ts'
import './wheel.css'

const OUTER = 93
const INNER = 40
const mod = (a: number, b: number): number => ((a % b) + b) % b

/** Farbstufe eines Multiplikators: 0 ohne Auszahlung, 4 für den einzigen Spitzenwert */
function tierOf(risk: WheelRisk, segments: WheelSegments, mult: number): number {
  if (mult === 0) return 0
  const wins = WHEEL_PARTS[risk][segments].filter(([m]) => m > 0)
  const rank = wins.findIndex(([m]) => m === mult)
  return rank === wins.length - 1 && wins[rank]![1] === 1 ? 4 : rank + 1
}

/** Drehbarer Teil des Rads. Segment 0 steht bei 0 Grad mittig oben, die übrigen folgen im Uhrzeigersinn. */
const Disc = memo(function Disc({ risk, segments, hit, ref }: { risk: WheelRisk; segments: WheelSegments; hit: number | null; ref: Ref<SVGSVGElement> }) {
  const half = Math.PI / segments
  const x = (r: number): string => (r * Math.sin(half)).toFixed(3)
  const y = (r: number): string => (-r * Math.cos(half)).toFixed(3)
  const sector = `M-${x(INNER)} ${y(INNER)}L-${x(OUTER)} ${y(OUTER)}A${OUTER} ${OUTER} 0 0 1 ${x(OUTER)} ${y(OUTER)}L${x(INNER)} ${y(INNER)}A${INNER} ${INNER} 0 0 0 -${x(INNER)} ${y(INNER)}z`
  const upright = segments <= 20
  return (
    <svg ref={ref} className={`rad-scheibe ${hit === null ? '' : 'fertig'}`} viewBox="-100 -100 200 200" aria-hidden="true">
      {WHEEL_RING[risk][segments].map((mult, i) => (
        <g key={i} transform={`rotate(${(i * 360) / segments})`} className={`rad-segment stufe-${tierOf(risk, segments, mult)} ${i === hit ? 'treffer' : ''}`}>
          <path d={sector} />
          {(upright || mult > 0) && (
            <text className={`felder-${segments}`} transform={upright ? 'translate(0 -76)' : 'translate(0 -81) rotate(90)'} textAnchor={upright ? 'middle' : 'start'} dy="0.35em">{formatMult(mult * 100)}</text>
          )}
        </g>
      ))}
      {hit !== null && <path className="rad-rahmen" d={sector} transform={`rotate(${(hit * 360) / segments})`} />}
      {Array.from({ length: segments }, (_, i) => <circle key={i} className="rad-stift" cy={-OUTER - 1.500} r="1.700" transform={`rotate(${((i + 0.5) * 360) / segments})`} />)}
    </svg>
  )
})

export default function View() {
  const disc = useRef<SVGSVGElement>(null)
  const pointer = useRef<SVGSVGElement>(null)
  const angle = useRef(0)
  /** Segment unter dem Zeiger, null solange mit diesen Einstellungen noch nicht gedreht wurde */
  const [under, setUnder] = useState<number | null>(null)
  const game = useGame<WheelOptions, WheelState, never, WheelState>(wheelEngine, {
    defaults: { risk: 'mittel', segments: 30 },
    present(view, clock) {
      const { segments } = game.options
      const step = 360 / segments
      const from = angle.current
      // Zufällige Stelle im Segment, mindestens 15 % seiner Breite von der Kante entfernt
      const target = -view.index * step + (Math.random() - 0.5) * 0.7 * step
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches
      const calm = clock.turbo || still
      const way = mod(target - from - 120, 360) + 120 + (calm ? 0 : 720)
      let last = mod(Math.round(-from / step), segments)
      let ticked = 0
      setUnder(last)
      return clock.tween(1400, 140, (t) => {
        const now = from + way * (1 - (1 - t) ** 3)
        angle.current = t === 1 ? mod(now, 360) : now
        const index = mod(Math.round(-now / step), segments)
        if (index !== last) {
          last = index
          setUnder(index)
          if (performance.now() - ticked > 55) {
            ticked = performance.now()
            play('tick')
          }
        }
        if (disc.current) disc.current.style.transform = `rotate(${angle.current}deg)`
        // Jeder Stift biegt den Zeiger mit, bis das Rad steht
        const passed = mod(now / step + 0.5, 1)
        if (pointer.current && !still) pointer.current.style.transform = `rotate(${(-15 * (1 - passed) * Math.sqrt(1 - t)).toFixed(2)}deg)`
      })
    },
  })
  const { options: o, last } = game
  const locked = game.status !== 'idle' || game.auto.running
  const ring = WHEEL_RING[o.risk][o.segments]
  const best = Math.max(...ring) * 100
  const result = under === null ? null : last
  const mult = under === null ? null : ring[under]!

  const change = (next: Partial<WheelOptions>): void => {
    angle.current = 0
    setUnder(null)
    game.setOptions(next)
  }

  return (
    <GameFrame
      id="gluecksrad"
      locked={locked}
      stake={{ value: game.stake, onChange: game.setStake }}
      main={{ label: 'Drehen', sub: `Zahlt bis zu ${formatAmount(payoutFor(game.stake, best))} ${BRAND.coinCode}`, kind: 'bet', disabled: game.status !== 'idle', onPress: () => void game.bet() }}
      auto={game.auto}
      recent={game.recent}
      onSkip={game.skip}
      controls={
        <>
          <LevelPicker label="Risiko" levels={WHEEL_RISKS} value={o.risk} disabled={locked} onChange={(risk) => change({ risk })} />
          <Segmented label="Segmente" value={o.segments} disabled={locked} onChange={(segments) => change({ segments })} options={WHEEL_SEGMENTS.map((s) => ({ value: s, label: String(s) }))} />
        </>
      }
      stage={
        <div className="rad">
          <div className="rad-kranz" role="img" aria-label={`Glücksrad mit ${o.segments} Segmenten${result ? `, Ergebnis ${formatMult(result.mult)}` : ''}`}>
            {/* Neue Einstellung, neues Rad: Der Schlüssel setzt die Drehung zurück */}
            <Disc key={`${o.risk}-${o.segments}`} ref={disc} risk={o.risk} segments={o.segments} hit={result ? under : null} />
            <div className="rad-nabe num">
              {mult === null
                ? <><small>Bis zu</small><b>{formatMult(best)}</b></>
                : (
                  <>
                    <b className={result?.outcome === 'win' ? 'gewinn' : result?.payout === 0 ? 'verlust' : ''}>{formatMult(mult * 100)}</b>
                    <small className={result?.outcome === 'win' ? 'gewinn' : ''}>{!result ? 'dreht' : result.payout === 0 ? 'Verloren' : `+${formatAmount(result.payout)} ${BRAND.coinCode}`}</small>
                  </>
                )}
            </div>
            <svg ref={pointer} className="rad-zeiger" viewBox="0 0 30 40" aria-hidden="true">
              <path d="M2 2h20l6 6v9L15 38 2 17z" fill="#f4f9fc" />
              <path d="M15 2h7l6 6v9L15 38z" fill="#b4c3cf" />
              <circle cx="15" cy="12" r="3.600" fill="#141a21" />
            </svg>
          </div>
          <ul className="rad-legende num" aria-label="Multiplikatoren und Anzahl der Segmente">
            {WHEEL_PARTS[o.risk][o.segments].map(([value, count]) => {
              const active = result !== null && value === mult
              return (
                <li key={value} className={`stufe-${tierOf(o.risk, o.segments, value)} ${active ? 'aktiv' : ''}`} aria-current={active || undefined}>
                  <b>{formatMult(value * 100)}</b>
                  <small>{count} von {o.segments}</small>
                </li>
              )
            })}
          </ul>
        </div>
      }
    />
  )
}
