import { applyUpdate, usePwa } from './pwa.ts'
import { useApp } from './store.ts'

/** Erscheint nie, solange auf dem sichtbaren Spielbildschirm etwas läuft */
export function UpdateHint() {
  const ready = usePwa((s) => s.updateReady)
  const playing = useApp((s) => s.playing)
  if (!ready || playing) return null
  return (
    <div className="hinweisleiste" role="status">
      <p>Neue Version verfügbar</p>
      <button type="button" className="knopf" onClick={applyUpdate}>Jetzt laden</button>
    </div>
  )
}
