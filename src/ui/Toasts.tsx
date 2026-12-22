import { useApp } from '../app/store.ts'

/** Kurze Meldungen. Ein offener Dialog macht den Rest der Seite inaktiv, deshalb zeigt er sie selbst. */
export function Toasts({ inSheet = false }: { inSheet?: boolean }) {
  const toasts = useApp((s) => s.toasts)
  const announcement = useApp((s) => s.announcement)
  const covered = useApp((s) => s.sheets > 0) && !inSheet
  return (
    <>
      <div className="meldungen" role="status" aria-live="polite">
        {!covered && toasts.map((t) => <div key={t.id} className={`meldung ${t.tone}`}>{t.text}</div>)}
      </div>
      {/* Der Schlüssel erzeugt jedes Mal ein neues Element, sonst bliebe derselbe Text beim zweiten Mal stumm */}
      {!covered && <div className="sr" aria-live="polite"><span key={announcement.id}>{announcement.text}</span></div>}
    </>
  )
}
