import { BRAND } from '../../config/brand.ts'
import { useRef, useState } from 'react'
import { isIos } from '../../app/pwa.ts'
import { profileReplaced, refreshProfiles, showError, toast, useApp } from '../../app/store.ts'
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
  const [busy, setBusy] = useState(false)

  const exists = data !== null && profiles.some((p) => p.id === data.profile.id)
  const full = profiles.length >= LIMITS.maxProfiles
  /** Der Name aus der Datei gehört inzwischen einem anderen Profil */
  const clash = data !== null && profiles.some((p) => p.id !== data.profile.id && p.name.toLowerCase() === data.profile.name.toLowerCase())
  const nameField = (
    <div className="feld">
      <label htmlFor="import-name">Name des Profils</label>
      <input id="import-name" type="text" className="schlicht" value={name} maxLength={LIMITS.maxNameLength} autoComplete="off" onChange={(e) => setName(e.target.value)} />
    </div>
  )
  const open = async (file: File): Promise<void> => {
    await refreshProfiles()
    const all = useApp.getState().profiles
    const next = parseBackup(await file.text())
    const known = all.some((p) => p.id === next.profile.id)
    setAsNew(!known)
    setName(freeName(next.profile.name, all.filter((p) => p.id !== next.profile.id).map((p) => p.name)))
    setData(next)
  }
  const run = async (mode: 'replace' | 'new'): Promise<void> => {
    if (busy) return
    setBusy(true)
    try {
      await restore(mode)
    } catch (error) {
      showError(error)
    } finally {
      setBusy(false)
    }
  }
  const restore = async (mode: 'replace' | 'new'): Promise<void> => {
    const done = await importProfile(data!, mode, mode === 'new' || clash ? name : undefined)
    await profileReplaced(done.id)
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
        <Sheet title="Spielstand einspielen" onClose={() => !busy && setData(null)}>
          <p>{data.profile.name} mit {formatAmount(data.profile.balance)} {BRAND.coinCode} und {data.rounds.length.toLocaleString('de-DE')} {data.rounds.length === 1 ? 'Runde' : 'Runden'}.</p>
          {exists && !asNew && (
            <>
              <p className="leise">Dieses Profil gibt es hier schon. Beim Ersetzen geht der jetzige Stand verloren.</p>
              {clash && <p>Den Namen {data.profile.name} trägt schon ein anderes Profil.</p>}
              {clash && nameField}
              <button type="button" className="knopf akzent" disabled={busy || (clash && name.trim() === '')} onClick={() => void run('replace')}>{busy ? 'Wird eingespielt …' : 'Vorhandenes Profil ersetzen'}</button>
              <button type="button" className="knopf" disabled={full || busy} onClick={() => { setAsNew(true); setName(freeName(data.profile.name, profiles.map((p) => p.name))) }}>Als neues Profil anlegen</button>
              {full && <p className="leise klein">Es gibt schon {LIMITS.maxProfiles} Profile, deshalb geht nur Ersetzen.</p>}
            </>
          )}
          {asNew && full && <p>Es gibt schon {LIMITS.maxProfiles} Profile. Lösche zuerst eines und versuche es dann noch einmal.</p>}
          {asNew && !full && (
            <form className="profil-form" onSubmit={(e) => { e.preventDefault(); void run('new') }}>
              {nameField}
              <button type="submit" className="knopf akzent voll" disabled={busy || name.trim() === ''}>{busy ? 'Wird eingespielt …' : 'Profil anlegen'}</button>
            </form>
          )}
        </Sheet>
      )}
    </>
  )
}
