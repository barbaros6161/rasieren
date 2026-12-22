import { lazy, Suspense, useEffect, useState } from 'react'
import { BRAND } from '../config/brand.ts'
import { unlockAudio } from '../core/audio/audio.ts'
import type { GameId } from '../core/engine/types.ts'
import { formatAmount, formatCompact } from '../core/money/money.ts'
import { GAME_BY_ID } from '../games/registry.tsx'
import { Avatar } from '../ui/Avatar.tsx'
import { useCountUp } from '../ui/controls.tsx'
import { Icon, Logo, type IconName } from '../ui/Icon.tsx'
import { GameList, Lobby } from '../features/lobby/Lobby.tsx'
import { ProfilePicker } from '../features/profile/Profiles.tsx'
import { TopUpSheet, Wallet } from '../features/wallet/Wallet.tsx'
import { ErrorBoundary } from './ErrorBoundary.tsx'
import { UpdateHint } from './UpdateHint.tsx'
import { navigate, pathParts, usePath } from './route.ts'
import { initApp, openTopUp, useApp, useBalance } from './store.ts'
import { useSingleWindow } from './singleWindow.ts'

const History = lazy(() => import('../features/history/History.tsx'))
const Fairness = lazy(() => import('../features/fairness/Fairness.tsx'))
const Settings = lazy(() => import('../features/settings/Settings.tsx'))
const CrashWatcher = lazy(() => import('../games/crash/Watcher.tsx'))

const MAIN: { path: string; label: string; icon: IconName }[] = [
  { path: '/', label: 'Lobby', icon: 'lobby' },
  { path: '/originals', label: 'Originals', icon: 'originals' },
  { path: '/slots', label: 'Slots', icon: 'slots' },
  { path: '/wallet', label: 'Wallet', icon: 'wallet' },
]
const EXTRA: typeof MAIN = [
  { path: '/verlauf', label: 'Verlauf und Statistik', icon: 'history' },
  { path: '/fairness', label: 'Fairness', icon: 'shield' },
  { path: '/einstellungen', label: 'Einstellungen', icon: 'settings' },
]

function Balance() {
  const shown = useCountUp(useBalance())
  return (
    <button type="button" className="kopf-guthaben num" onClick={() => navigate('/wallet')} aria-label={`Guthaben ${formatAmount(shown)} ${BRAND.coinName}, Spielgeld. Wallet öffnen`}>
      <b>{formatCompact(shown)} {BRAND.coinCode}</b>
      <small>Spielgeld</small>
    </button>
  )
}

function Header() {
  const profile = useApp((s) => s.profile)
  return (
    <header className="kopf">
      <a className="marke" href="#/" aria-label={`${BRAND.name}, zur Lobby`}>
        <Logo />
        <span className="display">{BRAND.name}</span>
      </a>
      {profile && (
        <>
          <Balance />
          <a className="kopf-avatar" href="#/profile" aria-label={`Profil ${profile.name}, Profile verwalten`}><Avatar index={profile.avatar} size={36} /></a>
        </>
      )}
    </header>
  )
}

function More() {
  return (
    <>
      <h1>Mehr</h1>
      <ul className="mehr-liste">
        {EXTRA.map((l) => (
          <li key={l.path}><a href={`#${l.path}`}><Icon name={l.icon} /><span>{l.label}</span><Icon name="next" size={20} /></a></li>
        ))}
      </ul>
    </>
  )
}

function Page({ path }: { path: string }) {
  const { name } = pathParts(path)
  if (name.startsWith('/spiel/')) {
    const meta = GAME_BY_ID[name.slice(7) as GameId]
    return meta ? <meta.View key={meta.id} /> : <NotFound />
  }
  switch (name) {
    case '/': return <Lobby />
    case '/originals': return <GameList kind="original" />
    case '/slots': return <GameList kind="slot" />
    case '/wallet': return <Wallet />
    case '/mehr': return <More />
    case '/verlauf': return <History />
    case '/fairness': return <Fairness />
    case '/einstellungen': return <Settings />
    default: return <NotFound />
  }
}

const NotFound = () => (
  <div className="leer">
    <h3>Diese Seite gibt es nicht</h3>
    <a className="knopf" href="#/">Zur Lobby</a>
  </div>
)

function Toasts() {
  const toasts = useApp((s) => s.toasts)
  const announcement = useApp((s) => s.announcement)
  return (
    <>
      <div className="meldungen" role="status" aria-live="polite">
        {toasts.map((t) => <div key={t.id} className={`meldung ${t.tone}`}>{t.text}</div>)}
      </div>
      <div className="sr" aria-live="polite">{announcement}</div>
    </>
  )
}

export function App() {
  const ready = useApp((s) => s.ready)
  const profile = useApp((s) => s.profile)
  const topUp = useApp((s) => s.topUpOpen)
  const path = usePath()
  const { name } = pathParts(path)
  const [failed, setFailed] = useState(false)
  const seat = useSingleWindow()

  useEffect(() => {
    if (seat.active) initApp().catch(() => setFailed(true))
  }, [seat.active])
  useEffect(() => {
    const unlock = (): void => unlockAudio()
    addEventListener('pointerdown', unlock)
    addEventListener('keydown', unlock)
    return () => {
      removeEventListener('pointerdown', unlock)
      removeEventListener('keydown', unlock)
    }
  }, [])
  useEffect(() => {
    // iOS lässt das Eingabefeld beim Tippen auf einen Knopf aktiv: Eingabe übernehmen und Tastatur schließen
    const leaveField = (e: MouseEvent): void => {
      const field = document.activeElement
      if (field instanceof HTMLInputElement && field.inputMode === 'decimal' && e.target instanceof Element && e.target.closest('button')) field.blur()
    }
    document.addEventListener('click', leaveField, true)
    return () => document.removeEventListener('click', leaveField, true)
  }, [])
  useEffect(() => {
    // Ohne Rückgabe: scrollTo liefert in neuen Browsern ein Promise
    scrollTo(0, 0)
  }, [name])

  if (seat.active === false)
    return (
      <main className="app vollbild">
        <Logo size={64} />
        <h1>Schon in einem anderen Fenster offen</h1>
        <p className="leise">Damit keine Runde doppelt gebucht wird, spielt immer nur ein Fenster.</p>
        <button type="button" className="knopf akzent" onClick={seat.takeOver}>Hier weiterspielen</button>
      </main>
    )
  if (failed)
    return (
      <main className="app vollbild">
        <Logo size={64} />
        <h1>Der Speicher lässt sich nicht öffnen</h1>
        <p className="leise">Im privaten Modus speichert der Browser nichts. Öffne die App in einem normalen Fenster.</p>
        <button type="button" className="knopf akzent" onClick={() => location.reload()}>Neu laden</button>
      </main>
    )
  if (!ready) return <main className="app vollbild" aria-busy="true"><Logo size={64} /></main>

  const picking = !profile || name === '/profile'
  const current = (p: string): 'page' | undefined => (p === name ? 'page' : undefined)
  return (
    <div className="app">
      <Header />
      {!picking && (
        <nav className="seitenleiste" aria-label="Hauptmenü">
          {[...MAIN, ...EXTRA].map((l) => <a key={l.path} href={`#${l.path}`} aria-current={current(l.path)}><Icon name={l.icon} size={22} />{l.label}</a>)}
        </nav>
      )}
      <main className="inhalt" style={picking ? { gridColumn: '1 / -1' } : undefined}>
        <UpdateHint />
        <ErrorBoundary key={name}>
          {picking ? <ProfilePicker /> : <Suspense fallback={<div className="lade" aria-busy="true" />}><Page path={path} /></Suspense>}
        </ErrorBoundary>
      </main>
      {!picking && (
        <nav className="tabs" aria-label="Hauptmenü">
          {MAIN.map((l) => <a key={l.path} href={`#${l.path}`} aria-current={current(l.path)}><Icon name={l.icon} />{l.label}</a>)}
          <a href="#/mehr" aria-current={['/mehr', ...EXTRA.map((e) => e.path)].includes(name) ? 'page' : undefined}><Icon name="more" />Mehr</a>
        </nav>
      )}
      <Toasts />
      {profile && topUp && <TopUpSheet onClose={() => openTopUp(false)} />}
      {profile && <Suspense fallback={null}><CrashWatcher key={profile.id} /></Suspense>}
    </div>
  )
}
