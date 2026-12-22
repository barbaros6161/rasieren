import { useState, type CSSProperties } from 'react'
import { announce } from '../../app/store.ts'
import { play } from '../../core/audio/audio.ts'
import { formatMult } from '../../core/money/money.ts'
import { Slider } from '../../ui/controls.tsx'
import { GameFrame, ResultBadge } from '../shared/GameFrame.tsx'
import { LadderHud, ladderMain } from '../shared/ladder.tsx'
import { useGame } from '../shared/useGame.ts'
import { HAND_LABEL, RPS_MAX_WINS, rpsEngine, rpsMult, type Duel, type Hand, type RpsAction, type RpsOptions, type RpsState, type RpsView } from './engine.ts'
import { CaseIcon, HandIcon } from './symbols.tsx'
import './rps.css'

const HANDS: readonly Hand[] = [0, 1, 2]
const SEQUENCE = 10
const HISTORY = 7
const DEFAULTS: RpsOptions = {}

/** Begründung nach der stärkeren Hand */
const REASON = ['Schere schneidet Papier', 'Stein macht Schere stumpf', 'Papier wickelt Stein ein'] as const
const VERDICT = {
  win: { label: 'Sieg', css: 'gewinn', mark: 'm3 8.500 3.500 3.500L13 4.500' },
  draw: { label: 'Unentschieden', css: 'neutral', mark: 'M3 5.800h10M3 10.200h10' },
  loss: { label: 'Niederlage', css: 'verlust', mark: 'm4 4 8 8M12 4l-8 8' },
} as const
const reasonOf = (d: Duel): string => (d.result === 'draw' ? `zweimal ${HAND_LABEL[d.mine]}` : REASON[d.result === 'win' ? d.mine : d.theirs])

/** Stand vor dem letzten Duell. Er bleibt sichtbar, bis der Gegner aufdeckt. */
function beforeLast(view: RpsView): RpsView {
  const duels = view.duels.slice(0, -1)
  const wins = duels.filter((d) => d.result === 'win').length
  return { duels, wins, status: 'open', mult: rpsMult(wins), nextMult: rpsMult(wins + 1) }
}

const Mark = ({ result }: { result: Duel['result'] }) => (
  <svg className={`rps-zeichen ${VERDICT[result].css}`} viewBox="0 0 16 16" aria-hidden="true"><path d={VERDICT[result].mark} /></svg>
)

/** Eine Seite der Arena. Ohne Hand bleibt das Etui zu. */
function Side({ name, hand, round, state }: { name: string; hand: Hand | null; round: number; state: string }) {
  return (
    <div className={`rps-seite ${state}`}>
      <span className="rps-name">{name}</span>
      <div className="rps-hand" key={hand === null ? 'zu' : round}>{hand === null ? <CaseIcon /> : <HandIcon hand={hand} />}</div>
      <span className="rps-name">{hand === null ? '' : HAND_LABEL[hand]}</span>
    </div>
  )
}

export default function View() {
  /** Meine Hand, solange beide ausholen */
  const [swing, setSwing] = useState<Hand | null>(null)
  /** Dauer eines Schwungs in Millisekunden */
  const [pace, setPace] = useState(180)
  const [sequence, setSequence] = useState<Hand[]>([])
  const [goal, setGoal] = useState(1)
  /** Beendete Runde, die nach einer Änderung der Folge nicht mehr gezeigt wird */
  const [cleared, setCleared] = useState<RpsView | null>(null)
  const game = useGame<RpsOptions, RpsState, RpsAction, RpsView>(rpsEngine, {
    defaults: DEFAULTS,
    async present(next, clock, { action, finished }) {
      if (action?.type === 'cashout') play('cash')
      if (action?.type !== 'throw') return
      setSwing(action.hand)
      // In einer Serie teilen sich alle Hände die Zeit einer Runde. Viele Unentschieden laufen ganz schnell durch.
      const auto = game.auto.running
      const step = !auto ? 500 : next.duels.length > goal * 2 ? 40 : Math.min(500, 450 / goal)
      setPace(step * 0.36)
      await clock.wait(step * 0.72, auto ? 0 : 60)
      setSwing(null)
      const d = next.duels.at(-1)!
      play(d.result === 'win' ? 'reveal' : d.result === 'draw' ? 'tick' : 'crash')
      if (!finished) announce(`Gegner zeigt ${HAND_LABEL[d.theirs]}. ${VERDICT[d.result].label}, ${next.wins} Siege.`)
      await clock.wait(d.result === 'loss' ? 220 : step * 0.28, auto ? 0 : 30)
    },
    autoAction: (v) => (v.wins >= goal ? { type: 'cashout' } : { type: 'throw', hand: sequence[v.duels.length % sequence.length]! }),
  })
  const { auto, status } = game
  const current = game.view === cleared ? null : game.view
  const view = swing !== null && current ? beforeLast(current) : current
  const running = view?.status === 'open'
  const autoMode = auto.mode === 'auto'
  const picking = autoMode && status === 'idle' && !auto.running
  const throwing = running && status === 'open' && !auto.running
  const locked = status !== 'idle' || auto.running

  const duels = view?.duels ?? []
  const last = swing === null ? duels.at(-1) : undefined
  const round = swing === null ? duels.length - 1 : duels.length
  const full = sequence.length === SEQUENCE
  const editSequence = (next: Hand[]): void => {
    setSequence(next)
    setCleared(game.view)
  }
  const press = (hand: Hand): void => {
    if (picking && !full) editSequence([...sequence, hand])
    else if (throwing) void game.act({ type: 'throw', hand })
  }
  const hint = picking
    ? sequence.length ? 'Ein Tipp auf einen Eintrag entfernt ihn' : 'Tippe unten deine Handfolge an'
    : swing !== null || auto.running ? ' ' : running ? 'Wähle deine Hand' : 'Setze zuerst, dann wähle deine Hand'

  return (
    <GameFrame
      id="schere-stein-papier"
      locked={locked}
      stake={{ value: game.stake, onChange: game.setStake }}
      main={ladderMain({ ...game, view }, { type: 'cashout' }, duels.length ? 'Wähle noch einmal' : 'Wähle deine Hand')}
      auto={auto}
      autoBlocked={sequence.length === 0 ? 'Tippe zuerst eine Handfolge an' : null}
      autoControls={
        <div className="rps-vorwahl">
          <Slider label="Auszahlen nach" min={1} max={RPS_MAX_WINS} value={goal} hint={`${goal} ${goal === 1 ? 'Sieg' : 'Siegen'}, ${formatMult(rpsMult(goal))}`} disabled={locked} onChange={setGoal} />
          <button type="button" className="knopf geist" disabled={locked || sequence.length === 0} onClick={() => editSequence([])}>Folge leeren</button>
        </div>
      }
      recent={game.recent}
      onSkip={game.skip}
      onNumber={(n) => { if (n <= 3) press((n - 1) as Hand) }}
      stage={
        <div className={`rps ${autoMode ? 'mit-folge' : ''}`}>
          <LadderHud
            mult={running ? view.mult : 0}
            nextMult={running ? view.nextMult : rpsMult(1)}
            note={view ? `${view.wins} von ${auto.running ? goal : RPS_MAX_WINS} Siegen` : undefined}
          />
          <div className={`rps-arena ${swing === null ? '' : 'holt-aus'}`} style={{ '--schwung': `${pace}ms` } as CSSProperties}>
            <Side name="Du" hand={swing ?? last?.mine ?? null} round={round} state={last ? { win: 'vorn', draw: 'gleich', loss: 'geschlagen' }[last.result] : ''} />
            <Side name="Gegner" hand={last?.theirs ?? null} round={round} state={last ? { win: 'geschlagen', draw: 'gleich', loss: 'vorn' }[last.result] : ''} />
            <ResultBadge result={current && !running ? game.last : null} />
          </div>
          <p className="rps-urteil">
            {last && !picking ? <><Mark result={last.result} /><b className={VERDICT[last.result].css}>{VERDICT[last.result].label}</b><span>{reasonOf(last)}</span></> : hint}
          </p>
          {autoMode ? (
            <ol className="rps-folge" aria-label="Handfolge">
              {Array.from({ length: SEQUENCE }, (_, i) => {
                const hand = sequence[i]
                if (hand === undefined) return <li key={i} className="num" aria-hidden="true">{i + 1}</li>
                return (
                  <li key={i}>
                    <button
                      type="button"
                      className={auto.running && running && duels.length % sequence.length === i ? 'dran' : ''}
                      aria-label={`${i + 1}. ${HAND_LABEL[hand]}, entfernen`}
                      aria-disabled={!picking}
                      onClick={(e) => {
                        if (!picking) return
                        e.stopPropagation()
                        editSequence(sequence.filter((_, k) => k !== i))
                      }}
                    >
                      <small className="num">{i + 1}</small>
                      <HandIcon hand={hand} />
                    </button>
                  </li>
                )
              })}
            </ol>
          ) : (
            <ol className="rps-verlauf" aria-label="Letzte Duelle, das neueste zuerst">
              {Array.from({ length: HISTORY }, (_, i) => {
                const d = duels[duels.length - 1 - i]
                if (!d) return <li key={-i} aria-hidden="true" />
                return (
                  <li key={duels.length - i} className="belegt">
                    <span className="sr">{`${HAND_LABEL[d.mine]} gegen ${HAND_LABEL[d.theirs]}: ${VERDICT[d.result].label}`}</span>
                    <HandIcon hand={d.mine} />
                    <HandIcon hand={d.theirs} />
                    <Mark result={d.result} />
                  </li>
                )
              })}
            </ol>
          )}
          <div className="rps-haende" role="group" aria-label="Deine Hand">
            {HANDS.map((hand) => (
              <button
                key={hand}
                type="button"
                className={swing === hand ? 'gewaehlt' : ''}
                aria-label={picking ? `${HAND_LABEL[hand]} zur Folge hinzufügen` : HAND_LABEL[hand]}
                aria-disabled={picking ? full : !throwing}
                onClick={(e) => { if (picking || throwing) e.stopPropagation(); press(hand) }}
              >
                <HandIcon hand={hand} />
                <span>{HAND_LABEL[hand]}</span>
                <kbd className="num" aria-hidden="true">{hand + 1}</kbd>
              </button>
            ))}
          </div>
        </div>
      }
    />
  )
}
