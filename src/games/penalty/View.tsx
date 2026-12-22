import { useState, type CSSProperties } from 'react'
import { announce } from '../../app/store.ts'
import { play } from '../../core/audio/audio.ts'
import { formatMult } from '../../core/money/money.ts'
import { Icon } from '../../ui/Icon.tsx'
import { GameFrame, ResultBadge } from '../shared/GameFrame.tsx'
import { LadderHud, ladderMain, LevelPicker } from '../shared/ladder.tsx'
import { useGame } from '../shared/useGame.ts'
import { PENALTY_COVERED, PENALTY_SHOTS, PENALTY_ZONES, penaltyEngine, penaltyMult, type PenaltyAction, type PenaltyOptions, type PenaltyState, type PenaltyView, type Shot } from './engine.ts'
import { MiniGoal, Scene, ZONE_BOX, ZONE_LABEL, type Flight } from './scene.tsx'
import './penalty.css'

const DEFAULTS: PenaltyOptions = { level: 'leicht' }
const SLOTS = Array.from({ length: PENALTY_SHOTS }, (_, i) => i)

/** Stand vor dem letzten Schuss. Er bleibt sichtbar, bis der Ball angekommen ist. */
function beforeLast(view: PenaltyView): PenaltyView {
  const goals = view.shots.length - 1
  return { level: view.level, shots: view.shots.slice(0, -1), goals, status: 'open', mult: penaltyMult(view.level, goals), nextMult: penaltyMult(view.level, goals + 1) }
}

const Mark = ({ goal }: { goal: boolean }) => (
  <svg className={`penalty-zeichen ${goal ? 'gewinn' : 'verlust'}`} viewBox="0 0 16 16" aria-hidden="true"><path d={goal ? 'm3 8.500 3.500 3.500L13 4.500' : 'm4 4 8 8M12 4l-8 8'} /></svg>
)
const shotText = (s: Shot): string => `${ZONE_LABEL[s.zone]}, ${s.goal ? 'Tor' : 'gehalten'}`

export default function View() {
  const [flight, setFlight] = useState<Flight>(null)
  const [plan, setPlan] = useState<number[]>([])
  /** Beendete Runde, die nach einer Änderung nicht mehr im Tor stehen soll */
  const [cleared, setCleared] = useState<PenaltyView | null>(null)
  const game = useGame<PenaltyOptions, PenaltyState, PenaltyAction, PenaltyView>(penaltyEngine, {
    defaults: DEFAULTS,
    async present(next, clock, { action, finished }) {
      if (action?.type === 'cashout') play('cash')
      if (action?.type !== 'shoot') return
      play('tick')
      // Ohne Bewegung stünde das Ergebnis schon im Tor, bevor die Wartezeit um ist
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) clock.skip()
      // In einer Serie teilen sich alle Schüsse die Zeit einer Runde
      const auto = game.auto.running
      const step = auto ? Math.min(540, 1000 / plan.length) : 540
      setFlight({ ms: clock.turbo ? 70 : step * 0.74 })
      await clock.wait(step * 0.74, auto ? 0 : 70)
      setFlight(null)
      const shot = next.shots.at(-1)!
      play(shot.goal ? 'reveal' : 'crash')
      if (!finished) announce(`${shotText(shot)}. ${next.goals} von ${PENALTY_SHOTS}.`)
      await clock.wait(shot.goal ? step * 0.26 : 220, auto ? 0 : 30)
    },
    autoAction: (v) => (v.shots.length < plan.length ? { type: 'shoot', zone: plan[v.shots.length]! } : { type: 'cashout' }),
  })
  const { options: o, auto, status } = game
  const current = game.view === cleared ? null : game.view
  const view = flight && current ? beforeLast(current) : current
  const running = view?.status === 'open'
  const autoMode = auto.mode === 'auto'
  const picking = autoMode && status === 'idle' && !auto.running
  const shooting = running && status === 'open' && !auto.running
  const locked = status !== 'idle' || auto.running

  const shots = view?.shots ?? []
  const landed = flight ? undefined : shots.at(-1)
  const full = plan.length === PENALTY_SHOTS
  const target = auto.running ? plan.length : PENALTY_SHOTS
  const editPlan = (next: number[]): void => {
    setPlan(next)
    setCleared(game.view)
  }
  const press = (zone: number): void => {
    if (picking && !full) editPlan([...plan, zone])
    else if (shooting) void game.act({ type: 'shoot', zone })
  }

  return (
    <GameFrame
      id="elfmeter"
      locked={locked}
      stake={{ value: game.stake, onChange: game.setStake }}
      main={ladderMain({ ...game, view }, { type: 'cashout' }, 'Wähle eine Zone')}
      auto={auto}
      autoBlocked={plan.length === 0 ? 'Tippe zuerst Zonen im Tor an' : null}
      autoControls={
        <div className="penalty-vorwahl">
          <span className="num">{plan.length === 0 ? 'Noch kein Schuss geplant' : `${plan.length} ${plan.length === 1 ? 'Schuss' : 'Schüsse'}, Ziel ${formatMult(penaltyMult(o.level, plan.length))}`}</span>
          <button type="button" className="knopf geist" disabled={locked || plan.length === 0} onClick={() => editPlan([])}>Leeren</button>
        </div>
      }
      recent={game.recent}
      onSkip={game.skip}
      onNumber={(n) => { if (n <= PENALTY_ZONES) press(n - 1) }}
      controls={<LevelPicker value={o.level} disabled={locked} onChange={(level) => { game.setOptions({ level }); setCleared(game.view) }} />}
      stage={
        <div className={`penalty ${autoMode ? 'mit-plan' : ''}`}>
          <LadderHud
            mult={running ? view.mult : 0}
            nextMult={running ? view.nextMult : penaltyMult(o.level, 1)}
            note={running ? `Schuss ${shots.length + 1} von ${target}` : view ? `${view.goals} von ${target} Toren` : undefined}
          />
          <div className="penalty-platz">
            <Scene shot={current?.shots.at(-1) ?? null} flight={flight} keepers={PENALTY_COVERED[current?.level ?? o.level]} />
            <div role="group" aria-label="Zonen im Tor" className={landed ? 'penalty-danach' : ''}>
              {ZONE_LABEL.map((label, zone) => {
                const [x, y, w, h] = ZONE_BOX[zone]!
                const seen = landed && (landed.covered.includes(zone) ? ', war gedeckt' : ', war frei')
                return (
                  <button
                    key={label}
                    type="button"
                    className="penalty-zone"
                    style={{ '--x': `${x / 3.4}%`, '--y': `${y / 2.26}%`, '--w': `${w / 3.4}%`, '--h': `${h / 2.26}%` } as CSSProperties}
                    aria-label={picking ? `${label} zur Folge hinzufügen` : `${label}${seen ?? ''}`}
                    aria-disabled={picking ? full : !shooting}
                    onClick={(e) => { if (picking || shooting) e.stopPropagation(); press(zone) }}
                  >
                    <span className="num" aria-hidden="true">{zone + 1}</span>
                  </button>
                )
              })}
            </div>
            {landed && <p className={`penalty-urteil ${landed.goal ? 'gewinn' : 'verlust'}`}><Mark goal={landed.goal} />{landed.goal ? 'Tor!' : 'Gehalten'}</p>}
            <ResultBadge result={current && !running ? game.last : null} />
          </div>
          <ol className="penalty-leiste" aria-label={autoMode ? 'Geplante Schüsse' : 'Schüsse dieser Runde'}>
            {SLOTS.map((i) => {
              const shot = autoMode && !auto.running ? undefined : shots[i]
              const zone = shot?.zone ?? (autoMode ? plan[i] : undefined)
              const next = running && shots.length === i && (!autoMode || i < plan.length)
              const css = `${next ? 'dran' : ''} ${shot ? (shot.goal ? 'tor' : 'gehalten') : ''}`
              if (zone === undefined) return <li key={i} className={`num ${css}`} aria-label={`Schuss ${i + 1} offen`}>{i + 1}</li>
              const inner = <>{autoMode && <small className="num">{i + 1}</small>}<MiniGoal zone={zone} />{shot && <Mark goal={shot.goal} />}</>
              return (
                <li key={i} className={`belegt ${css}`}>
                  {picking ? (
                    <button type="button" aria-label={`Schuss ${i + 1}: ${ZONE_LABEL[zone]}, entfernen`} onClick={(e) => { e.stopPropagation(); editPlan(plan.filter((_, k) => k !== i)) }}>{inner}<Icon name="close" size={14} /></button>
                  ) : (
                    <><span className="sr">{`Schuss ${i + 1}: ${shot ? shotText(shot) : ZONE_LABEL[zone]}`}</span>{inner}</>
                  )}
                </li>
              )
            })}
          </ol>
        </div>
      }
    />
  )
}
