import { useEffect, useState } from 'react'
import { isInstalled, requestPersistence, usePwa } from '../../app/pwa.ts'
import { changeSettings, useSettings } from '../../app/store.ts'
import { BRAND } from '../../config/brand.ts'
import { play } from '../../core/audio/audio.ts'
import { Slider, Toggle } from '../../ui/controls.tsx'
import { Licenses } from './Licenses.tsx'
import { ExportButton, ImportButton } from '../profile/Backup.tsx'

const KEYS: [string, string][] = [
  ['Leertaste', 'Setzen oder Auszahlen'],
  ['A / D', 'Einsatz halbieren / verdoppeln'],
  ['T', 'Turbo umschalten'],
  ['M', 'Ton umschalten'],
  ['1 bis 9', 'Auswahl im Spiel'],
  ['Esc', 'Dialog schließen'],
]

export default function Settings() {
  const [licenses, setLicenses] = useState(false)
  const s = useSettings()
  const pwa = usePwa()
  const [persistent, setPersistent] = useState<boolean | null>(null)
  useEffect(() => void requestPersistence().then(setPersistent), [])
  return (
    <div className="einstellungen">
      <h1>Einstellungen</h1>
      <section className="karte">
        <h2>Ton</h2>
        <Toggle label="Ton" checked={s.sound} onChange={(sound) => void changeSettings({ sound })} />
        <Slider label="Effekte" min={0} max={100} value={Math.round(s.effects * 100)} hint={`${Math.round(s.effects * 100)} %`} disabled={!s.sound} onChange={(v) => { void changeSettings({ effects: v / 100 }); play('tick') }} />
        <Toggle label="Hintergrundmusik in Slots" checked={s.music} onChange={(music) => void changeSettings({ music })} />
        <Slider label="Musik" min={0} max={100} value={Math.round(s.musicVolume * 100)} hint={`${Math.round(s.musicVolume * 100)} %`} disabled={!s.sound || !s.music} onChange={(v) => void changeSettings({ musicVolume: v / 100 })} />
      </section>
      <section className="karte">
        <h2>Spiel</h2>
        <Toggle label="Turbo" description="Ergebnisse fast sofort. Gilt nicht für Crash." checked={s.turbo} onChange={(turbo) => void changeSettings({ turbo })} />
        <Toggle label="Bots bei Crash" description="Erfundene Mitspieler ohne Einfluss auf das Ergebnis." checked={s.bots} onChange={(bots) => void changeSettings({ bots })} />
        <Toggle label="Tastenkürzel" description="Für die Tastatur am PC." checked={s.hotkeys} onChange={(hotkeys) => void changeSettings({ hotkeys })} />
        {s.hotkeys && <table className="tabelle tasten"><tbody>{KEYS.map(([k, v]) => <tr key={k}><td><kbd>{k}</kbd></td><td>{v}</td></tr>)}</tbody></table>}
      </section>
      <section className="karte">
        <h2>Datensicherung</h2>
        <p className="leise">Alles liegt nur auf diesem Gerät. Wenn du die App löschst, ist dein Spielstand ohne Sicherung weg.</p>
        <div className="knopf-reihe"><ExportButton /><ImportButton /></div>
      </section>
      <section className="karte">
        <h2>Über</h2>
        <table className="tabelle"><tbody>
          <tr><td>Offline</td><td>{!pwa.supported ? 'Nur über HTTPS möglich' : pwa.offlineReady ? 'Offline bereit' : 'Wird vorbereitet'}</td></tr>
          <tr><td>Dauerhafter Speicher</td><td>{persistent === null ? 'Nicht unterstützt' : persistent ? 'Zugesagt' : 'Nicht zugesagt, bitte sichern'}</td></tr>
          <tr><td>Installiert</td><td>{isInstalled() ? 'Ja' : 'Nein'}</td></tr>
          <tr><td>Version</td><td>{__APP_VERSION__}</td></tr>
        </tbody></table>
        <p className="leise klein">{BRAND.name} arbeitet nur mit Spielgeld. {BRAND.coinName} haben keinen Wert und lassen sich nicht auszahlen. Schriften: Inter und Barlow Condensed, SIL Open Font License 1.1.</p>
        <button type="button" className="knopf geist" onClick={() => setLicenses(true)}>Lizenzen anzeigen</button>
        {licenses && <Licenses onClose={() => setLicenses(false)} />}
      </section>
    </div>
  )
}
