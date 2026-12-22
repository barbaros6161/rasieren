import { useLayoutEffect, useRef, useState } from 'react'
import { play } from '../../core/audio/audio.ts'
import { RANK_LABEL, type Card } from '../../core/engine/cards.ts'
import { formatAmount, formatMult } from '../../core/money/money.ts'
import { GameFrame, ResultBadge } from '../shared/GameFrame.tsx'
import { ladderMain } from '../shared/ladder.tsx'
import { PlayingCard } from '../shared/PlayingCard.tsx'
import { useGame } from '../shared/useGame.ts'
import { hiloChoices, hiloEngine, hiloHit, type HiloAction, type HiloChoice, type HiloOptions, type HiloState, type HiloStep, type HiloView } from './engine.ts'
import './hilo.css'

const DEFAULTS: HiloOptions = {}
/** Ohne Bewegung erscheint die neue Karte direkt an ihrem Platz */
const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches
const RANKS = Array.from({ length: 13 }, (_, i) => i + 1)

type Sign = 'hoch' | 'tief' | 'gleich' | 'weiter'
const SIGN: Record<Sign, string> = {
  hoch: 'M12 4 20 13H15V20H9V13H4z',
  tief: 'M12 20 4 11H9V4H15V11H20z',
  gleich: 'M4 7H20V11H4zM4 14H20V18H4z',
  weiter: 'M4 5 12 12 4 19zM12 5 20 12 12 19z',
}
const signOf = (label: string): Sign => (label.startsWith('Höher') ? 'hoch' : label.startsWith('Tiefer') ? 'tief' : 'gleich')
const SignIcon = ({ sign }: { sign: Sign }) => <svg className="hl-zeichen" viewBox="0 0 24 24" aria-hidden="true"><path d={SIGN[sign]} fill="currentColor" /></svg>

/** Wie eine Karte in den Verlauf kam */
function markOf(steps: HiloStep[], i: number): { sign: Sign; text: string } | null {
  const { via, hit } = steps[i]!
  if (via === 'start') return null
  if (via === 'skip') return { sign: 'weiter', text: 'übersprungen' }
  const { label } = hiloChoices(steps[i - 1]!.card.rank)[via]
  return { sign: signOf(label), text: `${label} getippt, ${hit ? 'richtig' : 'falsch'}` }
}

/** Zustand vor der gerade aufgedeckten Karte. Er bleibt sichtbar, bis sie offen liegt. */
interface Deal {
  old: HiloView | null
  card: Card
  open: boolean
}

export default function View() {
  const [deal, setDeal] = useState<Deal | null>(null)
  const deck = useRef<HTMLDivElement>(null)
  const place = useRef<HTMLDivElement>(null)
  const flying = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLOListElement>(null)
  const shown = useRef<HiloView | null>(null)

  const game = useGame<HiloOptions, HiloState, HiloAction, HiloView>(hiloEngine, {
    defaults: DEFAULTS,
    async present(view, clock, { action }) {
      if (action?.type === 'cashout') {
        play('cash')
        return
      }
      const card = view.steps.at(-1)!.card
      const old = action === null ? null : shown.current
      const from = deck.current!.getBoundingClientRect()
      const to = place.current!.getBoundingClientRect()
      const dx = from.left + from.width / 2 - to.left - to.width / 2
      const small = from.width / to.width
      const move = (transform: string): void => {
        if (flying.current && !calm()) flying.current.style.transform = transform
      }
      setDeal({ old, card, open: false })
      play('tick')
      await clock.tween(190, 40, (t) => {
        const e = 1 - (1 - t) ** 3
        move(`translateX(${dx * (1 - e)}px) scale(${small + (1 - small) * e})`)
      })
      await clock.tween(90, 10, (t) => move(`scaleX(${Math.max(0.02, 1 - t)})`))
      setDeal({ old, card, open: true })
      await clock.tween(130, 10, (t) => move(`scaleX(${Math.max(0.02, 1 - (1 - t) ** 2)})`))
      setDeal(null)
      if (view.status !== 'lost') play('reveal')
    },
  })
  const view = deal ? deal.old : game.view
  const running = view?.status === 'open'
  const lost = view?.status === 'lost'
  const steps = view?.steps ?? []
  const open = steps.at(-1)
  const ready = running && game.status === 'open'

  useLayoutEffect(() => {
    shown.current = view
  })
  // Neue Karten immer in den sichtbaren Bereich holen
  useLayoutEffect(() => {
    const el = track.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [steps.length])

  const guess = (side: 'a' | 'b'): void => {
    if (running) void game.act({ type: 'guess', side })
  }
  const skipCard = (): void => {
    if (running && view.skipsLeft > 0) void game.act({ type: 'skip' })
  }

  // Nach einem Fehltipp zeigt die Leiste, was gewonnen hätte
  const base = lost ? steps.at(-2)!.card.rank : running ? open!.card.rank : null
  const sides = base === null ? [] : (['a', 'b'] as const).filter((s) => !lost || open!.via === s)
  const bars = sides.map((side) => {
    const ranks = RANKS.filter((r) => hiloHit(base!, r, side))
    const { label } = hiloChoices(base!)[side]
    return { side, sign: signOf(label), first: ranks[0]!, last: ranks.at(-1)!, count: ranks.length }
  })

  const choice = (side: 'a' | 'b', c: HiloChoice) => (
    <button type="button" className="knopf hl-wahl" disabled={!ready} aria-keyshortcuts={side === 'a' ? '1' : '2'} onClick={() => guess(side)}>
      <SignIcon sign={signOf(c.label)} />
      <b>{c.label}</b>
      <span><small>{formatAmount(Math.round((c.ways * 10_000) / 13))} %</small><strong>{formatMult(c.mult)}</strong></span>
    </button>
  )

  return (
    <GameFrame
      id="hoeher-tiefer"
      locked={game.status !== 'idle'}
      stake={{ value: game.stake, onChange: game.setStake }}
      main={ladderMain({ ...game, view }, { type: 'cashout' }, 'Tippe auf die nächste Karte')}
      secondary={running && <div className="hl-wahlen num" role="group" aria-label="Wie fällt die nächste Karte?">{choice('a', view.a)}{choice('b', view.b)}</div>}
      recent={game.recent}
      onSkip={game.skip}
      onNumber={(n) => (n === 1 ? guess('a') : n === 2 ? guess('b') : n === 3 && skipCard())}
      stage={
        <div className="hl">
          <p className="leiter-hud num">
            <span><small>Jetzt</small><b>{running && view.mult > 0 ? formatMult(view.mult) : '–'}</b></span>
            <span className={`leiter-notiz ${lost ? 'hl-daneben' : ''}`}>{!view ? 'Wie fällt die nächste Karte?' : lost ? 'Daneben' : running ? '' : 'Ausgezahlt'}</span>
            <span><small>Richtige Tipps</small><b>{view?.hits ?? 0}</b></span>
          </p>

          <div className="hl-tisch">
            <div className="hl-stapel" ref={deck} aria-hidden="true"><PlayingCard card={null} /><PlayingCard card={null} /><PlayingCard card={null} /></div>
            <div className={`hl-platz ${lost ? 'falsch' : ''}`} ref={place}>
              {open ? <PlayingCard card={open.card} /> : <span className="hl-frage" aria-hidden="true">?</span>}
              {deal && <div className="hl-flug" ref={flying}><PlayingCard card={deal.open ? deal.card : null} /></div>}
              {lost && <svg className="hl-kreuz" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" /><path d="m7.500 7.500 9 9M16.500 7.500l-9 9" /></svg>}
            </div>
            <button type="button" className="hl-tausch" disabled={!ready || view.skipsLeft === 0} aria-keyshortcuts="3" aria-label={`Überspringen, noch ${view?.skipsLeft ?? 50}-mal`} onClick={(e) => { e.stopPropagation(); skipCard() }}>
              <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 12h17l-5-6M27 20H10l5 6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" /></svg>
              <b>Überspringen</b>
              <small className="num">noch {view?.skipsLeft ?? 50}</small>
            </button>
          </div>

          <div className="hl-werte num" aria-hidden="true">
            {bars.map((b) => (
              <i key={b.side} className={`hl-spanne ${b.side}`} style={{ gridColumn: `${b.first} / ${b.last + 1}` }}><SignIcon sign={b.sign} /></i>
            ))}
            {RANKS.map((r) => (
              <span key={r} className={r === open?.card.rank ? (lost ? 'falsch' : 'offen') : r === base ? 'basis' : ''} style={{ gridColumn: r }}>{RANK_LABEL[r]}</span>
            ))}
          </div>

          <ol className="hl-verlauf" ref={track} tabIndex={0} aria-label="Bisherige Karten">
            {steps.map((s, i) => {
              const mark = markOf(steps, i)
              return (
                <li key={i} className={`${s.hit ? '' : 'falsch'} ${s.via === 'skip' ? 'uebersprungen' : ''} ${i === steps.length - 1 ? 'jetzt' : ''}`}>
                  <PlayingCard card={s.card} />
                  <span className="sr">{mark?.text ?? 'Startkarte'}</span>
                  <span className="hl-marke" aria-hidden="true">{mark ? <SignIcon sign={mark.sign} /> : 'Start'}{mark && s.via !== 'skip' && <svg className="hl-haken" viewBox="0 0 24 24" aria-hidden="true"><path d={s.hit ? 'm4 12.500 5.500 5.500L20 7' : 'm6 6 12 12M18 6 6 18'} /></svg>}</span>
                </li>
              )
            })}
            {steps.length === 0 && <li className="hl-leer">Hier siehst du alle Karten der Runde.</li>}
          </ol>
          <ResultBadge result={running || deal ? null : game.last} />
        </div>
      }
    />
  )
}
