import { useState } from 'react'
import { toggleFavorite, useApp } from '../../app/store.ts'
import { isInstalled, isIos } from '../../app/pwa.ts'
import { GAME_BY_ID, GAMES, type GameMeta } from '../../games/registry.tsx'
import { Icon } from '../../ui/Icon.tsx'

function Tile({ game }: { game: GameMeta }) {
  const fav = useApp((s) => s.profile!.favorites.includes(game.id))
  return (
    <li className="kachel">
      <a href={`#/spiel/${game.id}`} style={{ '--ton': game.tint } as React.CSSProperties}>
        <span className="kachel-bild"><game.Art /></span>
        <span className="kachel-text"><b className="display">{game.name}</b><span className={`leise num ${game.rtp.length < 16 ? 'einzeilig' : ''}`}>RTP {game.rtp}</span></span>
      </a>
      <button type="button" className="symbolknopf" aria-pressed={fav} aria-label={`${game.name} als Favorit`} onClick={() => void toggleFavorite(game.id)}><Icon name="star" size={20} filled={fav} /></button>
    </li>
  )
}

const Grid = ({ games }: { games: GameMeta[] }) => <ul className="kacheln">{games.map((g) => <Tile key={g.id} game={g} />)}</ul>

/** Nur in Safari auf dem iPhone, nicht in der installierten App */
function InstallHint() {
  const [closed, setClosed] = useState(() => sessionStorage.getItem('installhinweis') === 'zu')
  if (closed || !isIos() || isInstalled()) return null
  return (
    <div className="hinweisleiste">
      <p>Tippe auf „Teilen“ (ab iOS 26 zuerst auf „•••“) und dann „Zu Home-Bildschirm hinzufügen“. Spiel danach nur in der installierten App, denn Safari speichert getrennt.</p>
      <button type="button" className="symbolknopf" aria-label="Hinweis schließen" onClick={() => { sessionStorage.setItem('installhinweis', 'zu'); setClosed(true) }}><Icon name="close" size={20} /></button>
    </div>
  )
}

export function Lobby() {
  const { favorites, recent } = useApp((s) => s.profile!)
  const [query, setQuery] = useState('')
  // Jedes Wort zählt einzeln, Satzzeichen nicht: „schere stein papier“ findet „Schere, Stein, Papier“
  const words = query.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  const found = GAMES.filter((g) => words.every((w) => `${g.name} ${g.search}`.toLowerCase().includes(w)))
  const pick = (ids: typeof recent): GameMeta[] => ids.map((id) => GAME_BY_ID[id]).filter(Boolean)
  return (
    <div className="lobby">
      <InstallHint />
      <div className="eingabe suche">
        <Icon name="search" size={20} />
        <input type="search" value={query} placeholder="Spiel suchen" aria-label="Spiel suchen" enterKeyHint="search" onChange={(e) => setQuery(e.target.value)} />
      </div>
      {words.length > 0 ? (
        found.length > 0 ? <section><h2>Treffer</h2><Grid games={found} /></section> : (
          <div className="leer"><h3>Kein Spiel gefunden</h3><p>Versuch es mit „Minen“, „Karten“ oder „Slot“.</p><button type="button" className="knopf" onClick={() => setQuery('')}>Suche leeren</button></div>
        )
      ) : (
        <>
          {recent.length > 0 && <section><h2>Zuletzt gespielt</h2><div className="kachel-reihe"><Grid games={pick(recent)} /></div></section>}
          <section>
            <h2>Favoriten</h2>
            {favorites.length > 0 ? <Grid games={pick(favorites)} /> : <p className="leise">Noch keine Favoriten. Tippe bei einem Spiel auf den Stern, dann steht es hier.</p>}
          </section>
          <section><div className="abschnitt-kopf"><h2>Slots</h2><a href="#/slots">Alle Slots</a></div><div className="kachel-reihe"><Grid games={GAMES.filter((g) => g.kind === 'slot')} /></div></section>
          <section><div className="abschnitt-kopf"><h2>Originals</h2><a href="#/originals">Alle Originals</a></div><Grid games={GAMES.filter((g) => g.kind === 'original')} /></section>
        </>
      )}
    </div>
  )
}

export function GameList({ kind }: { kind: GameMeta['kind'] }) {
  return (
    <div className="lobby">
      <h1>{kind === 'slot' ? 'Slots' : 'Originals'}</h1>
      <Grid games={GAMES.filter((g) => g.kind === kind)} />
    </div>
  )
}
