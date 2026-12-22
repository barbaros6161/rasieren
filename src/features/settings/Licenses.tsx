import { useEffect, useState } from 'react'
import { showError } from '../../app/store.ts'
import { Sheet } from '../../ui/controls.tsx'

const FILES = ['bibliotheken', 'LICENSE-Inter', 'LICENSE-Barlow-Condensed']

/** Zeigt die Lizenztexte in der App, weil es in der installierten App keinen Zurück-Knopf für Textdateien gibt */
export function Licenses({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState<string | null>(null)
  useEffect(() => {
    Promise.all(FILES.map((f) => fetch(`${import.meta.env.BASE_URL}licenses/${f}.txt`).then((r) => r.text())))
      .then((parts) => setText(parts.join(`\n\n${'='.repeat(30)}\n\n`)))
      .catch(showError)
  }, [])
  return (
    <Sheet title="Lizenzen" onClose={onClose}>
      <pre className="lizenztext" aria-busy={text === null}>{text ?? 'Wird geladen …'}</pre>
    </Sheet>
  )
}
