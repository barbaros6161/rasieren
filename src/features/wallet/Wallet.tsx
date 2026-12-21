import { useCallback, useEffect, useState } from 'react'
import { addCoins, showError, syncProfile, toast, useApp, useBalance } from '../../app/store.ts'
import { BRAND } from '../../config/brand.ts'
import { LIMITS } from '../../config/limits.ts'
import { formatAmount, formatSigned } from '../../core/money/money.ts'
import { listLedger, resetBalance } from '../../core/rounds/service.ts'
import type { LedgerEntry, LedgerType } from '../../core/storage/db.ts'
import { GAME_BY_ID } from '../../games/registry.tsx'
import { DecimalField, Sheet, useCountUp } from '../../ui/controls.tsx'
import { CoinMark, Icon } from '../../ui/Icon.tsx'
import { RoundSheet } from '../history/RoundSheet.tsx'

const QUICK = [10_000, 100_000, 1_000_000, 10_000_000]

function TopUpForm({ onDone }: { onDone?: () => void }) {
  const [amount, setAmount] = useState(100_000)
  const [busy, setBusy] = useState(false)
  return (
    <form
      className="aufladen"
      onSubmit={(e) => {
        e.preventDefault()
        if (busy) return
        setBusy(true)
        addCoins(amount)
          .then((credited) => {
            if (credited > 0) toast(`${formatAmount(credited)} ${BRAND.coinCode} hinzugefügt.`, 'win')
            onDone?.()
          })
          .catch(showError)
          .finally(() => setBusy(false))
      }}
    >
      <DecimalField label="Betrag" value={amount} onChange={setAmount} min={LIMITS.minTopUp} max={LIMITS.maxBalance} unit={BRAND.coinCode} />
      <div className="schnellwahl">
        {QUICK.map((q) => (
          <button key={q} type="button" className="knopf geist num" aria-pressed={q === amount} onClick={() => setAmount(q)}>{(q / 100).toLocaleString('de-DE')}</button>
        ))}
      </div>
      <button type="submit" className="hauptknopf" disabled={busy}>Spielgeld hinzufügen</button>
    </form>
  )
}

export const TopUpSheet = ({ onClose }: { onClose: () => void }) => (
  <Sheet title="Coins hinzufügen" onClose={onClose}>
    <TopUpForm onDone={onClose} />
  </Sheet>
)

const TYPES: { value: LedgerType; label: string }[] = [
  { value: 'topup', label: 'Aufladung' },
  { value: 'stake', label: 'Einsatz' },
  { value: 'payout', label: 'Auszahlung' },
  { value: 'reset', label: 'Zurücksetzung' },
  { value: 'start', label: 'Startguthaben' },
]
const TYPE_LABEL = Object.fromEntries(TYPES.map((t) => [t.value, t.label])) as Record<LedgerType, string>
const PAGE = 40
const when = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })

function Bookings() {
  const profile = useApp((s) => s.profile!)
  const [filter, setFilter] = useState<LedgerType | null>(null)
  const [entries, setEntries] = useState<LedgerEntry[] | null>(null)
  const [more, setMore] = useState(false)
  const [round, setRound] = useState<number | null>(null)
  const load = useCallback(async (before?: number) => {
    const page = await listLedger(profile.id, filter, PAGE, before)
    setMore(page.length === PAGE)
    setEntries((old) => (before && old ? [...old, ...page] : page))
  }, [profile.id, filter])
  // Neu laden, sobald sich das Guthaben ändert
  useEffect(() => void load().catch(showError), [load, profile.balance])

  return (
    <section>
      <h2>Buchungen</h2>
      <div className="filter" role="group" aria-label="Buchungen filtern">
        <button type="button" aria-pressed={filter === null} onClick={() => setFilter(null)}>Alle</button>
        {TYPES.map((t) => <button key={t.value} type="button" aria-pressed={filter === t.value} onClick={() => setFilter(t.value)}>{t.label}</button>)}
      </div>
      {entries?.length === 0 && <div className="leer"><h3>Keine Buchungen</h3><p>In dieser Ansicht gibt es noch nichts.</p><a className="knopf" href="#/">Zur Lobby</a></div>}
      <ul className="buchungen">
        {entries?.map((e) => {
          const row = (
            <>
              <span><b>{TYPE_LABEL[e.type]}{e.gameId ? ` · ${GAME_BY_ID[e.gameId]?.name}` : ''}</b><span className="leise klein num">{when.format(e.time)}</span></span>
              <span className="num betrag"><b className={e.amount > 0 ? 'gewinn' : ''}>{formatSigned(e.amount)}</b><span className="leise klein">{formatAmount(e.balanceAfter)}</span></span>
            </>
          )
          return <li key={e.id}>{e.roundId ? <button type="button" onClick={() => setRound(e.roundId!)}>{row}</button> : <div>{row}</div>}</li>
        })}
      </ul>
      {more && <button type="button" className="knopf voll" onClick={() => void load(entries!.at(-1)!.id).catch(showError)}>Ältere anzeigen</button>}
      {round !== null && <RoundSheet roundId={round} onClose={() => setRound(null)} />}
    </section>
  )
}

export function Wallet() {
  const profile = useApp((s) => s.profile!)
  const shown = useCountUp(useBalance())
  const [asking, setAsking] = useState(false)
  return (
    <div className="wallet">
      <h1 className="sr">Wallet</h1>
      <section className="guthaben schnitt">
        <span className="leise">Guthaben · Spielgeld</span>
        <p className="num"><CoinMark size={30} /><b className="display">{formatAmount(shown)}</b><span className="leise">{BRAND.coinCode}</span></p>
      </section>
      <section className="karte">
        <h2>Coins hinzufügen</h2>
        <TopUpForm />
      </section>
      <Bookings />
      <button type="button" className="knopf geist" onClick={() => setAsking(true)}><Icon name="undo" size={20} />Guthaben zurücksetzen</button>
      {asking && (
        <Sheet title="Guthaben zurücksetzen?" onClose={() => setAsking(false)}>
          <p>Dein Guthaben wird auf {formatAmount(BRAND.startBalance)} {BRAND.coinCode} gesetzt. Verlauf und Statistik bleiben erhalten.</p>
          <button type="button" className="knopf akzent" onClick={() => resetBalance(profile.id).then((p) => { syncProfile(p); setAsking(false) }).catch(showError)}>Zurücksetzen</button>
          <button type="button" className="knopf" onClick={() => setAsking(false)}>Abbrechen</button>
        </Sheet>
      )}
    </div>
  )
}
