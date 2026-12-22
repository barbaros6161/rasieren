import { useEffect, useState } from 'react'
import { navigate } from '../../app/route.ts'
import { activateProfile, refreshProfiles, showError, toast, useApp } from '../../app/store.ts'
import { BRAND } from '../../config/brand.ts'
import { LIMITS } from '../../config/limits.ts'
import { formatAmount } from '../../core/money/money.ts'
import { createProfile, deleteProfile, updateProfile } from '../../core/rounds/service.ts'
import type { Profile } from '../../core/storage/db.ts'
import { forgetPrefs } from '../../games/shared/prefs.ts'
import { Avatar, AVATARS } from '../../ui/Avatar.tsx'
import { Sheet } from '../../ui/controls.tsx'
import { Icon } from '../../ui/Icon.tsx'
import { ImportButton } from './Backup.tsx'

function ProfileForm({ initial, submit, onSubmit }: { initial?: Profile; submit: string; onSubmit: (name: string, avatar: number) => Promise<void> }) {
  const taken = useApp((s) => s.profiles)
  const [name, setName] = useState(initial?.name ?? '')
  const [avatar, setAvatar] = useState(initial?.avatar ?? taken.length % AVATARS.length)
  const [busy, setBusy] = useState(false)
  return (
    <form
      className="profil-form"
      onSubmit={(e) => {
        e.preventDefault()
        setBusy(true)
        onSubmit(name, avatar).catch(showError).finally(() => setBusy(false))
      }}
    >
      <div className="feld">
        <label htmlFor="profil-name">Name</label>
        <input id="profil-name" type="text" className="schlicht" value={name} maxLength={LIMITS.maxNameLength} autoComplete="off" autoCapitalize="words" onChange={(e) => setName(e.target.value)} />
      </div>
      <fieldset className="avatar-feld">
        <legend>Avatar</legend>
        <div className="avatar-wahl">
        {AVATARS.map((a, i) => (
          <label key={a.name}>
            <input type="radio" name="avatar" className="sr" checked={avatar === i} onChange={() => setAvatar(i)} />
            <Avatar index={i} size={48} />
            <span className="sr">{a.name}</span>
          </label>
        ))}
        </div>
      </fieldset>
      <button type="submit" className="knopf akzent voll" disabled={busy || name.trim() === ''}>{submit}</button>
    </form>
  )
}

function EditSheet({ profile, onClose }: { profile: Profile; onClose: () => void }) {
  const [confirm, setConfirm] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  return (
    <Sheet title={profile.name} onClose={() => !deleting && onClose()}>
      <ProfileForm
        initial={profile}
        submit="Speichern"
        onSubmit={async (name, avatar) => {
          await updateProfile(profile.id, { name, avatar })
          await refreshProfiles()
          onClose()
        }}
      />
      {confirm === null ? (
        <button type="button" className="knopf geist gefahr" onClick={() => setConfirm('')}><Icon name="trash" size={20} />Profil löschen</button>
      ) : (
        <div className="feld">
          <label htmlFor="loeschen">Gib zum Löschen „{profile.name}“ ein. Guthaben und Verlauf sind danach weg.</label>
          <input id="loeschen" type="text" className="schlicht" value={confirm} autoComplete="off" onChange={(e) => setConfirm(e.target.value)} />
          <button
            type="button"
            className="knopf gefahr"
            disabled={deleting || confirm.trim() !== profile.name}
            onClick={async () => {
              setDeleting(true)
              try {
                await deleteProfile(profile.id)
                forgetPrefs(profile.id)
                if (useApp.getState().profile?.id === profile.id) await activateProfile(null)
                await refreshProfiles()
                toast(`${profile.name} wurde gelöscht.`)
                onClose()
              } catch (e) {
                setDeleting(false)
                showError(e)
              }
            }}
          >
            {deleting ? 'Wird gelöscht …' : 'Endgültig löschen'}
          </button>
        </div>
      )}
    </Sheet>
  )
}

export function ProfilePicker() {
  const profiles = useApp((s) => s.profiles)
  const active = useApp((s) => s.profile)
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Profile | null>(null)
  useEffect(() => void refreshProfiles().catch(showError), [])

  const enter = async (p: Profile): Promise<void> => {
    await activateProfile(p)
    navigate('/', true)
  }
  const create = async (name: string, avatar: number): Promise<void> => {
    const p = await createProfile(name, avatar)
    await refreshProfiles()
    await enter(p)
  }

  if (profiles.length === 0)
    return (
      <div className="profil-seite">
        <h1>Willkommen bei {BRAND.name}</h1>
        <p className="leise">Lege ein Profil an. Du startest mit {formatAmount(BRAND.startBalance)} {BRAND.coinName}. Das ist Spielgeld und bleibt auf diesem Gerät.</p>
        <ProfileForm submit="Profil anlegen" onSubmit={create} />
        <ImportButton />
      </div>
    )
  return (
    <div className="profil-seite">
      <h1>Wer spielt?</h1>
      <ul className="profil-liste">
        {profiles.map((p) => (
          <li key={p.id} className={p.id === active?.id ? 'aktiv' : ''}>
            <button type="button" className="profil-karte" onClick={() => void enter(p).catch(showError)}>
              <Avatar index={p.avatar} size={52} />
              <span><b>{p.name}</b><span className="leise num">{formatAmount(p.balance)} {BRAND.coinCode} Spielgeld</span></span>
            </button>
            <button type="button" className="symbolknopf" aria-label={`${p.name} bearbeiten`} onClick={() => setEditing(p)}><Icon name="settings" /></button>
          </li>
        ))}
      </ul>
      {profiles.length < LIMITS.maxProfiles ? (
        <button type="button" className="knopf" onClick={() => setAdding(true)}><Icon name="plus" size={20} />Neues Profil</button>
      ) : (
        <p className="leise">Mehr als {LIMITS.maxProfiles} Profile sind nicht möglich.</p>
      )}
      <ImportButton />
      {adding && <Sheet title="Neues Profil" onClose={() => setAdding(false)}><ProfileForm submit="Profil anlegen" onSubmit={create} /></Sheet>}
      {editing && <EditSheet profile={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}
