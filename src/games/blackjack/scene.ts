import type { BlackjackAction, BlackjackView } from './engine.ts'

/** Ausschnitt der neuen Stellung, der während einer Animation schon auf dem Tisch liegt */
export interface Scene {
  /** deal: Karten werden gegeben, turn: Zug des Spielers, check: Prüfung nach der Versicherung, dealer: Dealer deckt auf und zieht */
  stage: 'deal' | 'turn' | 'check' | 'dealer'
  /** Sichtbare Karten je Platz und Hand */
  hands: number[][]
  dealer: number
  /** Die zweite Karte des Dealers liegt offen */
  open: boolean
  seat: number
  hand: number
  /** Karten, die schon vorher lagen und deshalb nicht hereinfliegen */
  base: { hands: number[][]; dealer: number }
}
export interface Step {
  scene: Scene
  ms: number
  sound?: 'tick' | 'reveal'
}

/** Obergrenzen für eine ganze Animation, damit das Ergebnis samt Buchung nach höchstens 1,5 s steht (Turbo: 0,2 s) */
export const LIMIT = 1250
export const TURBO_LIMIT = 130

/**
 * Zerlegt eine Buchung in sichtbare Schritte. turn nennt Platz und Hand, die vor der Aktion am Zug waren.
 * Ohne sichtbare Änderung (Halten, nächster Platz) ist die Liste leer. Im Turbo kommen alle Karten eines Abschnitts auf einmal.
 */
export function storyboard(view: BlackjackView, action: BlackjackAction | null, turn: { seat: number; hand: number }, turbo: boolean): Step[] {
  const start = view.seats.map((seat, i) => {
    const full = seat.hands.map((h) => h.cards.length)
    if (!action) return [0]
    if (i !== turn.seat) return full
    if (action.type === 'split') return [1, 1]
    if (action.type === 'hit' || action.type === 'double') full[turn.hand]!--
    return full
  })
  const steps: Step[] = []
  let now: Scene = { stage: action ? 'turn' : 'deal', hands: start, dealer: action ? 2 : 0, open: false, ...turn, base: { hands: start, dealer: action ? 2 : 0 } }
  const show = (change: Partial<Scene>, ms: number, sound?: Step['sound']): void => {
    now = { ...now, ...change }
    steps.push({ scene: now, ms, sound })
  }
  const deal = (seat: number, hand: number, ms: number): void =>
    show({ hands: now.hands.map((s, i) => (i === seat ? s.map((n, j) => (j === hand ? n + 1 : n)) : s)) }, ms, 'tick')

  if (!action) {
    const ms = 190 - 20 * view.seats.length
    for (const round of [1, 2]) {
      view.seats.forEach((_, i) => deal(i, 0, ms))
      show({ dealer: round }, ms, 'tick')
    }
  } else if (action.type === 'insurance') {
    if (view.phase !== 'insurance') show({ stage: 'check' }, 480)
  } else if (action.type === 'split') {
    show({}, 200)
    deal(turn.seat, 0, 220)
    deal(turn.seat, 1, 240)
  } else if (action.type !== 'stand') deal(turn.seat, turn.hand, 240)

  const done = view.phase === 'done'
  // Die letzte Karte einer Hand kurz stehen lassen, bevor der nächste Platz oder der Dealer drankommt
  if (now.stage === 'turn' && steps.length > 0 && (done || view.seat !== turn.seat || view.hand !== turn.hand)) steps.at(-1)!.ms += 240
  if (done) {
    show({ stage: 'dealer', open: true }, 360, 'reveal')
    for (let n = 3; n <= view.dealer.length; n++) show({ dealer: n }, 320, 'tick')
  }
  if (steps.length > 0) steps.at(-1)!.ms = Math.max(240, steps.at(-1)!.ms)
  const shown = turbo ? steps.filter((s, i) => steps[i + 1]?.scene.stage !== s.scene.stage) : steps
  const sum = shown.reduce((a, s) => a + s.ms, 0)
  const speed = Math.min(1, (turbo ? TURBO_LIMIT : LIMIT) / sum)
  return shown.map((s) => ({ ...s, ms: s.ms * speed }))
}
