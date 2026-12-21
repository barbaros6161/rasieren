import { useRef, useState } from 'react'
import { isIos } from '../../app/pwa.ts'
import { refreshProfiles, showError, toast, useApp } from '../../app/store.ts'
import { LIMITS } from '../../config/limits.ts'
import { formatAmount } from '../../core/money/money.ts'
import { exportProfile, freeName, importProfile, parseBackup, type BackupData } from '../../core/storage/backup.ts'
import { Sheet } from '../../ui/controls.tsx'
import { Icon } from '../../ui/Icon.tsx'

function download(file: File): void {
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

/** iPhone: Teilen-Dialog. PC: immer Download, weil Chrome und Edge das Teilen von JSON-Dateien ablehnen. */
async function saveFile(file: File): Promise<void> {
  if (isIos() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name })
      return
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
    }
  }
  download(file)
}

export function ExportButton() {
  const profile = useApp((s) => s.profile!)
  const [busy, setBusy] = useState(false)
  return (
    <button
      type="button"
      className="knopf"
      disabled={busy}
      onClick={() => {
        setBusy(true)
        exportProfile(profile.id)
          .then(({ filename, json }) => saveFile(new File([json], filename, { type: 'application/json' })))
          .catch(showError)
          .finally(() => setBusy(false))
      }}
    >
      <Icon name="share" size={20} />Spielstand sichern
    </button>
  )
}

export function ImportButton() {
  const input = useRef<HTMLInputElement>(null)
  const profiles = useApp((s) => s.profiles)
  const [data, setData] = useState<BackupData | null>(null)
  const [name, setName] = useState('')
  const [asNew, setAsNew] = useState(false)

  const exists = data !== null && profiles.some((p) => p.id === data.profile.id)
  const full = profiles.length >= LIMITS.maxProfiles
  const open = async (file: File): Promise<void> => {
    await refreshProfiles()
    const all = useApp.getState().profiles
    const next = parseBackup(await file.text())
    setAsNew(!all.some((p) => p.id === next.profile.id))
    setName(freeName(next.profile.name, all.map((p) => p.name)))
    setData(next)
  }
  const run = async (mode: 'replace' | 'new'): Promise<void> => {
    const kept = profiles.find((p) => p.id === data!.profile.id)
    // Beim Ersetzen bleibt der Name aus der Datei, außer ein anderes Profil trägt ihn bereits
    const clash = profiles.some((p) => p.id !== kept?.id && p.name.toLowerCase() === data!.profile.name.toLowerCase())
    const done = await importProfile(data!, mode, mode === 'new' ? name : clash ? kept!.name : undefined)
    await refreshProfiles()
    setData(null)
    toast(`${done.name} wurde eingespielt.`, 'win')
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        className="sr"
        tabIndex={-1}
        aria-label="Spielstand-Datei auswählen"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) open(file).catch(showError)
        }}
      />
      <button type="button" className="knopf geist" onClick={() => input.current?.click()}>Spielstand einspielen</button>
      {data && (
        <Sheet title="Spielstand einspielen" onClose={() => setData(null)}>
          <p>{data.profile.name} mit {formatAmount(data.profile.balance)} KLG und {data.rounds.length.toLocaleString('de-DE')} Runden.</p>
          {exists && !asNew && (
            <>
              <p className="leise">Dieses Profil gibt es hier schon. Beim Ersetzen geht der jetzige Stand verloren.</p>
              <button type="button" className="knopf akzent" onClick={() => void run('replace').catch(showError)}>Vorhandenes Profil ersetzen</button>
              <button type="button" className="knopf" disabled={full} onClick={() => setAsNew(true)}>Als neues Profil anlegen</button>
              {full && <p className="leise klein">Es gibt schon {LIMITS.maxProfiles} Profile, deshalb geht nur Ersetzen.</p>}
            </>
          )}
          {asNew && full && <p>Es gibt schon {LIMITS.maxProfiles} Profile. Lösche zuerst eines und versuche es dann noch einmal.</p>}
          {asNew && !full && (
            <form className="profil-form" onSubmit={(e) => { e.preventDefault(); run('new').catch(showError) }}>
              <div className="feld">
                <label htmlFor="import-name">Name des Profils</label>
                <input id="import-name" type="text" className="schlicht" value={name} maxLength={LIMITS.maxNameLength} autoComplete="off" onChange={(e) => setName(e.target.value)} />
              </div>
              <button type="submit" className="knopf akzent voll" disabled={name.trim() === ''}>Profil anlegen</button>
            </form>
          )}
        </Sheet>
      )}
    </>
  )
}
