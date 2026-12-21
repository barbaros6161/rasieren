import { useEffect } from 'react'
import { useApp } from '../../app/store.ts'
import { attachCrash } from './controller.ts'

/** Läuft auf jedem Bildschirm mit, damit eine Crash-Runde auch dort pünktlich abgerechnet wird */
export default function Watcher() {
  const id = useApp((s) => s.profile!.id)
  useEffect(() => attachCrash(id), [id])
  return null
}
