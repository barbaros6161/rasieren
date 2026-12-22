import { BRAND } from '../../config/brand.ts'
import { create } from 'zustand'
import { noteCapped, refreshProfiles, setPlaying, showError, syncProfile, toast, useApp } from '../../app/store.ts'
import { play } from '../../core/audio/audio.ts'
import { afterRound, STOP_TEXT, type StopReason } from '../../core/autobet/autobet.ts'
import { formatMult, formatSigned } from '../../core/money/money.ts'
import { actOnRound, getRound, getSeed, latestRounds, loadOpenRound, outcomeOf, placeBet, PlayError, replay } from '../../core/rounds/service.ts'
import type { Round } from '../../core/storage/db.ts'
import { holdPrefs, prefKey, readAuto, readStake, releasePrefs, usePrefs, writeStake } from '../shared/prefs.ts'
import { celebrate, toResult, type PlayResult } from '../shared/useGame.ts'
import { createBots, type Bot } from './bots.ts'
import { crashEngine, crashTime, crashValue, CRASH_MIN, type CrashAction, type CrashOptions } from './engine.ts'
import { randomCrashPoint } from './random.ts'

export const BETTING_MS = 6000
const PAUSE_BOTS = 3000
const PAUSE_ALONE = 1300
/** Abstand, in dem eine gescheiterte Abrechnung wiederholt wird */
const RETRY_MS = 1000

export interface OwnRound {
  id: number
  stake: number
  auto: number | null
  exit: number | null
  payout: number
  done: boolean
  /** Gehört zu einer Serie und zählt dort mit, auch wenn sie inzwischen gestoppt ist */
  series: boolean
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
/** Gescheiterte Abrechnung. Ein Ausstieg von Hand behält beim nächsten Versuch seinen Stand. */
let retry: { action: CrashAction; at: number } | null = null
/** Zählt jede Anmeldung. Verspätete Antworten aus einer früheren werden verworfen. */
let session = 0
let baseStake = 0
let counter = 0
let timer: ReturnType<typeof setTimeout> | undefined

const key = (): string => prefKey(profileId!, 'crash')
const options = (): CrashOptions => (usePrefs.getState().options[key()] as CrashOptions | undefined) ?? CRASH_DEFAULTS
const withBots = (): boolean => useApp.getState().profile?.settings.bots ?? false
const ownOpen = (): boolean => get().own?.done === false
const active = (): boolean => visible && !document.hidden

const showPlaying = (s: CrashStore): void => {
  if (visible) setPlaying(s.own?.done === false || s.series.running || s.queued)
}
useCrash.subscribe(showPlaying)

function plan(ms: number): void {
  clearTimeout(timer)
  timer = setTimeout(advance, Math.min(Math.max(ms, 0) + 1, 2 ** 31 - 1))
}

/** Rechnet die eigene Runde ab, nach einem Fehler erst mit etwas Abstand wieder */
function settle(): void {
  if (!settling && (!retry || Date.now() >= retry.at)) void act(retry?.action ?? { type: 'settle' })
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
    if (open && (retry || now >= autoAt || now >= end)) settle()
    if (now >= end) return crash()
    if (!s.exitable && now >= exitAt) set({ exitable: true })
    return plan(Math.min(...[end, autoAt, exitAt, retry?.at ?? end].filter((t) => t > now)) - now)
  }
  if (s.phase === 'crashed') {
    if (ownOpen()) {
      settle()
      if (!settling && retry) plan(retry.at - now)
      return // sonst geht es nach der Abrechnung weiter
    }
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
  plan(Math.min(until, retry?.at ?? until) - Date.now())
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
  const mine = session
  const series = get().series.running
  set({ booking: true, queued: false })
  play('bet')
  try {
    const { round, state, profile } = await placeBet(profileId, crashEngine, options(), readStake(key()), { startedAt })
    syncProfile(profile)
    if (session !== mine) return // Profil gewechselt: Die Runde wird beim nächsten Aktivieren abgerechnet
    target = state.crashAt
    set({ own: { id: round.id!, stake: round.stake, auto: state.auto, exit: null, payout: 0, done: false, series } })
  } catch (error) {
    if (session !== mine) return
    if (get().series.running) stopSeries(error instanceof PlayError && error.code === 'balance' ? 'balance' : 'error')
    else showError(error)
    if (!withBots()) set({ phase: 'idle' })
  } finally {
    if (session === mine) {
      set({ booking: false })
      advance()
    }
  }
}

async function act(action: CrashAction): Promise<void> {
  const own = get().own
  if (!own || own.done || settling) return
  const mine = session
  settling = true
  try {
    const { round, state, profile, credited } = await actOnRound(crashEngine, own.id, action)
    syncProfile(profile)
    if (session !== mine) return
    noteCapped(round.payout, credited)
    const result = conclude(own, round, state.exit)
    if (active()) {
      if (action.type === 'cashout' || state.exit !== null) play('cash')
      celebrate(result)
    } else toast(`Crash: ${state.exit === null ? 'verloren' : `ausgestiegen bei ${formatMult(result.mult)}`}, ${formatSigned(result.payout - result.stake)} ${BRAND.coinCode}`, result.outcome === 'win' ? 'win' : 'info')
    // Allein gibt es nach dem Ausstieg nichts mehr abzuwarten
    if (get().phase === 'running' && state.exit !== null && !withBots()) crash()
  } catch (error) {
    if (session === mine) await recover(own, action, error).catch(showError)
  } finally {
    if (session === mine) {
      settling = false
      advance()
    }
  }
}

/** Übernimmt das gespeicherte Ergebnis in Anzeige, Ergebnisleiste und Serie */
function conclude(own: OwnRound, round: Round, exit: number | null): PlayResult {
  retry = null
  const result = toResult(round)
  set((s) => ({
    own: { ...own, exit, payout: round.payout, done: true },
    // Der Abbruch kann vor dem Ende der Buchung gezeigt worden sein
    recent: s.phase === 'crashed' ? s.recent.map((r, i) => (i === 0 ? { ...r, outcome: result.outcome } : r)) : s.recent,
  }))
  countSeries(own, result)
  return result
}

/** Nach einem Fehler entscheidet der gespeicherte Stand, wie es weitergeht */
async function recover(own: OwnRound, action: CrashAction, error: unknown): Promise<void> {
  const mine = session
  const again = retry !== null
  // Eine abgelehnte Eingabe wird nicht wiederholt, die Runde läuft einfach weiter
  retry = error instanceof PlayError && action.type === 'cashout' ? null : { action, at: Date.now() + RETRY_MS }
  const saved = await getRound(own.id).catch(() => 'unknown' as const)
  if (session !== mine) return
  if (saved === 'unknown' || saved?.status === 'open') {
    if (!again) toast('Die Abrechnung hat nicht geklappt. Sie wird gleich wiederholt.', 'error')
    return
  }
  // Schon erledigt, etwa in einem anderen Fenster, oder gelöscht
  const seed = saved && (await getSeed(saved.seedId))
  if (session !== mine) return
  if (saved && seed) conclude(own, saved, replay(crashEngine, saved, seed).state.exit)
  else {
    retry = null
    stopSeries('error')
    set({ own: null })
  }
  await refreshProfiles()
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
  holdPrefs(key())
  set({ series: { running: true, played: 0, net: 0 }, mode: 'auto' })
  const s = get()
  if (s.phase === 'betting' && !s.own) void book(s.startAt)
  else if (!withBots() && s.phase !== 'running') void bookNow()
}

export function stopSeries(reason: StopReason): void {
  const { series } = get()
  if (!series.running) return
  set({ series: { ...series, running: false } })
  releasePrefs(key())
  writeStake(key(), baseStake)
  if (reason !== 'user' && reason !== 'left') toast(`${STOP_TEXT[reason]} Ergebnis: ${formatSigned(series.net)} ${BRAND.coinCode}`, series.net > 0 ? 'win' : 'info')
}

function countSeries(own: OwnRound, result: PlayResult): void {
  if (!own.series) return
  const { series } = get()
  const next = { ...series, played: series.played + 1, net: series.net + result.payout - result.stake }
  set({ series: next })
  if (!series.running) return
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
  showPlaying(get())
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

/** Abbruchpunkte der letzten eigenen Runden, damit die Leiste nach dem Öffnen nicht leer ist */
async function loadRecent(id: string): Promise<PlayResult[]> {
  const rounds = await latestRounds(id, 'crash', 10)
  return Promise.all(
    rounds.map(async (r) => {
      const { state } = replay(crashEngine, r, (await getSeed(r.seedId))!)
      return { id: ++counter, stake: 0, payout: 0, mult: state.crashAt * 100, outcome: outcomeOf(r.stake, r.payout) }
    }),
  )
}

/** Übernimmt ein Profil und rechnet eine liegen gebliebene Runde ab oder führt sie fort */
export function attachCrash(id: string): () => void {
  const mine = ++session
  profileId = id
  ready = false
  settling = false
  retry = null
  void loadOpenRound(id, crashEngine).then((open) => {
    if (session !== mine) return
    if (open) {
      const { round, state } = open
      target = state.crashAt
      const startAt = round.startedAt ?? round.time
      set({
        phase: Date.now() < startAt ? 'betting' : 'running',
        startAt,
        own: { id: round.id!, stake: round.stake, auto: state.auto, exit: null, payout: 0, done: false, series: false },
      })
    }
    ready = true
    kick()
  }, showError)
  void loadRecent(id).then((old) => {
    if (session === mine) set((s) => ({ recent: [...s.recent, ...old].slice(0, 10) }))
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
    stopSeries('left')
    session++
    profileId = null
    ready = false
    set({ ...START })
  }
}
