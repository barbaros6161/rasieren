import { BRAND } from '../../config/brand.ts'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { announce, holdPayout, noteCapped, setPlaying, showError, syncProfile, toast, useApp } from '../../app/store.ts'
import { play } from '../../core/audio/audio.ts'
import { afterRound, STOP_TEXT, type AutoConfig, type Stakes, type StopReason } from '../../core/autobet/autobet.ts'
import type { GameEngine } from '../../core/engine/types.ts'
import { formatAmount, formatMult, formatSigned } from '../../core/money/money.ts'
import { actOnRound, latestRounds, loadOpenRound, outcomeOf, placeBet, PlayError, type Outcome, type RoundResult } from '../../core/rounds/service.ts'
import { Clock } from './clock.ts'
import { holdPrefs, prefKey, readAuto, readStake, releasePrefs, usePrefs, writeAuto, writeOptions, writeStake, DEFAULT_STAKE } from './prefs.ts'
import { DEFAULT_AUTO } from '../../core/autobet/autobet.ts'

export interface PlayResult {
  id: number
  stake: number
  payout: number
  mult: number
  outcome: Outcome
}

export interface PresentInfo<A> {
  finished: boolean
  /** null direkt nach dem Setzen */
  action: A | null
  stake: number
  payout: number
}

export interface GameConfig<O, A, V> {
  defaults: O
  /** Spielt die Animation ab. Der neue Zustand ist beim Aufruf bereits gesetzt. */
  present?: (view: V, clock: Clock, info: PresentInfo<A>) => Promise<void>
  /** Nächste Aktion im Auto-Bet, nur bei Spielen mit mehreren Schritten */
  autoAction?: (view: V, options: O) => A
  /** Automaten: Große Gewinne bleiben in einer Serie kurz stehen */
  bigWins?: boolean
  /** Mehrere gleichzeitige Runden, nur Plinko */
  parallel?: number
}

export interface AutoState {
  /** Gewählte Spielweise; während einer Serie immer auto */
  mode: 'manual' | 'auto'
  setMode: (mode: 'manual' | 'auto') => void
  running: boolean
  played: number
  net: number
  config: AutoConfig
  setConfig: (c: AutoConfig) => void
  start: () => void
  stop: () => void
}

export interface GameSession<O, A, V> {
  options: O
  setOptions: (change: Partial<O>) => void
  /** Gesamteinsatz der nächsten Runde */
  stake: number
  setStake: (stake: number) => void
  view: V | null
  /** idle: bereit zum Setzen, open: wartet auf eine Aktion, busy: Animation läuft */
  status: 'loading' | 'idle' | 'open' | 'busy'
  /** Einsatz der laufenden oder letzten Runde */
  roundStake: number
  /** Ergebnis der letzten Runde, erst nach der Animation */
  last: PlayResult | null
  recent: PlayResult[]
  bet: () => Promise<PlayResult | null>
  act: (action: A) => Promise<PlayResult | null>
  skip: () => void
  auto: AutoState
}

/** Ab diesem Multiplikator erscheint an den Automaten die große Gewinnanzeige */
export const BIG_WIN = 200_000
const BIG_WIN_MS = 1800

/** Klang und Ansage nach einer Runde. Teilverluste bleiben neutral. */
export function celebrate(result: PlayResult): void {
  if (result.outcome === 'win') play(result.mult >= 100_000 ? 'win3' : result.mult >= 20_000 ? 'win2' : 'win1')
  else if (result.payout === 0) play('loss')
  announce(
    result.outcome === 'win'
      ? `Gewonnen: ${formatAmount(result.payout)} ${BRAND.coinName} bei ${formatMult(result.mult)}`
      : result.payout === 0
        ? `Verloren: ${formatAmount(result.stake)} ${BRAND.coinName}`
        : `Auszahlung: ${formatAmount(result.payout)} ${BRAND.coinName} bei ${formatMult(result.mult)}`,
  )
}

export function toResult(round: { id?: number; stake: number; payout: number; multiplier: number }): PlayResult {
  return { id: round.id!, stake: round.stake, payout: round.payout, mult: round.multiplier, outcome: outcomeOf(round.stake, round.payout) }
}

/**
 * Verbindet eine Spiellogik mit Speicher, Guthabenanzeige, Animation und Auto-Bet.
 * Der Hauptknopf ist gesperrt, bis die Runde samt Animation fertig ist.
 */
export function useGame<O extends object, S, A, V>(engine: GameEngine<O, S, A>, config: GameConfig<O, A, V>): GameSession<O, A, V> {
  const profileId = useApp((s) => s.profile!.id)
  const key = prefKey(profileId, engine.id)
  const options = usePrefs((s) => (s.options[key] as O | undefined) ?? config.defaults)
  const singleStake = usePrefs((s) => s.stake[key] ?? DEFAULT_STAKE)
  const autoConfig = usePrefs((s) => s.auto[key] ?? DEFAULT_AUTO)
  const stake = engine.stakeOf ? engine.stakeOf(options) : singleStake

  const [view, setView] = useState<V | null>(null)
  const [status, setStatus] = useState<GameSession<O, A, V>['status']>('loading')
  const [roundStake, setRoundStake] = useState(0)
  const [last, setLast] = useState<PlayResult | null>(null)
  const [recent, setRecent] = useState<PlayResult[]>([])
  const [auto, setAuto] = useState({ running: false, played: 0, net: 0 })
  const [mode, setMode] = useState<AutoState['mode']>('manual')

  // Veränderliches gehört in eine Referenz, damit laufende Serien immer den aktuellen Stand sehen
  const live = useRef({
    mounted: true, inflight: 0, pressedAt: 0, skipNext: false, roundId: null as number | null, view: null as V | null,
    /** Einsätze, die gerade gebucht werden und im angezeigten Guthaben noch fehlen */
    pending: 0,
    clocks: new Set<Clock>(), releases: new Set<() => void>(), auto: false, stop: null as StopReason | null, config,
  })
  // Vor jedem Ereignis aktuell: laufende Serien lesen hier die neueste Fassung
  useLayoutEffect(() => {
    live.current.config = config
  })

  const currentOptions = useCallback(() => (usePrefs.getState().options[key] as O | undefined) ?? live.current.config.defaults, [key])

  const settle = useCallback(async (result: RoundResult<S>, action: A | null): Promise<PlayResult | null> => {
    const l = live.current
    syncProfile(result.profile)
    const release = holdPayout(result.finished ? result.credited : 0)
    l.releases.add(release)
    const clock = new Clock(useApp.getState().profile?.settings.turbo ?? false)
    l.clocks.add(clock)
    if (l.skipNext) clock.skip()
    l.skipNext = false
    const next = engine.publicView(result.state) as V
    l.view = next
    l.roundId = result.finished ? null : result.round.id!
    try {
      if (l.mounted) {
        setView(next)
        setRoundStake(result.round.stake)
        if (result.finished || action === null) setLast(null)
        await l.config.present?.(next, clock, { finished: result.finished, action, stake: result.round.stake, payout: result.round.payout })
      }
    } finally {
      release()
      l.releases.delete(release)
      l.clocks.delete(clock)
    }
    if (!result.finished) return null
    noteCapped(result.round.payout, result.credited)
    const done = toResult(result.round)
    if (l.mounted) {
      setLast(done)
      setRecent((r) => [done, ...r].slice(0, 10))
      celebrate(done)
    }
    return done
  }, [engine])

  /** Führt genau eine Buchung samt Animation aus */
  const run = useCallback(async (action: A | null, book: () => Promise<RoundResult<S>>): Promise<PlayResult | null> => {
    const l = live.current
    const limit = l.config.parallel ?? 1
    if (l.inflight >= limit) return null
    l.inflight++
    l.pressedAt = performance.now()
    l.skipNext = false
    if (l.inflight >= limit) setStatus('busy')
    setPlaying(true)
    try {
      return await settle(await book(), action)
    } finally {
      l.inflight--
      if (l.mounted) setStatus(l.roundId === null ? 'idle' : 'open')
      if (l.inflight === 0 && !l.auto) setPlaying(l.roundId !== null && l.mounted)
    }
  }, [settle])

  const rawBet = useCallback(() => {
    const l = live.current
    const wanted = currentOptions()
    const amount = engine.stakeOf ? engine.stakeOf(wanted) : readStake(key)
    const { profile, held } = useApp.getState()
    // Gewinne aus Runden, die noch laufen, stehen erst nach der Animation zur Verfügung
    if (l.inflight > 0 && l.inflight < (l.config.parallel ?? 1) && profile!.balance - held - l.pending < amount)
      return Promise.reject(new PlayError('balance', 'Dein Guthaben reicht dafür nicht.'))
    play('bet')
    return run(null, () => {
      l.pending += amount
      return placeBet(profileId, engine, wanted, readStake(key)).finally(() => { l.pending -= amount })
    })
  }, [currentOptions, engine, key, profileId, run])

  const rawAct = useCallback((action: A) => {
    const id = live.current.roundId
    if (id === null) return Promise.resolve(null)
    return run(action, () => actOnRound(engine, id, action))
  }, [engine, run])

  const guard = useCallback(async (work: () => Promise<PlayResult | null>) => {
    try {
      return await work()
    } catch (error) {
      showError(error)
      return null
    }
  }, [])

  const stop = useCallback((reason: StopReason) => {
    const l = live.current
    if (l.auto && !l.stop) l.stop = reason
    if (reason !== 'rounds') for (const c of l.clocks) c.skip()
  }, [])

  const start = useCallback(async () => {
    const l = live.current
    if (l.auto || l.inflight > 0) return
    const cfg = readAuto(key)
    const read = (): Stakes => {
      const o = currentOptions() as { bets?: Stakes }
      return engine.stakeOf && o.bets ? o.bets : { stake: readStake(key) }
    }
    const write = (stakes: Stakes): void => {
      if (engine.stakeOf) writeOptions(key, { ...currentOptions(), bets: stakes })
      else writeStake(key, stakes.stake!)
    }
    const base = read()
    const progress = { played: 0, net: 0 }
    holdPrefs(key)
    l.auto = true
    l.stop = null
    setPlaying(true)
    setAuto({ running: true, ...progress })
    try {
      for (;;) {
        let result = l.roundId === null ? await rawBet() : null
        while (!result && l.roundId !== null && !(l.stop && !l.mounted)) {
          const choose = l.config.autoAction
          if (!choose) break
          result = await rawAct(choose(l.view!, currentOptions()))
        }
        if (result) {
          progress.played++
          progress.net += result.payout - result.stake
          if (l.mounted) setAuto({ running: true, ...progress })
        }
        if (l.stop) break
        if (!result) {
          l.stop = 'error'
          break
        }
        const next = afterRound(cfg, progress, result.outcome, read(), base)
        if ('stop' in next) {
          l.stop = next.stop
          break
        }
        write(next.stakes)
        // Große Gewinne an Automaten bleiben auch in einer Serie kurz stehen, ein Tipp geht weiter
        const big = Boolean(l.config.bigWins) && result.mult >= BIG_WIN && l.mounted
        const pause = new Clock(useApp.getState().profile?.settings.turbo ?? false)
        l.clocks.add(pause)
        await pause.wait(big ? BIG_WIN_MS : 180, big ? BIG_WIN_MS : 0)
        l.clocks.delete(pause)
        await new Promise((r) => setTimeout(r))
        if (l.stop) break
      }
    } catch (error) {
      l.stop = error instanceof PlayError && error.code === 'balance' ? 'balance' : 'error'
      if (l.stop === 'error') showError(error)
    }
    l.auto = false
    // Nach der Serie steht wieder der Einsatz vom Anfang im Feld
    releasePrefs(key)
    write(base)
    if (l.mounted) {
      setAuto({ running: false, ...progress })
      setPlaying(l.roundId !== null)
      if (l.stop && l.stop !== 'user') toast(`${STOP_TEXT[l.stop]} Ergebnis: ${formatSigned(progress.net)} ${BRAND.coinCode}`, progress.net > 0 ? 'win' : 'info')
    }
  }, [currentOptions, engine, key, rawAct, rawBet])

  // Offene Runde fortsetzen; beim Verlassen Animationen beenden und Serien stoppen
  useEffect(() => {
    const l = live.current
    l.mounted = true
    let cancelled = false
    void loadOpenRound(profileId, engine).then((open) => {
      if (cancelled) return
      if (open) {
        l.roundId = open.round.id!
        l.view = engine.publicView(open.state) as V
        setView(l.view)
        setRoundStake(open.round.stake)
        writeOptions(key, open.round.options)
        if (!engine.stakeOf) writeStake(key, open.round.baseStake)
        setPlaying(true)
      }
      setStatus(open ? 'open' : 'idle')
    }, showError)
    void latestRounds(profileId, engine.id, 10).then((rounds) => {
      // Wer sofort spielt, hat schon neuere Einträge in der Leiste
      if (!cancelled) setRecent((r) => [...r, ...rounds.map(toResult).filter((x) => r.every((y) => y.id !== x.id))].slice(0, 10))
    }, showError)
    const onHide = (): void => {
      if (document.visibilityState === 'hidden') stop('left')
    }
    document.addEventListener('visibilitychange', onHide)
    return () => {
      cancelled = true
      l.mounted = false
      stop('left')
      for (const c of l.clocks) c.skip()
      for (const r of l.releases) r()
      setPlaying(false)
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [engine, key, profileId, stop])

  return {
    options,
    setOptions: (change) => writeOptions(key, { ...currentOptions(), ...change }),
    stake,
    setStake: (value) => writeStake(key, value),
    view, status, roundStake, last, recent,
    bet: () => (live.current.auto ? Promise.resolve(null) : guard(rawBet)),
    act: (action) => (live.current.auto ? Promise.resolve(null) : guard(() => rawAct(action))),
    skip: () => {
      const l = live.current
      for (const c of l.clocks) c.skip()
      // Während noch gebucht wird, gilt der Wunsch für die gleich folgende Animation. Der Tipp, der die Buchung auslöste, zählt nicht.
      if (l.clocks.size === 0 && l.inflight > 0 && performance.now() - l.pressedAt > 50) l.skipNext = true
    },
    auto: { ...auto, mode: auto.running ? 'auto' : mode, setMode, config: autoConfig, setConfig: (c) => writeAuto(key, c), start: () => void start(), stop: () => stop('user') },
  }
}
