import { BRAND } from '../../config/brand.ts'
import { useCallback, useEffect, useRef, useState } from 'react'
import { pathParts, usePath } from '../../app/route.ts'
import { showError, toast, useApp } from '../../app/store.ts'
import type { GameEngine, GameId } from '../../core/engine/types.ts'
import { FairStream, sha256Hex } from '../../core/fairness/stream.ts'
import { effectiveMult, formatAmount, formatMult, parseDecimal, toInput } from '../../core/money/money.ts'
import { currentSeed, getRound, getSeed, listSeeds, openRounds, replay, rotateSeed } from '../../core/rounds/service.ts'
import type { Round, SeedPair } from '../../core/storage/db.ts'
import { DEFAULT_FIELDS, describeDraw, describeState, fromFields, OPTION_FIELDS, toFields, type Line } from '../../games/describe.ts'
import { ENGINES } from '../../games/engines.ts'
import { GAME_BY_ID, GAMES } from '../../games/registry.tsx'
import { Icon } from '../../ui/Icon.tsx'
import { Lines } from '../history/RoundSheet.tsx'

type Engine = GameEngine<unknown, unknown, unknown>

/** Ohne HTTPS gibt es keine Zwischenablage */
async function copy(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
    toast('Kopiert.')
  } catch {
    toast('Kopieren ist hier nicht möglich.', 'error')
  }
}

function Copy({ text, label }: { text: string; label: string }) {
  return (
    <button type="button" className="symbolknopf" aria-label={`${label} kopieren`} onClick={() => void copy(text)}>
      <Icon name="copy" size={20} />
    </button>
  )
}

function Seeds({ onChange }: { onChange: () => void }) {
  const profileId = useApp((s) => s.profile!.id)
  const [seed, setSeed] = useState<SeedPair | null>(null)
  const [old, setOld] = useState<SeedPair[]>([])
  const [open, setOpen] = useState<Round[]>([])
  const [client, setClient] = useState('')
  const load = useCallback(async () => {
    const [now, all, running] = await Promise.all([currentSeed(profileId), listSeeds(profileId), openRounds(profileId)])
    setSeed(now)
    setClient(now.clientSeed)
    setOld(all.filter((s) => s.revealedAt))
    setOpen(running)
  }, [profileId])
  useEffect(() => void load().catch(showError), [load])
  if (!seed) return null
  return (
    <>
      <section className="karte">
        <h2>Aktives Seed-Paar</h2>
        <dl className="seed-liste">
          <dt>Prüfsumme des Server-Seeds (SHA-256)</dt>
          <dd>{seed.serverHash}<Copy text={seed.serverHash} label="Prüfsumme" /></dd>
          <dt>Nächster Zähler</dt>
          <dd className="num">{seed.nextNonce}</dd>
        </dl>
        <form
          className="profil-form"
          onSubmit={(e) => {
            e.preventDefault()
            rotateSeed(profileId, client)
              .then(async () => {
                toast('Neues Seed-Paar aktiv. Der alte Server-Seed ist jetzt sichtbar.', 'win')
                await load()
                onChange()
              })
              .catch(showError)
          }}
        >
          <div className="feld">
            <label htmlFor="client-seed">Client-Seed</label>
            <input id="client-seed" type="text" className="schlicht" maxLength={64} value={client} autoComplete="off" autoCapitalize="off" spellCheck={false} onChange={(e) => setClient(e.target.value)} />
          </div>
          <button type="submit" className="knopf akzent" disabled={open.length > 0}>Seed-Paar wechseln</button>
        </form>
        {open.length > 0 && <p className="hinweistext">Beende zuerst: {open.map((r, i) => <span key={r.id}>{i > 0 && ', '}<a href={`#/spiel/${r.gameId}`}>{GAME_BY_ID[r.gameId].name}</a></span>)}</p>}
      </section>
      {old.length > 0 && (
        <details className="karte">
          <summary>Aufgedeckte Seeds ({old.length})</summary>
          {old.slice(0, 50).map((s) => (
            <dl className="seed-liste" key={s.id}>
              <dt>Server-Seed</dt>
              <dd>{s.serverSeed}<Copy text={s.serverSeed} label="Server-Seed" /></dd>
              <dt>Client-Seed</dt>
              <dd>{s.clientSeed}</dd>
              <dt>Runden</dt>
              <dd className="num">{s.nextNonce === 0 ? 'keine' : `Zähler 0 bis ${s.nextNonce - 1}`}</dd>
            </dl>
          ))}
        </details>
      )}
    </>
  )
}

interface Form { gameId: GameId; serverSeed: string; clientSeed: string; nonce: string; stake: string; hash: string; fields: Record<string, string> }
const EMPTY: Form = { gameId: 'dice', serverSeed: '', clientSeed: '', nonce: '0', stake: '10,00', hash: '', fields: DEFAULT_FIELDS.dice }

interface Check { hash: string; expected: string | null; lines: Line[]; compare: { label: string; ok: boolean; text: string }[] }

/** Rechnet eine Runde allein aus den Eingaben nach */
export function verify(form: Form, round: Round | null): Check | string {
  const engine = ENGINES[form.gameId] as unknown as Engine
  const serverSeed = form.serverSeed.trim()
  if (serverSeed === '') return 'Gib den aufgedeckten Server-Seed ein.'
  if (form.clientSeed === '' || form.clientSeed.length > 64 || form.clientSeed.includes(':')) return 'Der Client-Seed braucht 1 bis 64 Zeichen ohne Doppelpunkt.'
  if (!/^\d{1,15}$/.test(form.nonce.trim())) return 'Der Zähler ist eine ganze Zahl ab 0.'
  const nonce = Number(form.nonce)
  const options = fromFields(form.gameId, form.fields)
  const problem = engine.validate(options)
  if (problem) return problem
  const stake = engine.stakeOf ? engine.stakeOf(options) : parseDecimal(form.stake)
  if (stake === null || stake < 1) return 'Der Einsatz ist ungültig.'

  const seeds = { serverSeed, clientSeed: form.clientSeed }
  const actions = round?.actions ?? []
  const { state } = replay(engine, { options, baseStake: stake, nonce, actions }, seeds)
  const finished = engine.isFinished(state)
  const draw = describeDraw(form.gameId, options, new FairStream(serverSeed, form.clientSeed, nonce))
  const lines: Line[] = finished ? describeState(form.gameId, state) : []
  if (!round && draw) lines.splice(0, lines.length, ...draw)
  const compare: Check['compare'] = []
  if (finished && (round || !draw)) {
    const payout = engine.payout(state)
    // Verdoppeln, Teilen und Versicherung erhöhen den Einsatz während der Runde
    const mult = engine.multiplier ? engine.multiplier(state) : effectiveMult(payout, round?.stake ?? stake)
    lines.push(['Multiplikator', formatMult(mult)], ['Auszahlung', `${formatAmount(payout)} ${BRAND.coinCode}`])
    if (round) {
      compare.push({ label: 'Multiplikator', ok: mult === round.multiplier, text: `gespeichert ${formatMult(round.multiplier)}` })
      compare.push({ label: 'Auszahlung', ok: payout === round.payout, text: `gespeichert ${formatAmount(round.payout)} ${BRAND.coinCode}` })
    }
  }
  return { hash: sha256Hex(serverSeed), expected: form.hash.trim().toLowerCase() || null, lines, compare }
}

function Checker({ version }: { version: number }) {
  const path = usePath()
  const roundId = Number(pathParts(path).query.get('runde')) || null
  const profileId = useApp((s) => s.profile!.id)
  const section = useRef<HTMLElement>(null)
  const verdict = useRef<HTMLDivElement>(null)
  const [form, setForm] = useState<Form>(EMPTY)
  const [round, setRound] = useState<Round | null>(null)
  const [hidden, setHidden] = useState(false)
  const [result, setResult] = useState<Check | string | null>(null)

  useEffect(() => {
    if (roundId === null) return
    void (async () => {
      const r = await getRound(roundId)
      const seed = r && (await getSeed(r.seedId))
      if (!r || !seed || r.profileId !== profileId) return toast('Diese Runde ist nicht mehr gespeichert.', 'error')
      setRound(r)
      setHidden(!seed.revealedAt)
      setResult(null)
      const next: Form = {
        gameId: r.gameId, serverSeed: seed.revealedAt ? seed.serverSeed : '', clientSeed: seed.clientSeed, nonce: String(r.nonce),
        stake: toInput(r.baseStake), hash: seed.serverHash, fields: toFields(r.gameId, r.options),
      }
      setForm(next)
      if (seed.revealedAt && r.status === 'done') setResult(verify(next, r))
      requestAnimationFrame(() => section.current?.scrollIntoView({ block: 'start' }))
    })().catch(showError)
  }, [roundId, version, profileId])

  // Jede Änderung löst die Verbindung zur gespeicherten Runde, sonst würden falsche Aktionen nachgespielt
  const change = (c: Partial<Form>, keep = false): void => {
    setForm({ ...form, ...c })
    setResult(null)
    if (!keep) {
      setRound(null)
      setHidden(false)
    }
  }
  const text = (key: 'serverSeed' | 'clientSeed' | 'nonce' | 'stake' | 'hash', label: string, props: { inputMode?: 'numeric' | 'decimal'; keep?: boolean } = {}) => (
    <div className="feld">
      <label htmlFor={`pruef-${key}`}>{label}</label>
      <input id={`pruef-${key}`} type="text" className="schlicht" value={form[key]} inputMode={props.inputMode} autoComplete="off" autoCapitalize="off" spellCheck={false} onChange={(e) => change({ [key]: e.target.value }, props.keep)} />
    </div>
  )
  const outcome = (
    <div aria-live="polite" ref={verdict}>
      {typeof result === 'string' && <p className="verlust">{result}</p>}
      {result && typeof result !== 'string' && (
        <div className="pruef-ergebnis">
          <Verdict ok={result.expected === null ? null : result.expected === result.hash} yes="Prüfsumme stimmt" no="Prüfsumme weicht ab" none="Prüfsumme berechnet" text={result.hash} />
          {result.compare.map((c) => <Verdict key={c.label} ok={c.ok} yes={`${c.label} stimmt`} no={`${c.label} weicht ab`} text={c.text} />)}
          <Lines lines={result.lines} />
        </div>
      )}
    </div>
  )
  return (
    <section className="karte pruefer" ref={section}>
      <h2>Runde nachrechnen</h2>
      {round && <p className="leise">Runde Nr. {round.id}, {GAME_BY_ID[round.gameId].name}. Deine Aktionen werden mit nachgespielt.</p>}
      {hidden && <p className="hinweistext">Der Server-Seed dieser Runde ist noch geheim. Wechsle oben das Seed-Paar, dann wird er sichtbar und die Runde geprüft.</p>}
      {/* Eine Runde aus dem Verlauf zeigt ihr Ergebnis zuerst, eigene Eingaben zeigen es unter dem Knopf */}
      {round && outcome}
      <form
        className="pruef-form"
        onSubmit={(e) => {
          e.preventDefault()
          try {
            setResult(verify(form, round))
            requestAnimationFrame(() => verdict.current?.scrollIntoView({ block: 'nearest' }))
          } catch (error) {
            showError(error)
          }
        }}
      >
        <div className="feld">
          <label htmlFor="pruef-spiel">Spiel</label>
          <select id="pruef-spiel" value={form.gameId} onChange={(e) => { const gameId = e.target.value as GameId; change({ gameId, fields: DEFAULT_FIELDS[gameId] }) }}>
            {GAMES.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </div>
        {text('serverSeed', 'Server-Seed', { keep: true })}
        {text('clientSeed', 'Client-Seed')}
        {text('nonce', 'Zähler', { inputMode: 'numeric' })}
        {OPTION_FIELDS[form.gameId].map((f) => (
          <div className="feld" key={f.key}>
            <label htmlFor={`option-${f.key}`}><span>{f.label}</span>{f.hint && <span>{f.hint}</span>}</label>
            {f.choices ? (
              <select id={`option-${f.key}`} value={form.fields[f.key] ?? ''} onChange={(e) => change({ fields: { ...form.fields, [f.key]: e.target.value } })}>
                {f.choices.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            ) : (
              <input id={`option-${f.key}`} type="text" className="schlicht" value={form.fields[f.key] ?? ''} autoComplete="off" autoCapitalize="off" spellCheck={false} onChange={(e) => change({ fields: { ...form.fields, [f.key]: e.target.value } })} />
            )}
          </div>
        ))}
        {!ENGINES[form.gameId].stakeOf && text('stake', 'Einsatz', { inputMode: 'decimal' })}
        {text('hash', 'Prüfsumme zum Vergleich', { keep: true })}
        <button type="submit" className="knopf akzent">Nachrechnen</button>
      </form>
      {!round && outcome}
    </section>
  )
}

const Verdict = ({ ok, yes, no, none = '', text }: { ok: boolean | null; yes: string; no: string; none?: string; text: string }) => (
  <p className="urteil">
    <span className={ok === null ? 'leise' : ok ? 'gewinn' : 'verlust'}><Icon name={ok === false ? 'close' : 'check'} size={20} /></span>
    <span><b>{ok === null ? none : ok ? yes : no}</b><span className="leise klein num umbruch">{text}</span></span>
  </p>
)

export default function Fairness() {
  const [version, setVersion] = useState(0)
  return (
    <div className="fairness">
      <h1>Fairness</h1>
      <p className="leise">Jedes Ergebnis entsteht aus Server-Seed, Client-Seed und Zähler. „Server“ ist hier nur ein Fachbegriff, alles läuft auf deinem Gerät. Die Prüfung zeigt, dass Ergebnisse vor dem Einsatz feststanden und danach nicht verändert wurden. Einen Schutz gegen Manipulation am eigenen Gerät bietet sie nicht.</p>
      <Seeds onChange={() => setVersion((v) => v + 1)} />
      <Checker version={version} />
    </div>
  )
}
