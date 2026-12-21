import { useCallback, useEffect, useState } from 'react'
import { showError, useApp } from '../../app/store.ts'
import type { GameId } from '../../core/engine/types.ts'
import { formatAmount, formatMult } from '../../core/money/money.ts'
import { listRounds, outcomeOf } from '../../core/rounds/service.ts'
import type { Round } from '../../core/storage/db.ts'
import { GAME_BY_ID, GAMES } from '../../games/registry.tsx'
import { Segmented } from '../../ui/controls.tsx'
import { RoundSheet } from './RoundSheet.tsx'
import { Stats } from './Stats.tsx'

const PAGE = 50
const when = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })

function Rounds() {
  const profileId = useApp((s) => s.profile!.id)
  const balance = useApp((s) => s.profile!.balance)
  const [gameId, setGameId] = useState<GameId | null>(null)
  const [winsOnly, setWinsOnly] = useState(false)
  const [rounds, setRounds] = useState<Round[] | null>(null)
  const [more, setMore] = useState(false)
  const [open, setOpen] = useState<number | null>(null)

  const load = useCallback(async (before?: number) => {
    const page = await listRounds(profileId, { gameId, winsOnly }, PAGE, before)
    setMore(page.length === PAGE)
    setRounds((old) => (before && old ? [...old, ...page] : page))
  }, [profileId, gameId, winsOnly])
  useEffect(() => void load().catch(showError), [load, balance])

  return (
    <section className="verlauf">
      <div className="verlauf-filter">
        <select aria-label="Spiel" value={gameId ?? ''} onChange={(e) => setGameId((e.target.value || null) as GameId | null)}>
          <option value="">Alle Spiele</option>
          {GAMES.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
        <button type="button" className="knopf" aria-pressed={winsOnly} onClick={() => setWinsOnly(!winsOnly)}>Nur Gewinne</button>
      </div>
      {rounds?.length === 0 && (
        <div className="leer">
          <h3>Keine Runden</h3>
          <p>{gameId || winsOnly ? 'Zu diesem Filter gibt es nichts.' : 'Sobald du spielst, steht hier jede Runde.'}</p>
          <a className="knopf" href="#/">Zur Lobby</a>
        </div>
      )}
      <ul className="buchungen">
        {rounds?.map((r) => {
          const outcome = outcomeOf(r.stake, r.payout)
          return (
            <li key={r.id}>
              <button type="button" onClick={() => setOpen(r.id!)}>
                <span><b>{GAME_BY_ID[r.gameId].name}</b><span className="leise klein num">{when.format(r.time)} · Einsatz {formatAmount(r.stake)}</span></span>
                <span className="num betrag"><b className={outcome === 'win' ? 'gewinn' : ''}>{outcome === 'win' ? '+' : ''}{formatAmount(r.payout)}</b><span className="leise klein">{formatMult(r.multiplier)}</span></span>
              </button>
            </li>
          )
        })}
      </ul>
      {more && <button type="button" className="knopf voll" onClick={() => void load(rounds!.at(-1)!.id).catch(showError)}>Ältere anzeigen</button>}
      {open !== null && <RoundSheet roundId={open} onClose={() => setOpen(null)} />}
    </section>
  )
}

export default function History() {
  const [tab, setTab] = useState<'runden' | 'statistik'>('runden')
  return (
    <div className="verlauf-seite">
      <h1>Verlauf und Statistik</h1>
      <Segmented hideLabel label="Ansicht" value={tab} onChange={setTab} options={[{ value: 'runden', label: 'Verlauf' }, { value: 'statistik', label: 'Statistik' }]} />
      {tab === 'runden' ? <Rounds /> : <Stats />}
    </div>
  )
}
