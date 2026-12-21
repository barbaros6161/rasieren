import { create } from 'zustand'
import { setPlaying, showError, syncProfile, toast, useApp } from '../../app/store.ts'
import { play } from '../../core/audio/audio.ts'
import { afterRound, STOP_TEXT, type StopReason } from '../../core/autobet/autobet.ts'
import { formatMult, formatSigned } from '../../core/money/money.ts'
import { actOnRound, loadOpenRound, placeBet, PlayError } from '../../core/rounds/service.ts'
import { prefKey, readAuto, readStake, usePrefs, writeStake } from '../shared/prefs.ts'
import { celebrate, toResult, type PlayResult } from '../shared/useGame.ts'
import { createBots, type Bot } from './bots.ts'
import { crashEngine, crashTime, crashValue, CRASH_MIN, type CrashAction, type CrashOptions } from './engine.ts'
import { randomCrashPoint } from './random.ts'

export const BETTING_MS = 6000
const PAUSE_BOTS = 3000
const PAUSE_ALONE = 1300

export interface OwnRound {
  id: number
  stake: number
  auto: number | null
  exit: number | null
  payout: number
  done: boolean
}
interface CrashStore {
  /** idle: wartet, betting: Einsatzphase, running: steigt, crashed: abgebrochen */
  phase: 'idle' | 'betting' | 'running' | 'crashed'
  /** Beginn des Anstiegs nach Date.now() */
  startAt: number
  own: OwnRound | null
  /** Einsatz für die nächste Runde vorgemerkt */
  queued: boolean
  booking: boolean
  /** Ab 1,01× ist ein Ausstieg möglich */
  exitable: boolean
  /** Erst nach dem Abbruch gesetzt */
  crashPoint: number | null
  bots: Bot[]
  recent: PlayResult[]
  series: { running: boolean; played: number; net: number }
  mode: 'manual' | 'auto'
}
const START: CrashStore = {
  phase: 'idle', startAt: 0, own: null, queued: false, booking: false, exitable: false, crashPoint: null, bots: [], recent: [],
  series: { running: false, played: 0, net: 0 }, mode: 'manual',
}
export const useCrash = create<CrashStore>(() => START)
const get = useCrash.getState
const set = useCrash.setState

export const CRASH_DEFAULTS: CrashOptions = { auto: null }

let profileId: string | null = null
/** Offene Runde ist geladen, neue Runden sind erlaubt */
let ready = false
let visible = false
/** Abbruchpunkt der laufenden Runde. Bleibt hier und erscheint nie in der Oberfläche, bevor es so weit ist. */
let target = 0
let until = 0
let settling = false
let baseStake = 0
let counter = 0
let timer: ReturnType<typeof setTimeout> | undefined

const key = (): string => prefKey(profileId!, 'crash')
const options = (): CrashOptions => (usePrefs.getState().options[key()] as CrashOptions | undefined) ?? CRASH_DEFAULTS
const withBots = (): boolean => useApp.getState().profile?.settings.bots ?? false
const ownOpen = (): boolean => get().own?.done === false
const active = (): boolean => visible && !document.hidden

useCrash.subscribe((s) => {
  if (visible) setPlaying(s.own?.done === false || s.series.running || s.queued)
})

function plan(ms: number): void {
  clearTimeout(timer)
  timer = setTimeout(advance, Math.min(Math.max(ms, 0) + 1, 2 ** 31 - 1))
}

/** Bringt den Ablauf auf den Stand der Systemzeit. Darf jederzeit und mehrfach aufgerufen werden. */
function advance(): void {
  clearTimeout(timer)
  if (!profileId || !ready) return
  const s = get()
  const now = Date.now()
  if (s.phase === 'betting') {
    if (s.booking) return // geht nach dem Buchen weiter
    if (now < s.startAt) return plan(s.startAt - now)
    if (!s.own) target = randomCrashPoint()
    set({ phase: 'running', exitable: false })
    return advance()
  }
  if (s.phase === 'running') {
    const open = s.own !== null && !s.own.done
    const auto = open ? s.own!.auto : null
    // Abbruch, sobald der angezeigte Wert über den Abbruchpunkt stiege
    const end = s.startAt + crashTime(target + 1)
    const autoAt = auto !== null && auto <= target ? s.startAt + crashTime(auto) : Infinity
    const exitAt = s.startAt + crashTime(CRASH_MIN)
    if (open && (now >= autoAt || now >= end)) void act({ type: 'settle' })
    if (now >= end) return crash()
    if (!s.exitable && now >= exitAt) set({ exitable: true })
    return plan(Math.min(end, autoAt > now ? autoAt : end, s.exitable || now >= exitAt ? end : exitAt) - now)
  }
  if (s.phase === 'crashed') {
    if (ownOpen()) return // Abrechnung läuft noch
    if (now < until) return plan(until - now)
    if (!active()) set({ phase: 'idle' })
    else if (withBots()) openBetting()
    else if (s.queued || s.series.running) void bookNow()
    else set({ phase: 'idle' })
  }
}

function crash(): void {
  const own = get().own
  // Nach einer Pause im Hintergrund kann die Abrechnung noch laufen, das Ergebnis steht trotzdem fest
  const won = own !== null && (own.done ? own.exit !== null : own.auto !== null && own.auto <= target)
  const outcome = own === null ? 'even' : won ? 'win' : 'loss'
  const entry: PlayResult = { id: ++counter, stake: 0, payout: 0, mult: target * 100, outcome }
  set((s) => ({ phase: 'crashed', crashPoint: target, recent: [entry, ...s.recent].slice(0, 10) }))
  until = Date.now() + (withBots() ? PAUSE_BOTS : PAUSE_ALONE)
  if (active()) play('crash')
  plan(until - Date.now())
}

function openBetting(): void {
  const s = get()
  const startAt = Date.now() + BETTING_MS
  set({ phase: 'betting', startAt, own: null, crashPoint: null, exitable: false, bots: createBots() })
  if (s.queued || s.series.running) void book(startAt)
  else plan(BETTING_MS)
}

/** Ohne Bots: Die Runde beginnt sofort mit dem eigenen Einsatz */
function bookNow(): Promise<void> {
  const startAt = Date.now()
  set({ phase: 'betting', startAt, own: null, crashPoint: null, exitable: false, bots: [] })
  return book(startAt)
}

async function book(startedAt: number): Promise<void> {
  if (!profileId || get().booking) return
  const owner = profileId
  set({ booking: true, queued: false })
  play('bet')
  try {
    const { round, state, profile } = await placeBet(owner, crashEngine, options(), readStake(key()), { startedAt })
    syncProfile(profile)
    if (profileId !== owner) return // Profil gewechselt: Die Runde wird beim nächsten Aktivieren abgerechnet
    target = state.crashAt
    set({ own: { id: round.id!, stake: round.stake, auto: state.auto, exit: null, payout: 0, done: false } })
  } catch (error) {
    if (profileId !== owner) return
    if (get().series.running) stopSeries(error instanceof PlayError && error.code === 'balance' ? 'balance' : 'error')
    else showError(error)
    if (!withBots()) set({ phase: 'idle' })
  } finally {
    if (profileId === owner) {
      set({ booking: false })
      advance()
    }
  }
}

async function act(action: CrashAction): Promise<void> {
  const own = get().own
  if (!own || own.done || settling) return
  const owner = profileId
  settling = true
  try {
    const { round, state, profile } = await actOnRound(crashEngine, own.id, action)
    syncProfile(profile)
    if (profileId !== owner) return
    set({ own: { ...own, exit: state.exit, payout: round.payout, done: true } })
    const result = toResult(round)
    if (active()) {
      if (action.type === 'cashout' || state.exit !== null) play('cash')
      celebrate(result)
    } else toast(`Crash: ${state.exit === null ? 'verloren' : `ausgestiegen bei ${formatMult(result.mult)}`}, ${formatSigned(result.payout - result.stake)} KLG`, result.outcome === 'win' ? 'win' : 'info')
    countSeries(result)
    // Allein gibt es nach dem Ausstieg nichts mehr abzuwarten
    if (get().phase === 'running' && state.exit !== null && !withBots()) crash()
  } catch (error) {
    showError(error)
  } finally {
    settling = false
    if (profileId === owner) advance()
  }
}

// ---------- Bedienung ----------

/** Setzt je nach Phase sofort oder merkt für die nächste Runde vor */
export function pressBet(): void {
  const s = get()
  if (s.booking || !ready) return
  if (s.phase === 'betting' && !s.own) void book(s.startAt)
  else if (s.phase === 'idle' || (s.phase === 'crashed' && !withBots() && !ownOpen())) void bookNow()
  else if (s.phase !== 'betting') set({ queued: !s.queued })
}

export function pressExit(): void {
  const at = crashValue(Date.now() - get().startAt)
  if (at >= CRASH_MIN) void act({ type: 'cashout', at })
}

export const setCrashMode = (mode: CrashStore['mode']): void => set({ mode })

export function startSeries(): void {
  if (get().series.running || get().queued || ownOpen() || options().auto === null) return
  baseStake = readStake(key())
  set({ series: { running: true, played: 0, net: 0 }, mode: 'auto' })
  const s = get()
  if (s.phase === 'betting' && !s.own) void book(s.startAt)
  else if (!withBots() && s.phase !== 'running') void bookNow()
}

export function stopSeries(reason: StopReason): void {
  const { series } = get()
  if (!series.running) return
  set({ series: { ...series, running: false } })
  writeStake(key(), baseStake)
  if (reason !== 'user' && reason !== 'left') toast(`${STOP_TEXT[reason]} Ergebnis: ${formatSigned(series.net)} KLG`, series.net > 0 ? 'win' : 'info')
}

function countSeries(result: PlayResult): void {
  const { series } = get()
  if (!series.running) return
  const next = { running: true, played: series.played + 1, net: series.net + result.payout - result.stake }
  set({ series: next })
  const step = afterRound(readAuto(key()), next, result.outcome, { stake: readStake(key()) }, { stake: baseStake })
  if ('stop' in step) stopSeries(step.stop)
  else writeStake(key(), step.stakes.stake!)
}

// ---------- Lebenszyklus ----------

function kick(): void {
  if (!ready) return
  if (get().phase === 'idle' && active() && withBots()) openBetting()
  else advance()
}

/** Spielbildschirm geöffnet */
export function enterCrash(): () => void {
  visible = true
  kick()
  return () => {
    visible = false
    stopSeries('left')
    set({ queued: false })
    setPlaying(false)
    // Eine eigene Runde läuft in Echtzeit weiter, alles andere endet mit dem Bildschirm
    if (!ownOpen() && !get().booking) {
      clearTimeout(timer)
      set({ phase: 'idle', own: null, crashPoint: null })
    }
  }
}

/** Übernimmt ein Profil und rechnet eine liegen gebliebene Runde ab oder führt sie fort */
export function attachCrash(id: string): () => void {
  profileId = id
  ready = false
  void loadOpenRound(id, crashEngine).then((open) => {
    if (profileId !== id) return
    if (open) {
      const { round, state } = open
      target = state.crashAt
      const startAt = round.startedAt ?? round.time
      set({
        phase: Date.now() < startAt ? 'betting' : 'running',
        startAt,
        own: { id: round.id!, stake: round.stake, auto: state.auto, exit: null, payout: 0, done: false },
      })
    }
    ready = true
    kick()
  }, showError)
  const onVisibility = (): void => {
    if (document.hidden) {
      stopSeries('left')
      set({ queued: false })
    } else kick()
  }
  document.addEventListener('visibilitychange', onVisibility)
  return () => {
    document.removeEventListener('visibilitychange', onVisibility)
    clearTimeout(timer)
    profileId = null
    ready = false
    settling = false
    set({ ...START })
  }
}
