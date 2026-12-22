import { BRAND } from '../../config/brand.ts'
import { useState, type CSSProperties } from 'react'
import { announce, openTopUp, useBalance, useSettings } from '../../app/store.ts'
import { LIMITS } from '../../config/limits.ts'
import { play } from '../../core/audio/audio.ts'
import type { Card } from '../../core/engine/cards.ts'
import { clamp, formatAmount, formatCompact, formatMult } from '../../core/money/money.ts'
import { Icon, type IconName } from '../../ui/Icon.tsx'
import { GameFrame, type MainButton } from '../shared/GameFrame.tsx'
import { PlayingCard } from '../shared/PlayingCard.tsx'
import { useGame, type PlayResult } from '../shared/useGame.ts'
import { blackjackEngine, isBlackjack, total, type BlackjackAction, type BlackjackOptions, type BlackjackState, type BlackjackView, type HandResult } from './engine.ts'
import { storyboard, type Scene } from './scene.ts'
import './blackjack.css'

const MAX_SEATS = 5
const HIT: BlackjackAction = { type: 'hit' }
const STAND: BlackjackAction = { type: 'stand' }
const DOUBLE: BlackjackAction = { type: 'double' }
const SPLIT: BlackjackAction = { type: 'split' }

interface Note {
  word: string
  /** Für die kleinen Plätze am Handy */
  short?: string
  tone: string
  icon: IconName
}
const RESULT: Record<HandResult, Note> = {
  blackjack: { word: 'Blackjack', tone: 'gewinn', icon: 'check' },
  win: { word: 'Gewonnen', tone: 'gewinn', icon: 'check' },
  push: { word: 'Unentschieden', short: 'Remis', tone: '', icon: 'minus' },
  loss: { word: 'Verloren', tone: 'verlust', icon: 'close' },
  bust: { word: 'Überkauft', tone: 'verlust', icon: 'close' },
}

/** Eine Hand, so weit sie gerade auf dem Tisch liegt */
interface ShownHand {
  cards: Card[]
  /** Karten ab hier fliegen herein */
  from: number
  points: string
  note: Note | null
  active: boolean
}

/** Weiche Hände als „7 / 17“, solange noch gezogen werden kann */
function pointsOf(cards: readonly Card[], final: boolean): string {
  if (cards.length === 0) return ''
  const { value, soft } = total(cards)
  return soft && !final && value < 21 ? `${value - 10} / ${value}` : String(value)
}

/** Aufgefächerte Karten. Ohne Karten bleibt der leere Platz sichtbar. */
function Fan({ cards, from = Infinity, flipped = false }: { cards: readonly (Card | null)[]; from?: number; flipped?: boolean }) {
  return (
    <span className="bj-faecher" style={{ '--n': Math.max(cards.length, 1) } as CSSProperties}>
      {cards.length === 0 && <span className="bj-leer" />}
      {cards.map((card, i) => (
        <span key={i === 1 && card ? 'offen' : i} className={`bj-karte ${flipped && i === 1 ? 'dreht' : ''}`} style={{ '--i': i } as CSSProperties}>
          <PlayingCard card={card} fresh={i >= from} />
        </span>
      ))}
    </span>
  )
}

/** Kartenschlitten, aus dem alle Karten kommen */
const Shoe = () => (
  <svg className="bj-schlitten" viewBox="0 0 64 56" aria-hidden="true">
    <path d="M18 6h40l6 6v34H24z" fill="#2b3943" />
    <path d="M18 6h40l6 6H20z" fill="#5d7081" />
    <path d="m18 6 6 40-14 6L4 14z" fill="#1c2730" />
    <path d="m6 17 11-6 5 32-10 5z" fill="#dfe9f1" />
    <path d="m7.5 18.5 8.5-4.6 4.3 28-7.5 3.8z" fill="#2f7f9f" />
    <path d="M30 20h26M31 26h25" stroke="#3f505d" strokeWidth="2" />
  </svg>
)

/** Bei mehreren Händen entstehen krumme Werte wie 0,6666×. Zwei Nachkommastellen genügen hier. */
const shortMult = (mult: number): string => formatMult(Math.floor(mult / 100) * 100)

/** Ergebnis der ganzen Runde in der Tischmitte */
function summary({ stake, payout, mult, outcome }: PlayResult): { title: string; sub: string; tone: string } {
  if (outcome === 'win') return { title: `Gewinn ${formatAmount(payout - stake)} ${BRAND.coinCode}`, sub: `Auszahlung ${formatAmount(payout)} ${BRAND.coinCode} bei ${shortMult(mult)}`, tone: 'gewinn' }
  if (outcome === 'even') return { title: 'Einsatz zurück', sub: `Auszahlung ${formatAmount(payout)} ${BRAND.coinCode}`, tone: '' }
  if (payout > 0) return { title: 'Teil des Einsatzes zurück', sub: `Auszahlung ${formatAmount(payout)} von ${formatAmount(stake)} ${BRAND.coinCode}`, tone: '' }
  return { title: 'Verloren', sub: `Einsatz ${formatAmount(stake)} ${BRAND.coinCode}`, tone: 'verlust' }
}

export default function View() {
  const balance = useBalance()
  const { hotkeys } = useSettings()
  const [scene, setScene] = useState<Scene | null>(null)
  /** Zwischen den Runden gewählter Platz */
  const [picked, setPicked] = useState(0)
  /** Nach einer Änderung an den Plätzen liegen die alten Karten nicht mehr auf dem Tisch */
  const [cleared, setCleared] = useState(false)

  const game = useGame<BlackjackOptions, BlackjackState, BlackjackAction, BlackjackView>(blackjackEngine, {
    defaults: { seats: [1000] },
    async present(view, clock, { action, finished }) {
      const turn = action && game.view ? { seat: game.view.seat, hand: game.view.hand } : { seat: 0, hand: 0 }
      setCleared(false)
      // Gewartet wird bis zum geplanten Zeitpunkt, damit sich kleine Verzögerungen nicht aufsummieren
      let due = performance.now()
      for (const step of storyboard(view, action, turn, clock.turbo)) {
        setScene(step.scene)
        if (step.sound && !clock.skipped) play(step.sound)
        due += step.ms
        const left = due - performance.now()
        await clock.wait(left, left)
      }
      setScene(null)
      setPicked(view.seat)
      if (!finished) {
        const hand = view.seats[view.seat]!.hands[view.hand]!
        announce(view.phase === 'insurance' ? `Versicherung für Platz ${view.seat + 1}?` : `Platz ${view.seat + 1}: ${pointsOf(hand.cards, false).replace('/', 'oder')}`)
      }
    },
  })
  const { status } = game
  const { seats } = game.options
  const idle = status === 'idle'
  const open = status === 'open'
  const view = cleared ? null : game.view
  const over = view?.phase === 'done' && !scene
  /** Großer Platz: in der Runde der aktive, sonst der gewählte. Für ihn gilt auch das Einsatzfeld. */
  const big = scene ? scene.seat : view && !over ? view.seat : Math.min(picked, seats.length - 1)
  const others = game.stake - seats[big]!

  // ---------- Plätze und Einsätze vor der Runde ----------
  const changeSeats = (next: number[]): void => {
    game.setOptions({ seats: next })
    setCleared(true)
  }
  const setStake = (value: number): void => {
    changeSeats(seats.with(big, clamp(value, LIMITS.minStake, LIMITS.maxStake - others)))
  }
  const room = LIMITS.maxStake - game.stake
  const canAdd = idle && seats.length < MAX_SEATS && room >= LIMITS.minStake
  const addSeat = (): void => {
    changeSeats([...seats, Math.min(seats[big]!, room)])
    setPicked(seats.length)
  }
  const removeSeat = (): void => {
    changeSeats(seats.toSpliced(big, 1))
    setPicked(Math.max(0, big - 1))
  }

  // ---------- Was gerade auf dem Tisch liegt ----------
  const count = view ? view.seats.length : seats.length
  const dealerCards: (Card | null)[] = !view ? [] : scene ? view.dealer.slice(0, scene.dealer).map((c, i) => (i === 1 && !scene.open ? null : c)) : view.dealer
  const dealerOpen = dealerCards.filter((c) => c !== null)
  const dealerValue = total(dealerOpen).value
  const dealerNote = dealerValue > 21 ? 'Überkauft' : isBlackjack(dealerOpen) ? 'Blackjack' : ''

  /** Hand, die gerade am Zug ist. Beim Aufdecken der eigenen Karte bleibt sie es noch. */
  const turn = scene ? (scene.stage === 'turn' ? scene : null) : view?.phase === 'play' ? view : null
  const splitName = turn && view!.seats[turn.seat]!.split ? (turn.hand === 0 ? 'linke Hand' : 'rechte Hand') : ''

  const handsOf = (seat: number): ShownHand[] =>
    view
      ? view.seats[seat]!.hands.map((hand, h) => {
          const cards = scene ? hand.cards.slice(0, scene.hands[seat]![h]) : hand.cards
          // Beim Geben und Prüfen darf nichts verraten, dass die Runde schon entschieden ist
          const secret = scene?.stage === 'deal' || scene?.stage === 'check'
          const value = total(cards).value
          const early: HandResult | null = value > 21 ? 'bust' : !view.seats[seat]!.split && isBlackjack(cards) ? 'blackjack' : null
          return {
            cards,
            from: scene ? scene.base.hands[seat]![h]! : Infinity,
            points: pointsOf(cards, hand.done && !secret),
            note: over ? RESULT[hand.result!] : early && { ...RESULT[early], tone: early === 'bust' ? 'verlust' : '' },
            active: !early && turn !== null && seat === turn.seat && h === turn.hand,
          }
        })
      : [{ cards: [], from: Infinity, points: '', note: null, active: false }]
  const stakeOf = (seat: number): number => (view ? view.seats[seat]!.hands.reduce((a, h) => a + h.stake, 0) : seats[seat]!)

  const insurance = view?.seats[big]!.insurance
  const insured = !insurance ? '' : dealerNote === 'Blackjack' ? 'Versicherung gewonnen' : scene?.stage === 'check' || view!.phase === 'insurance' ? 'versichert' : 'Versicherung verloren'
  const bigHands = handsOf(big)

  const middle = ((): { title: string; sub: string; tone?: string } => {
    const rule = 'Dealer bleibt bei jeder 17'
    if (turn && bigHands[turn.hand]!.note) return { title: 'Über 21', sub: rule }
    if (turn) return { title: splitName ? `Deine ${splitName} ist dran` : count > 1 ? `Platz ${turn.seat + 1} ist dran` : 'Du bist dran', sub: rule }
    if (scene?.stage === 'dealer') return { title: scene.dealer > 2 ? 'Dealer zieht' : 'Dealer deckt auf', sub: rule }
    if (scene?.stage === 'check') return { title: 'Dealer prüft auf Blackjack', sub: 'Versicherung zahlt 2:1' }
    if (!scene && view?.phase === 'insurance') return { title: `Versicherung für Platz ${view.seat + 1}?`, sub: 'Zahlt 2:1, wenn der Dealer Blackjack hat' }
    if (over && game.last) return summary(game.last)
    return { title: 'Blackjack zahlt 3:2', sub: rule }
  })()

  // ---------- Knöpfe ----------
  const can = open && view ? view.can : null
  const cost = view?.cost ?? 0
  const affordable = cost <= balance
  const act = (action: BlackjackAction): void => void game.act(action)
  const press = (n: number): void => {
    if (idle && n <= seats.length) setPicked(n - 1)
    else if (can?.hit && n === 1) act(HIT)
    else if (can?.stand && n === 2) act(STAND)
    else if (can?.double && affordable && n === 3) act(DOUBLE)
    else if (can?.split && affordable && n === 4) act(SPLIT)
  }
  const paid = (label: string, key: number, allowed: boolean | undefined, action: BlackjackAction) => (
    <button
      type="button"
      className="knopf"
      disabled={!allowed || !affordable}
      aria-label={allowed ? `${label}, kostet ${formatAmount(cost)} ${BRAND.coinCode}${affordable ? '' : ', dein Guthaben reicht nicht'}` : label}
      aria-keyshortcuts={hotkeys ? String(key) : undefined}
      onClick={() => act(action)}
    >
      <span>{label}</span>
      {allowed && <small className="num">{affordable ? `${formatCompact(cost)} ${BRAND.coinCode}` : 'Guthaben fehlt'}</small>}
    </button>
  )

  let main: MainButton
  let secondary = null
  if (idle || status === 'loading') {
    main = game.stake > balance && idle
      // Der Rahmen kennt nur den Einsatz des gewählten Platzes, die Sperre braucht die Summe aller Plätze
      ? { label: 'Coins hinzufügen', sub: 'Dein Guthaben reicht nicht', kind: 'quiet', onPress: () => openTopUp(true) }
      : { label: 'Setzen', sub: seats.length > 1 ? `${formatAmount(game.stake)} ${BRAND.coinCode} auf ${seats.length} Plätze` : undefined, kind: 'bet', disabled: !idle, onPress: () => void game.bet() }
  } else if (can?.insurance) {
    main = { label: 'Ohne Versicherung', sub: count > 1 ? `Platz ${view!.seat + 1}` : undefined, kind: 'quiet', onPress: () => act({ type: 'insurance', take: false }) }
    secondary = (
      <button type="button" className="knopf bj-versichern" disabled={!affordable} onClick={() => act({ type: 'insurance', take: true })}>
        <span className="num">Versichern ({formatAmount(cost)} {BRAND.coinCode})</span>
        {!affordable && <small>Guthaben fehlt</small>}
      </button>
    )
  } else {
    const waiting = scene?.stage === 'deal' ? 'Karten werden gegeben' : scene?.stage === 'dealer' || scene?.stage === 'check' ? 'Dealer ist dran' : null
    main = { label: waiting ?? 'Halten', sub: can && (count > 1 || splitName) ? [count > 1 && `Platz ${view!.seat + 1}`, splitName].filter(Boolean).join(', ') : undefined, kind: 'quiet', disabled: !can?.stand, onPress: () => act(STAND) }
    secondary = (
      <div className="bj-aktionen">
        <button type="button" className="knopf akzent" disabled={!can?.hit} aria-keyshortcuts={hotkeys ? '1' : undefined} onClick={() => act(HIT)}>
          Karte
        </button>
        {paid('Verdoppeln', 3, can?.double, DOUBLE)}
        {paid('Teilen', 4, can?.split, SPLIT)}
      </div>
    )
  }

  return (
    <GameFrame
      id="blackjack"
      locked={!idle}
      stake={{ value: seats[big]!, onChange: setStake, reserved: others }}
      main={main}
      secondary={secondary}
      recent={game.recent}
      renderRecent={(r) => shortMult(r.mult)}
      onSkip={game.skip}
      onNumber={press}
      controls={
        <>
          <div className="bj-wahl" role="group" aria-label="Platz, für den der Einsatz gilt">
            {seats.map((stake, i) => (
              <button key={i} type="button" className="bj-wahlplatz" aria-pressed={i === big} aria-label={`Platz ${i + 1}, Einsatz ${formatAmount(stake)} ${BRAND.coinCode}`} disabled={!idle} onClick={() => setPicked(i)}>
                <b>Platz {i + 1}</b>
                <small className="num">{formatCompact(stake)}</small>
              </button>
            ))}
            {seats.length < MAX_SEATS && <button type="button" className="bj-wahlplatz frei" aria-label={`Platz ${seats.length + 1} hinzufügen`} disabled={!canAdd} onClick={addSeat}><Icon name="plus" size={20} /></button>}
            {Array.from({ length: Math.max(0, MAX_SEATS - 1 - seats.length) }, (_, i) => <span key={`frei-${i}`} className="bj-wahlplatz" />)}
            <button type="button" className="bj-entfernen" aria-label={`Platz ${big + 1} entfernen`} disabled={!idle || seats.length === 1} onClick={removeSeat}><Icon name="trash" size={20} /></button>
          </div>
          {hotkeys && <p className="bj-tasten leise">{['Karte', 'Halten', 'Verdoppeln', 'Teilen'].map((name, i) => <span key={name}><kbd>{i + 1}</kbd> {name}</span>)}</p>}
        </>
      }
      stage={
        <div className="bj">
          <div className={`bj-tisch ${count > 1 ? 'viele' : ''}`}>
            <div className="bj-dealer" role="group" aria-label="Dealer">
              <p className="bj-stand">
                <span>Dealer</span>
                <b className="num">{pointsOf(dealerOpen, dealerValue >= 17)}</b>
                <small className={dealerNote === 'Überkauft' ? 'gewinn' : ''}>{dealerNote}</small>
              </p>
              <Fan cards={dealerCards} from={scene?.base.dealer} flipped={scene?.open} />
              <Shoe />
            </div>

            <div className="bj-mitte">
              <b className={middle.tone}>{middle.title}</b>
              <span className="num">{middle.sub}</span>
            </div>

            <div className={`bj-platz ${bigHands.length > 1 ? 'geteilt' : ''}`} key={big} role="group" aria-label={`Platz ${big + 1}`}>
              <p className="num"><b>Platz {big + 1}</b> · {formatAmount(stakeOf(big))} {BRAND.coinCode}{insured && <span className={insured.endsWith('gewonnen') ? 'gewinn' : ''}> · {insured}</span>}</p>
              {bigHands.map((hand, h) => (
                <div key={h} className={`bj-hand ${hand.active ? 'aktiv' : ''} ${turn && h !== turn.hand ? 'wartet' : ''}`}>
                  <Fan cards={hand.cards} from={hand.from} />
                  {hand.points && (
                    <span className={`bj-marke num ${hand.note?.tone ?? ''}`}>
                      <b>{hand.points}</b>
                      {hand.note && <><Icon name={hand.note.icon} size={15} />{hand.note.word}</>}
                    </span>
                  )}
                </div>
              ))}
            </div>

            {count > 1 && (
              <div className="bj-reihe" role="group" aria-label="Alle Plätze">
                {Array.from({ length: count }, (_, i) => {
                  const shown = handsOf(i)
                  const state = shown.map((h) => [h.points.replace('/', 'oder'), h.note?.word].filter(Boolean).join(' ')).join(', ')
                  return (
                    <button
                      key={i}
                      type="button"
                      className={`bj-klein ${shown.length > 1 ? 'geteilt' : ''}`}
                      aria-pressed={i === big}
                      aria-label={`Platz ${i + 1}: ${state || `Einsatz ${formatAmount(stakeOf(i))} ${BRAND.coinCode}`}`}
                      disabled={!idle}
                      onClick={(e) => { e.stopPropagation(); setPicked(i) }}
                    >
                      {shown.map((hand, h) => (
                        <span key={h} className="bj-stapel">
                          <Fan cards={i === big ? [] : hand.cards} from={hand.from} />
                          <b className="num">{hand.points || (view ? '' : formatCompact(stakeOf(i)))}</b>
                        </span>
                      ))}
                      {over || (shown.length === 1 && shown[0]!.note)
                        ? shown.map(({ note }, h) => <small key={h} className={note!.tone}><Icon name={note!.icon} size={14} /><span>{note!.short ?? note!.word}</span></small>)
                        : <small className="ganz">Platz {i + 1}</small>}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      }
    />
  )
}
