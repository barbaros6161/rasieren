import { BRAND } from '../../config/brand.ts'
import { useEffect, useRef, useState } from 'react'
import { useApp } from '../../app/store.ts'
import { formatAmount, formatMult, payoutFor } from '../../core/money/money.ts'
import { DecimalField, Toggle } from '../../ui/controls.tsx'
import { GameFrame, type MainButton } from '../shared/GameFrame.tsx'
import { DEFAULT_STAKE, prefKey, usePrefs, writeAuto, writeOptions, writeStake } from '../shared/prefs.ts'
import { DEFAULT_AUTO } from '../../core/autobet/autobet.ts'
import { BETTING_MS, CRASH_DEFAULTS, enterCrash, pressBet, pressExit, setCrashMode, startSeries, stopSeries, useCrash } from './controller.ts'
import { Curve } from './Curve.tsx'
import { CRASH_MAX, CRASH_MIN, crashValue, type CrashOptions } from './engine.ts'
import './crash.css'

/** Beschriftung, die im Takt des Bildschirms mitläuft */
function Live({ text }: { text: () => string }) {
  const node = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    let frame = requestAnimationFrame(function paint() {
      if (node.current) node.current.textContent = text()
      frame = requestAnimationFrame(paint)
    })
    return () => cancelAnimationFrame(frame)
  }, [text])
  return <span ref={node}>{text()}</span>
}

const seconds = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const countdown = (): string => `Start in ${seconds.format(Math.max(0, useCrash.getState().startAt - Date.now()) / 1000)} s`
const current = (): number => crashValue(Date.now() - useCrash.getState().startAt)
const cashLabel = (): string => `Auszahlen ${formatAmount(payoutFor(useCrash.getState().own?.stake ?? 0, current() * 100))} ${BRAND.coinCode}`

/** Balken der Einsatzphase. Startet nach einer Rückkehr dort, wo die Systemzeit steht. */
function BettingBar({ startAt }: { startAt: number }) {
  const [delay] = useState(() => Math.min(0, startAt - BETTING_MS - Date.now()))
  return <div className="crash-balken" style={{ animationDuration: `${BETTING_MS}ms`, animationDelay: `${delay}ms` }} aria-hidden="true" />
}

function Bots() {
  const { bots, phase, startAt, crashPoint } = useCrash()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (phase !== 'running') return
    const timer = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(timer)
  }, [phase])
  if (bots.length === 0) return null
  const value = crashPoint ?? (phase === 'running' ? crashValue(now - startAt) : 0)
  const left = bots.filter((b) => b.exit <= value).length
  return (
    <section className="crash-bots" aria-label="Mitspieler">
      <h2>{bots.length} Mitspieler <span className="leise num">{phase === 'betting' ? 'alle erfunden' : `${left} ausgestiegen`}</span></h2>
      <ul>
        {bots.map((b) => {
          const out = b.exit <= value
          return (
            <li key={b.name} className={out ? 'raus' : ''}>
              <span className="bot-marke">Bot</span>
              <span className="bot-name">{b.name}</span>
              <span className="num leise">{formatAmount(b.stake)}</span>
              <span className={`num bot-stand ${out ? 'gewinn' : crashPoint !== null ? 'verlust' : 'leise'}`}>{out ? formatMult(b.exit * 100) : crashPoint !== null ? '✕ raus' : phase === 'betting' ? 'dabei' : '…'}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export default function View() {
  const key = prefKey(useApp((s) => s.profile!.id), 'crash')
  const bots = useApp((s) => s.profile!.settings.bots)
  const options = usePrefs((s) => (s.options[key] as CrashOptions | undefined) ?? CRASH_DEFAULTS)
  const stake = usePrefs((s) => s.stake[key] ?? DEFAULT_STAKE)
  const autoConfig = usePrefs((s) => s.auto[key] ?? DEFAULT_AUTO)
  const { phase, startAt, own, queued, booking, exitable, recent, series, mode } = useCrash()
  useEffect(() => enterCrash(), [])

  const open = own !== null && !own.done
  const locked = open || queued || booking
  const main: MainButton = open
    ? phase === 'running'
      ? { label: <Live text={cashLabel} />, kind: 'cash', disabled: !exitable, onPress: pressExit }
      : { label: 'Gesetzt', sub: `${formatAmount(own.stake)} ${BRAND.coinCode}`, kind: 'quiet', disabled: true, onPress: () => undefined }
    : booking
      ? { label: 'Gesetzt', kind: 'quiet', disabled: true, onPress: () => undefined }
      : queued
        ? { label: 'Vorgemerkt', sub: 'Tippen zum Abwählen', kind: 'quiet', onPress: pressBet }
        : phase === 'running' || (phase === 'crashed' && bots) || (phase === 'betting' && own !== null)
          ? { label: 'Für nächste Runde setzen', kind: 'bet', onPress: pressBet }
          : { label: 'Setzen', kind: 'bet', onPress: pressBet }

  const status = own?.done
    ? own.exit !== null
      ? <span className="gewinn num">Ausgestiegen bei {formatMult(own.exit * 100)}, +{formatAmount(own.payout)} {BRAND.coinCode}</span>
      : <span className="verlust">Abgebrochen, Einsatz verloren</span>
    : phase === 'crashed'
      ? <span className="verlust">Abgebrochen</span>
      : phase === 'betting'
        ? <span className="num"><Live text={countdown} /></span>
        : phase === 'running'
          ? <span className="leise num">{open ? (own.auto !== null ? `Automatisch raus bei ${formatMult(own.auto * 100)}` : 'Du bist dabei') : 'Du schaust zu'}</span>
          : <span className="leise">Setz, und die Kurve startet</span>

  return (
    <GameFrame
      id="crash"
      locked={locked}
      stake={{ value: stake, onChange: (v) => writeStake(key, v) }}
      main={main}
      auto={{ ...series, mode: series.running ? 'auto' : mode, setMode: setCrashMode, config: autoConfig, setConfig: (c) => writeAuto(key, c), start: startSeries, stop: () => stopSeries('user') }}
      autoBlocked={options.auto === null ? 'Automatischen Ausstieg einschalten' : null}
      recent={recent}
      controls={
        <div className="crash-auto">
          <Toggle label="Automatischer Ausstieg" checked={options.auto !== null} onChange={(on) => { if (!locked && !series.running) writeOptions(key, { auto: on ? 200 : null }) }} />
          {options.auto !== null && <DecimalField label="Ausstieg bei" unit="×" value={options.auto} min={CRASH_MIN} max={CRASH_MAX} disabled={locked || series.running} onChange={(auto) => writeOptions(key, { auto })} />}
        </div>
      }
      below={<Bots />}
      stage={
        <div className="crash" data-phase={phase}>
          <Curve />
          <p className="crash-status">{status}</p>
          {phase === 'betting' && bots && <BettingBar key={startAt} startAt={startAt} />}
        </div>
      }
    />
  )
}
