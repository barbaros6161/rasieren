/**
 * Prüft den RTP von Blackjack mit der echten Spiellogik und der Basisstrategie aus dem Info-Fenster.
 * Aufruf: node scripts/sim-blackjack.ts [Hände]   (Voreinstellung 20 Millionen)
 * Endet mit Code 1, wenn das Ergebnis mehr als 0,15 Prozentpunkte von 99,50 % abweicht.
 */
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import type { RandomSource } from '../src/core/fairness/stream.ts'
import { blackjackEngine, type BlackjackAction } from '../src/games/blackjack/engine.ts'
import { bestMove } from '../src/games/blackjack/strategy.ts'

const TARGET = 99.5
const TOLERANCE = 0.15
const STAKE = 100

interface Tally {
  hands: number
  /** Nettoergebnis in Grundeinsätzen, dazu die Quadratsumme und der gesamte Einsatz */
  net: number
  squares: number
  wagered: number
}

function simulate(hands: number): Tally {
  // Math.random ist je Thread eigen gesetzt und viel schneller als der HMAC-Strom der App
  const stream: RandomSource = {
    nextU32: () => Math.floor(Math.random() * 2 ** 32),
    nextInt: (n) => Math.floor(Math.random() * n),
    sample: () => { throw new Error('Blackjack zieht nur einzelne Karten') },
  }
  const tally: Tally = { hands, net: 0, squares: 0, wagered: 0 }
  for (let i = 0; i < hands; i++) {
    let state = blackjackEngine.start({ seats: [STAKE] }, STAKE, stream)
    let stake = STAKE
    while (!blackjackEngine.isFinished(state)) {
      let action: BlackjackAction = { type: 'insurance', take: false }
      if (state.phase === 'play') {
        const can = {
          double: blackjackEngine.extraStake(state, { type: 'double' }) > 0,
          split: blackjackEngine.extraStake(state, { type: 'split' }) > 0,
        }
        action = { type: bestMove(state.seats[0]!.hands[state.hand]!.cards, state.dealer[0]!, can) }
      }
      stake += blackjackEngine.extraStake(state, action)
      state = blackjackEngine.act(state, action, stream)
    }
    const net = (blackjackEngine.payout(state) - stake) / STAKE
    tally.net += net
    tally.squares += net * net
    tally.wagered += stake / STAKE
  }
  return tally
}

if (!isMainThread) parentPort!.postMessage(simulate(workerData as number))
else {
  const wanted = process.argv[2] === undefined ? 20_000_000 : Number(process.argv[2])
  if (!Number.isInteger(wanted) || wanted < 1) {
    console.error('Aufruf: node scripts/sim-blackjack.ts [Hände als ganze Zahl]')
    process.exit(2)
  }
  const begin = performance.now()
  const threads = Math.max(1, Math.min(availableParallelism() - 1, wanted))
  const parts = await Promise.all(
    Array.from({ length: threads }, (_, i) => new Promise<Tally>((resolve, reject) => {
      const share = Math.floor(wanted / threads) + (i < wanted % threads ? 1 : 0)
      new Worker(new URL(import.meta.url), { workerData: share }).once('message', resolve).once('error', reject)
    })),
  )
  const sum = parts.reduce((a, b) => ({ hands: a.hands + b.hands, net: a.net + b.net, squares: a.squares + b.squares, wagered: a.wagered + b.wagered }))
  const mean = sum.net / sum.hands
  const rtp = 100 * (1 + mean)
  const error = 100 * Math.sqrt((sum.squares / sum.hands - mean * mean) / sum.hands)
  const seconds = (performance.now() - begin) / 1000
  const de = (value: number, digits: number): string => value.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits })
  const ok = Math.abs(rtp - TARGET) <= TOLERANCE

  console.log(`${de(sum.hands, 0)} Hände in ${de(seconds, 1)} s mit ${threads} Threads (${de(sum.hands / seconds, 0)} je Sekunde)`)
  console.log(`RTP auf den Grundeinsatz:  ${de(rtp, 3)} %, Standardfehler ${de(error, 3)} Prozentpunkte`)
  console.log(`RTP auf den Gesamteinsatz: ${de(100 * (1 + sum.net / sum.wagered), 3)} %`)
  console.log(`${ok ? 'In Ordnung' : 'ABWEICHUNG'}: Soll ${de(TARGET, 2)} % ± ${de(TOLERANCE, 2)}, Abstand ${de(rtp - TARGET, 3)}`)
  if (error * 3 > TOLERANCE) console.log('Hinweis: Für ein belastbares Urteil sind mehr Hände nötig (Standardfehler zu groß).')
  if (!ok) process.exitCode = 1
}
