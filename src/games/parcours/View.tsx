import { useLayoutEffect, useRef, useState } from 'react'
import { play } from '../../core/audio/audio.ts'
import { clamp, formatAmount, formatMult } from '../../core/money/money.ts'
import { Slider } from '../../ui/controls.tsx'
import { GameFrame, ResultBadge } from '../shared/GameFrame.tsx'
import { LadderHud, ladderMain, LevelPicker } from '../shared/ladder.tsx'
import { useGame } from '../shared/useGame.ts'
import { PARCOURS_TRAPS, parcoursEngine, parcoursMult, PLATFORMS, type ParcoursAction, type ParcoursOptions, type ParcoursState, type ParcoursView } from './engine.ts'
import { Pinsel } from './Pinsel.tsx'
import './parcours.css'

/** Welt im 275er Raster der Höhe: Abstand der Plattformen, Oberkante, Tiefe im Schaum */
const PITCH = 100
const TOP = 162
const SUNK = 100
const LIFT = [0, -9, 4, -5, 7, -8, 2] as const
const topOf = (i: number): number => TOP + (i < 0 ? 0 : LIFT[i % LIFT.length]!)
const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches
const INDEX = Array.from({ length: PLATFORMS }, (_, i) => i)

interface Pose {
  /** Standort als Nummer der Plattform, -1 ist der Start */
  at: number
  /** Fußhöhe im Raster */
  y: number
  legs?: number
  tilt?: number
}

/** Zustand vor dem gerade laufenden Schritt. Er bleibt sichtbar, bis das Ergebnis dran ist. */
function before(view: ParcoursView): ParcoursView {
  const steps = view.status === 'lost' ? view.steps : view.steps - 1
  return { ...view, status: 'open', steps, mult: parcoursMult(view.level, steps), nextMult: parcoursMult(view.level, steps + 1), traps: null }
}

const SKYLINE = (
  <path d="M8 300V148h12v-16h26v16h12v152zM78 300V92q0-9 9-9h24q9 0 9 9v24h-14v184zM138 300V176q0-22 24-30v-26h14v26q24 8 24 30v124zM220 300V104h50v20h-18v176h-14V124h-18zM288 300V160h14v-34q0-8 8-8h12q8 0 8 8v34h14v140z" />
)
const FOAM = [[6, 20, 26], [38, 14, 24], [66, 22, 28], [96, 16, 22], [122, 20, 26]] as const

function Platform({ i, label, state, goal }: { i: number; label: string; state: '' | 'passiert' | 'naechste' | 'falle' | 'bruch'; goal: boolean }) {
  const trap = state === 'falle' || state === 'bruch'
  const fill = trap ? 'url(#par-rost)' : 'url(#par-stahl)'
  const edge = trap ? '#e79a6b' : state === 'passiert' ? '#7fd4f5' : '#eef5fa'
  return (
    <g transform={`translate(${i * PITCH} ${topOf(i)})`} className={`par-platte ${state}`}>
      {state !== 'bruch' && <path d="M-9 28H9L6 130H-6z" fill="url(#par-pfeiler)" />}
      <g className="par-links">
        <path d="M-41 0H-1l-7 9 9 8-7 11H-41z" fill={fill} /><path d="M-41 0H-1l-2.500 3.500H-41z" fill={edge} />
      </g>
      <g className="par-rechts">
        <path d="M-1.500 0H32l9 9v19H-6.500L.5 17l-9-8z" fill={fill} /><path d="M-1.500 0H32l3.500 3.500H-4z" fill={edge} />
      </g>
      {trap && <path className="par-riss" d="m-1 0-7 9 9 8-7 11" />}
      {state === 'falle' ? <path className="par-kreuz" d="m-6-22 12 12M6-22-6-10" /> : goal && (
        <g><path d="M24 0V-44" stroke="#a9b7c4" strokeWidth="3" /><path d="M25.500-44H50l-7 8 7 8H25.500z" fill="#7fd4f5" /></g>
      )}
      {label && <text y="20" textAnchor="middle" className={label.length > 10 ? 'eng' : ''}>{label}</text>}
    </g>
  )
}

export default function View() {
  const [held, setHeld] = useState<ParcoursView | null>(null)
  const [wish, setWish] = useState(3)
  const far = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const foam = useRef<HTMLDivElement>(null)
  const figure = useRef<HTMLDivElement>(null)
  const legA = useRef<SVGGElement>(null)
  const legB = useRef<SVGGElement>(null)
  const moving = useRef(false)

  const pose = ({ at, y, legs = 0, tilt = 0 }: Pose): void => {
    const shift = (el: HTMLElement | null, units: number): void => {
      if (el) el.style.transform = `translateX(calc(var(--e) * ${(-units).toFixed(2)}))`
    }
    shift(far.current, (at + 1) * 20)
    shift(track.current, at * PITCH)
    shift(foam.current, ((at + 1) * PITCH) % 120)
    if (figure.current) figure.current.style.transform = `translateY(calc(var(--e) * ${y.toFixed(2)})) rotate(${tilt.toFixed(1)}deg)`
    if (legA.current) legA.current.style.transform = `rotate(${(-legs).toFixed(1)}deg)`
    if (legB.current) legB.current.style.transform = `rotate(${legs.toFixed(1)}deg)`
  }

  const game = useGame<ParcoursOptions, ParcoursState, ParcoursAction, ParcoursView>(parcoursEngine, {
    defaults: { level: 'mittel' },
    async present(view, clock, { action }) {
      if (action?.type === 'cashout') play('cash')
      if (action?.type !== 'step') return
      const auto = game.auto.running
      const goal = Math.min(wish, view.maxSteps)
      const old = before(view)
      const from = old.steps - 1
      const to = from + 1
      moving.current = true
      setHeld(old)
      play('tick')
      // Anlauf, Sprung über die Lücke, Landung
      await clock.tween(auto ? clamp(1000 / goal, 60, 340) : 340, auto ? 0 : 60, (t) => {
        if (t < 1 && calm()) return
        const air = clamp((t - 0.28) / 0.6, 0, 1)
        const jumping = air > 0 && air < 1
        pose({
          at: from + t * (0.65 + 0.35 * t),
          y: topOf(from) + (topOf(to) - topOf(from)) * air - 34 * 4 * air * (1 - air),
          legs: jumping ? 38 * Math.sin(air * Math.PI) : t < 1 ? 30 * Math.sin(t * Math.PI * 7) : 0,
          tilt: jumping ? 7 * Math.cos(air * Math.PI) * -1 : 0,
        })
      })
      setHeld(null)
      if (view.status === 'lost') {
        play('crash')
        await clock.tween(180, 0, (t) => pose({ at: to, y: topOf(to) + (TOP + SUNK - topOf(to)) * t * t, legs: 32 * Math.sin(t * 9), tilt: 12 * t }))
      } else play('reveal')
      moving.current = false
    },
    autoAction: (view) => ({ type: view.steps < Math.min(wish, view.maxSteps) ? 'step' : 'cashout' }),
  })
  const { options: o, auto } = game
  const locked = game.status !== 'idle' || auto.running
  const current = held ?? game.view
  // Nach dem Ende bleibt die Strecke stehen, bis eine andere Stufe gewählt wird
  const view = current && (current.status === 'open' || current.level === o.level) ? current : null
  const running = view?.status === 'open'
  const lost = view?.status === 'lost'
  const level = view?.level ?? o.level
  const maxSteps = PLATFORMS - PARCOURS_TRAPS[level]
  const steps = view?.steps ?? 0
  const target = auto.mode === 'auto' ? Math.min(wish, maxSteps) : null
  const at = lost ? steps : steps - 1

  useLayoutEffect(() => {
    if (!moving.current) pose({ at, y: lost ? TOP + SUNK : topOf(at), tilt: lost ? 12 : 0 })
  }, [at, lost])

  const step = (): void => {
    if (running && !auto.running) void game.act({ type: 'step' })
  }
  const safe = `${formatAmount(Math.round(((maxSteps - steps) * 10_000) / (PLATFORMS - steps)))} %`
  const text = !view
    ? `${PLATFORMS} Plattformen, ${PARCOURS_TRAPS[level]} ${PARCOURS_TRAPS[level] === 1 ? 'Falle' : 'Fallen'}`
    : lost
      ? 'Weggebrochen'
      : !running
        ? steps === maxSteps ? 'Ziel erreicht' : 'Ausgezahlt'
        : steps === 0 ? 'Pinsel ist bereit' : `${steps} von ${PLATFORMS}`

  return (
    <GameFrame
      id="parcours"
      locked={locked}
      stake={{ value: game.stake, onChange: game.setStake }}
      main={ladderMain({ ...game, view }, { type: 'cashout' }, 'Lauf zuerst einen Schritt')}
      secondary={running && (
        <button type="button" className="knopf akzent par-weiter num" disabled={game.status !== 'open'} onClick={step}>
          <b>Weiter</b>
          <span>hält zu {safe}<br />dann {formatMult(view.nextMult!)}</span>
        </button>
      )}
      auto={auto}
      autoControls={<Slider label="Schritte je Runde" min={1} max={maxSteps} value={target ?? 1} hint={`${target} von ${maxSteps}, Ziel ${formatMult(parcoursMult(level, target ?? 1))}`} disabled={locked} onChange={setWish} />}
      recent={game.recent}
      onSkip={game.skip}
      onNumber={(n) => n === 1 && step()}
      controls={<LevelPicker value={o.level} disabled={locked} onChange={(l) => game.setOptions({ level: l })} />}
      stage={
        <div className="par">
          <LadderHud mult={running ? view.mult : 0} nextMult={running ? view.nextMult : parcoursMult(level, 1)} note={text} />
          <ol className="par-karte" role="img" aria-label={view?.traps ? `Fallen auf Plattform ${[...view.traps].sort((a, b) => a - b).map((t) => t + 1).join(', ')}` : `${steps} von ${PLATFORMS} Plattformen geschafft`}>
            {INDEX.map((i) => (
              <li key={i} className={view?.traps?.includes(i) ? `falle ${lost && i === steps ? 'treffer' : ''}` : i < steps ? 'passiert' : i + 1 === target ? 'ziel' : ''} />
            ))}
          </ol>
          <div className="par-szene" role="img" aria-label={lost ? `Plattform ${steps + 1} ist weggebrochen` : steps > 0 ? `Pinsel steht auf Plattform ${steps}` : 'Pinsel steht am Start'}>
            <div className="par-welt" aria-hidden="true">
              <div className="par-ebene par-fern" ref={far}>
                <svg viewBox="0 0 100 275">{[0, 1, 2, 3, 4].map((i) => <g key={i} transform={`translate(${i * 356 - 170} -24)`}>{SKYLINE}</g>)}</svg>
              </div>
              <div className="par-ebene par-bahn" ref={track}>
                <svg viewBox="0 0 100 275">
                  <defs>
                    <linearGradient id="par-stahl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6f8192" /><stop offset="1" stopColor="#3a4855" /></linearGradient>
                    <linearGradient id="par-rost" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#97502e" /><stop offset="1" stopColor="#5c2c19" /></linearGradient>
                    <linearGradient id="par-pfeiler" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#4a5967" /><stop offset="0.4" stopColor="#2c3843" /><stop offset="1" stopColor="#1b242c" /></linearGradient>
                  </defs>
                  <g transform={`translate(${-PITCH} ${TOP})`}>
                    <path d="M-900 0H32l9 9v130H-900z" fill="#2c3843" /><path d="M-900 0H32l9 9v19H-900z" fill="url(#par-stahl)" /><path d="M-900 0H32l3.500 3.500H-900z" fill="#7fd4f5" />
                    <text y="20" textAnchor="middle">Start</text>
                  </g>
                  {INDEX.map((i) => {
                    const trap = view?.traps?.includes(i)
                    return (
                      <Platform
                        key={i}
                        i={i}
                        label={i < maxSteps ? formatMult(parcoursMult(level, i + 1)) : ''}
                        state={trap ? (lost && i === steps ? 'bruch' : 'falle') : i < steps ? 'passiert' : i === steps && (running || !view) ? 'naechste' : ''}
                        goal={i === (target ?? maxSteps) - 1}
                      />
                    )
                  })}
                </svg>
              </div>
              <div className="par-ebene par-figur" ref={figure}>
                <svg viewBox="-30 -110 60 114" className={view?.status === 'won' && !held ? 'jubelt' : ''}><Pinsel legA={legA} legB={legB} scared={lost} /></svg>
              </div>
              <div className="par-ebene par-schaum" ref={foam}>
                <svg viewBox="0 0 100 275">
                  {[{ y: 240, fill: '#8ea6b5' }, { y: 256, fill: '#dbe9f1' }].map(({ y, fill }, row) => (
                    <g key={fill} fill={fill} transform={`translate(${-840 + row * 44} ${y})`}>
                      {Array.from({ length: 24 }, (_, n) => FOAM.map(([x, dy, r]) => <circle key={`${n}-${x}`} cx={n * 120 + x} cy={dy} r={r} />))}
                      <path d="M0 20H2880V60H0z" />
                    </g>
                  ))}
                </svg>
              </div>
            </div>
            <ResultBadge result={view && !running ? game.last : null} />
          </div>
        </div>
      }
    />
  )
}
