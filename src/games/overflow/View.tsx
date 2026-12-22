import { useLayoutEffect, useRef, useState } from 'react'
import { play } from '../../core/audio/audio.ts'
import { clamp, formatMult } from '../../core/money/money.ts'
import { Slider } from '../../ui/controls.tsx'
import { GameFrame, ResultBadge } from '../shared/GameFrame.tsx'
import { LadderHud, ladderMain, LevelPicker } from '../shared/ladder.tsx'
import { useGame } from '../shared/useGame.ts'
import { OVERFLOW_CHANCES, overflowEngine, overflowMult, type OverflowAction, type OverflowOptions, type OverflowState, type OverflowView } from './engine.ts'
import './overflow.css'

/** Mitte der Schale und Höhen im 330er Raster */
const CX = 112
const EMPTY = 288
const markY = (share: number): number => 262 - share * 180
/** Schaumhöhe: Eine leere Schale liegt knapp unter der ersten Marke */
const foamY = (share: number, steps: number): number => (share * steps < 1 ? EMPTY + (markY(1 / steps) - EMPTY) * share * steps : markY(share))

const INNER = 'M23 74H201C201 168 187 268 138 268H86C37 268 23 168 23 74Z'
const CLOUD = [[14, 13], [32, 17], [54, 13], [72, 18], [96, 14], [114, 19], [138, 14], [156, 18], [176, 13], [194, 17], [212, 13]] as const
const BUBBLES = [[42, 46, 5], [70, 30, 3.5], [92, 62, 6], [128, 38, 4], [150, 58, 5], [172, 34, 3.5], [110, 92, 4], [66, 88, 5], [146, 104, 4], [92, 124, 5], [126, 138, 3.5]] as const
const DOME = [[12, 0, 13], [30, -6, 17], [54, -14, 20], [82, -21, 23], [114, -25, 25], [146, -20, 23], [172, -12, 20], [196, -5, 17], [213, 1, 13]] as const
const DRIPS = [[11, 23, 104], [38, 19, 46], [152, 19, 60], [179, 29, 146]] as const
const PUDDLE = [[-54, 11], [-36, 14], [-16, 10], [22, 9], [40, 13], [62, 18], [84, 14], [100, 9]] as const

/** Zustand vor der gerade laufenden Füllung. Er bleibt sichtbar, bis das Ergebnis dran ist. */
function before(view: OverflowView): OverflowView {
  const fills = view.status === 'lost' ? view.fills : view.fills - 1
  return { ...view, status: 'open', fills, mult: overflowMult(view.level, fills), nextMult: overflowMult(view.level, fills + 1), nextChance: OVERFLOW_CHANCES[view.level][fills]! }
}

export default function View() {
  const [held, setHeld] = useState<OverflowView | null>(null)
  const [wish, setWish] = useState(3)
  const foam = useRef<SVGGElement>(null)
  const jet = useRef<SVGGElement>(null)
  const needle = useRef<SVGGElement>(null)
  /** Aktueller Füllstand der Zeichnung von 0 bis 1 und ob gerade eine Animation läuft */
  const drawn = useRef({ share: 0, moving: false })

  const pose = (share: number, steps: number, flow: number): void => {
    drawn.current.share = share
    const y = foamY(share, steps)
    if (foam.current) foam.current.style.transform = `translateY(${y}px)`
    if (needle.current) needle.current.style.transform = `translateY(${Math.min(markY(0), y)}px)`
    if (jet.current) {
      jet.current.style.opacity = flow > 0 ? '1' : '0'
      if (flow > 0) jet.current.style.transform = `translateY(46px) scaleY(${(flow * (y - 38)) / 200})`
    }
  }

  const game = useGame<OverflowOptions, OverflowState, OverflowAction, OverflowView>(overflowEngine, {
    defaults: { level: 'mittel' },
    async present(view, clock, { action }) {
      const { steps } = view
      const auto = game.auto.running
      const goal = Math.min(wish, steps)
      drawn.current.moving = true
      if (action === null) {
        const from = drawn.current.share
        await clock.tween(auto ? 90 : 160, 0, (t) => pose(from * (1 - t), steps, 0))
      } else if (action.type === 'cashout') play('cash')
      else {
        const old = before(view)
        const from = old.fills / steps
        const to = (old.fills + 1) / steps
        setHeld(old)
        play('reel')
        await clock.tween(auto ? clamp(1000 / goal, 70, 320) : 320, auto ? 0 : 60, (t) => {
          const rise = clamp((t - 0.18) / 0.82, 0, 1)
          pose(from + (to - from) * (1 - (1 - rise) ** 2), steps, clamp(t / 0.22, 0, 1))
        })
        setHeld(null)
        if (view.status === 'lost') {
          play('crash')
          await clock.tween(160, 0, (t) => pose(to + (1 - to) * (1 - (1 - t) ** 3), steps, 0))
        } else play('reveal')
        pose(view.status === 'lost' ? 1 : to, steps, 0)
      }
      drawn.current.moving = false
    },
    autoAction: (view) => ({ type: view.fills < Math.min(wish, view.steps) ? 'fill' : 'cashout' }),
  })
  const { options: o, auto } = game
  const locked = game.status !== 'idle' || auto.running
  const current = held ?? game.view
  // Nach dem Ende bleibt die Schale stehen, bis eine andere Stufe gewählt wird
  const view = current && (current.status === 'open' || current.level === o.level) ? current : null
  const running = view?.status === 'open'
  const lost = view?.status === 'lost'
  const level = view?.level ?? o.level
  const steps = OVERFLOW_CHANCES[level].length
  const fills = view?.fills ?? 0
  const target = auto.mode === 'auto' ? Math.min(wish, steps) : null
  const rest = lost ? 1 : fills / steps

  useLayoutEffect(() => {
    if (!drawn.current.moving) pose(rest, steps, 0)
  }, [rest, steps])

  const fill = (): void => {
    if (running && !auto.running) void game.act({ type: 'fill' })
  }
  const text = !view
    ? `${steps} Füllungen bis zum Rand`
    : lost
      ? `Übergelaufen bei Füllung ${fills + 1}`
      : !running
        ? fills === steps ? 'Randvoll gefüllt' : `Ausgezahlt nach ${fills} ${fills === 1 ? 'Füllung' : 'Füllungen'}`
        : `Die nächste Füllung hält zu ${view.nextChance} %`

  return (
    <GameFrame
      id="ueberlauf"
      locked={locked}
      stake={{ value: game.stake, onChange: game.setStake }}
      main={ladderMain({ ...game, view }, { type: 'cashout' }, 'Fülle zuerst einmal')}
      secondary={running && (
        <button type="button" className="knopf akzent ueb-fuellen num" disabled={game.status !== 'open'} onClick={fill}>
          <b>Füllen</b>
          <span>hält zu {view.nextChance} %<br />dann {formatMult(view.nextMult!)}</span>
        </button>
      )}
      auto={auto}
      autoControls={<Slider label="Füllungen je Runde" min={1} max={steps} value={target ?? 1} hint={`${target} von ${steps}, Ziel ${formatMult(overflowMult(level, target ?? 1))}`} disabled={locked} onChange={setWish} />}
      recent={game.recent}
      onSkip={game.skip}
      onNumber={(n) => n === 1 && fill()}
      controls={<LevelPicker value={o.level} disabled={locked} onChange={(l) => game.setOptions({ level: l })} />}
      stage={
        <div className="ueb">
          <LadderHud mult={running ? view.mult : 0} nextMult={running ? view.nextMult : overflowMult(level, 1)} note={running ? `${fills} von ${steps}` : undefined} />
          <div className="ueb-szene">
            <div className="ueb-bild">
              <svg viewBox="0 0 330 322" role="img" aria-label={lost ? 'Die Schale ist übergelaufen' : `Rasierschale mit ${fills} von ${steps} Füllungen`}>
                <defs>
                  <linearGradient id="ueb-schaum" gradientUnits="userSpaceOnUse" x1="0" y1="-20" x2="0" y2="170">
                    <stop offset="0" stopColor="#ffffff" /><stop offset="0.35" stopColor="#e6f2f8" /><stop offset="1" stopColor="#b4cfdd" />
                  </linearGradient>
                  <linearGradient id="ueb-stahl" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#eaf2f8" /><stop offset="0.35" stopColor="#a9b7c4" /><stop offset="1" stopColor="#4d5b68" />
                  </linearGradient>
                  <linearGradient id="ueb-glas" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0" stopColor="#bfe6f8" stopOpacity="0.3" /><stop offset="0.3" stopColor="#7fb4cc" stopOpacity="0.08" /><stop offset="0.8" stopColor="#7fb4cc" stopOpacity="0.06" /><stop offset="1" stopColor="#bfe6f8" stopOpacity="0.24" />
                  </linearGradient>
                  <linearGradient id="ueb-tisch" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#2a3742" /><stop offset="0.12" stopColor="#1b252e" /><stop offset="1" stopColor="#10161c" />
                  </linearGradient>
                  <clipPath id="ueb-innen"><path d={INNER} /></clipPath>
                  <clipPath id="ueb-aussen"><path d="M-40 72H264V284H-40z" /></clipPath>
                </defs>

                <path d="M-900 284H1300V900H-900z" fill="url(#ueb-tisch)" />
                <path d="M-900 284H1300" stroke="#5f7385" strokeWidth="1" />
                <ellipse cx={CX} cy="287" rx="88" ry="6" fill="#06090c" opacity="0.55" />

                {/* Schaumhahn */}
                <path d="M-900 20H92Q112 20 112 38" fill="none" stroke="#33404c" strokeWidth="17" />
                <path d="M-900 17H93Q115 17 115 38" fill="none" stroke="#7b8c9b" strokeWidth="9" />
                <path d="M-900 14.500H94Q117.500 14.500 117.500 38" fill="none" stroke="#dbe7ef" strokeWidth="2" />
                <path d="M99 36h26v9l-3 3h-20l-3-3z" fill="#7fd4f5" />
                <path d="M99 36h26v3H99z" fill="#d9f5ff" />

                {/* Schale: Rückwand, Schaum, Glas */}
                <path d={INNER} fill="#0c141a" opacity="0.7" />
                <g ref={jet} className="ueb-strahl">
                  <path d="M104 0h16c3 34-3 66 0 100s-3 66 0 100h-16c3-34-3-66 0-100s-3-66 0-100z" fill="#dcebf3" />
                  <path d="M107 0h6c3 34-3 66 0 100s-3 66 0 100h-6c3-34-3-66 0-100s-3-66 0-100z" fill="#fff" />
                </g>
                <g clipPath="url(#ueb-innen)">
                  <g ref={foam}>
                    <path d="M0 4h230v220H0z" fill="url(#ueb-schaum)" />
                    {CLOUD.map(([x, r], i) => <circle key={x} cx={x} cy={i % 2 ? 7 : 5} r={r} fill="url(#ueb-schaum)" />)}
                    {CLOUD.map(([x, r], i) => <path key={x} d={`M${x - r * 0.6} ${(i % 2 ? 7 : 5) - r * 0.45}a${r * 0.75} ${r * 0.75} 0 0 1 ${r * 0.9} ${-r * 0.25}`} fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />)}
                    {BUBBLES.map(([x, y, r]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="#fff" fillOpacity="0.4" stroke="#9fc0d0" strokeOpacity="0.55" />)}
                  </g>
                </g>
                <path d={INNER} fill="url(#ueb-glas)" stroke="#9fc4d6" strokeOpacity="0.75" strokeWidth="3" />
                <path d="M37 92C39 156 48 222 69 252" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="6" strokeLinecap="round" />
                <path d="M187 96C186 144 180 184 171 214" fill="none" stroke="#fff" strokeOpacity="0.3" strokeWidth="3" strokeLinecap="round" />
                <path d="M78 268h68l10 16H68z" fill="url(#ueb-stahl)" />
                <path d="M14 66h190l6 6v5H14z" fill="url(#ueb-stahl)" />

                {lost && (
                  <g className="ueb-schwall">
                    <g transform="translate(112 284)"><g className="ueb-pfuetze">{PUDDLE.map(([x, r]) => <ellipse key={x} cx={x} cy={2 - r * 0.35} rx={r * 1.15} ry={r * 0.7} fill={r > 12 ? '#e6f2f8' : '#c6dbe6'} />)}</g></g>
                    <g clipPath="url(#ueb-aussen)">
                      {DRIPS.map(([x, w, h], i) => (
                        <g key={x} className="ueb-lauf" style={{ animationDelay: `${170 + i * 35}ms` }}>
                          <rect x={x} y={72 - w} width={w} height={h + w} rx={w / 2} fill="#cfe2ec" />
                          <rect x={x} y={72 - w} width={w * 0.66} height={h + w - 4} rx={w / 3} fill="#f2f9fc" />
                        </g>
                      ))}
                    </g>
                    <g transform="translate(112 74)">
                      <g className="ueb-kuppel">
                        {DOME.map(([x, y, r]) => <circle key={x} cx={x - CX} cy={y + 4} r={r} fill="#c3d9e5" />)}
                        {DOME.map(([x, y, r]) => <circle key={x} cx={x - CX - 1} cy={y - 1} r={r * 0.94} fill="#f7fcff" />)}
                        <rect x="-98" y="-22" width="196" height="30" rx="8" fill="#f7fcff" />
                      </g>
                    </g>
                  </g>
                )}

                {/* Skala mit Marken auf Höhe des Füllstands */}
                <path d="M222 74V268" stroke="#3a4653" strokeWidth="2" />
                {target !== null && <path d={`M24 ${markY(target / steps)}H218`} stroke="#0b0e12" strokeOpacity="0.55" strokeWidth="3" />}
                {target !== null && <path d={`M24 ${markY(target / steps)}H218`} stroke="#7fd4f5" strokeWidth="1.500" strokeDasharray="6 4" />}
                {OVERFLOW_CHANCES[level].map((_, i) => {
                  const n = i + 1
                  const y = markY(n / steps)
                  const label = formatMult(overflowMult(level, n))
                  const state = n <= fills ? 'voll' : n === fills + 1 && lost ? 'ueber' : n === fills + 1 && (running || !view) ? 'naechste' : ''
                  return (
                    <g key={n} className={`ueb-marke ${state}`} transform={`translate(222 ${y})`}>
                      {n === target && <rect x="8" y="-8.500" width={label.length * 6.8 + 9} height="17" rx="3" />}
                      <path d="M-5 0H6" />
                      <text x="13" y="4.200">{label}</text>
                      {state === 'ueber' && <path d="M95-4l8 8M103-4l-8 8" />}
                    </g>
                  )
                })}
                <g ref={needle}><path d="M208-6l12 6-12 6z" fill="#fff" stroke="#0b0e12" strokeWidth="1.500" /></g>
              </svg>
              <ResultBadge result={view && !running ? game.last : null} />
            </div>
            <p className="ueb-text num">{text}</p>
          </div>
        </div>
      }
    />
  )
}
