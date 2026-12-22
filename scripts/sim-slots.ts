/**
 * Prüft den RTP der Vulkanschmiede (S3) mit der Spiellogik der App.
 * Aufruf: node scripts/sim-slots.ts [Millionen Spins], Voreinstellung 200.
 * Statt HMAC läuft ein schneller Zufallsgenerator (sfc32). Weicht der RTP um mehr als
 * 0,5 Prozentpunkte von der Spec ab, endet das Skript mit Code 1.
 */
import { randomBytes } from 'node:crypto'
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import type { RandomSource } from '../src/core/fairness/stream.ts'
import { S3_CAP } from '../src/games/slot-vulkanschmiede/config.ts'
import { forgeEngine } from '../src/games/slot-vulkanschmiede/engine.ts'

/** Sollwert und Toleranz in Prozent, Spec 7.1 und 13.1 */
const TARGET = 95.98
const TOLERANCE = 0.5
const BLOCK = 500_000

interface Tally {
  spins: number
  /** Summe und Quadratsumme der Gewinne in Vielfachen des Einsatzes */
  sum: number
  squares: number
  paid: number
  above: number
  free: number
  hundred: number
  capped: number
}
const KEYS = ['spins', 'sum', 'squares', 'paid', 'above', 'free', 'hundred', 'capped'] as const
const empty = (): Tally => ({ spins: 0, sum: 0, squares: 0, paid: 0, above: 0, free: 0, hundred: 0, capped: 0 })

function fastRandom(): RandomSource {
  const seed = randomBytes(16)
  let a = seed.readInt32LE(0)
  let b = seed.readInt32LE(4)
  let c = seed.readInt32LE(8)
  let d = seed.readInt32LE(12)
  const nextU32 = (): number => {
    const t = (((a + b) | 0) + d) | 0
    d = (d + 1) | 0
    a = b ^ (b >>> 9)
    b = (c + (c << 3)) | 0
    c = (((c << 21) | (c >>> 11)) + t) | 0
    return t >>> 0
  }
  for (let i = 0; i < 20; i++) nextU32()
  return {
    nextU32,
    nextInt: (n) => Math.floor((nextU32() * n) / 2 ** 32),
    sample: () => {
      throw new Error('Die Vulkanschmiede zieht nur mit nextInt.')
    },
  }
}

function simulate(spins: number, random: RandomSource): Tally {
  const t = empty()
  for (let i = 0; i < spins; i++) {
    const round = forgeEngine.start({}, 100, random)
    const win = round.total / 100
    t.sum += win
    t.squares += win * win
    if (win > 0) t.paid++
    if (win > 1) t.above++
    if (round.spins.length > 1) t.free++
    if (win >= 100) t.hundred++
    if (round.total >= S3_CAP) t.capped++
  }
  t.spins = spins
  return t
}

const number = (value: number, digits = 0): string => value.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits })

async function main(): Promise<void> {
  const millions = Number((process.argv[2] ?? '200').replace(',', '.'))
  if (!(millions > 0)) {
    console.error('Aufruf: node scripts/sim-slots.ts [Millionen Spins], zum Beispiel 200')
    process.exitCode = 2
    return
  }
  const threads = Math.max(1, availableParallelism() - 1)
  const perThread = Math.ceil((millions * 1e6) / threads)
  const total = empty()
  const started = performance.now()
  let shown = 0
  console.log(`Vulkanschmiede: ${number(perThread * threads)} Spins auf ${threads} Threads`)

  await Promise.all(Array.from({ length: threads }, () => new Promise<void>((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: perThread })
    worker.on('message', (part: Tally) => {
      for (const key of KEYS) total[key] += part[key]
      const done = Math.floor((total.spins / (perThread * threads)) * 10)
      if (done > shown && done < 10) console.log(`${(shown = done) * 10} % nach ${number((performance.now() - started) / 1000)} s`)
    })
    worker.on('error', reject)
    worker.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`Thread endete mit Code ${code}`))))
  })))

  const n = total.spins
  const mean = total.sum / n
  const deviation = Math.sqrt(total.squares / n - mean * mean)
  const rtp = mean * 100
  const error = (deviation / Math.sqrt(n)) * 100
  const off = rtp - TARGET
  const ok = Math.abs(off) <= TOLERANCE
  const every = (count: number): string => (count > 0 ? `alle ${number(n / count)} Spins` : 'nie')

  console.log(`RTP                    ${number(rtp, 3)} % ± ${number(error, 3)} (Standardfehler)`)
  console.log(`Sollwert               ${number(TARGET, 2)} %, Abweichung ${number(off, 3)} Prozentpunkte`)
  console.log(`Runden mit Auszahlung  ${number((total.paid / n) * 100, 2)} %`)
  console.log(`Runden über Einsatz    ${number((total.above / n) * 100, 2)} %`)
  console.log(`Standardabweichung     ${number(deviation, 2)}`)
  console.log(`Freispiele             ${every(total.free)}`)
  console.log(`Gewinn ab 100×         ${every(total.hundred)}`)
  console.log(`Obergrenze erreicht    ${every(total.capped)}`)
  console.log(`Dauer                  ${number((performance.now() - started) / 1000)} s`)
  console.log(ok ? 'Bestanden.' : `Nicht bestanden: Die Abweichung liegt über ${number(TOLERANCE, 1)} Prozentpunkten.`)
  if (error * 3 > TOLERANCE) console.log('Hinweis: Für ein sicheres Urteil sind es zu wenige Spins, nimm mindestens 100 Millionen.')
  if (!ok) process.exitCode = 1
}

if (isMainThread) await main()
else {
  const random = fastRandom()
  for (let left = workerData as number; left > 0; left -= BLOCK) parentPort!.postMessage(simulate(Math.min(left, BLOCK), random))
}
