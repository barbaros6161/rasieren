import { useEffect, useState } from 'react'
import { showError, useApp } from '../../app/store.ts'
import { currentSeed } from '../../core/rounds/service.ts'
import type { SeedPair } from '../../core/storage/db.ts'
import { Sheet } from '../../ui/controls.tsx'

export function FairnessSheet({ onClose }: { onClose: () => void }) {
  const profileId = useApp((s) => s.profile!.id)
  const [seed, setSeed] = useState<SeedPair | null>(null)
  useEffect(() => {
    currentSeed(profileId).then(setSeed, showError)
  }, [profileId])
  return (
    <Sheet title="Fairness" onClose={onClose}>
      <p>Jede Runde steht fest, bevor du setzt. Sie ergibt sich aus Server-Seed, Client-Seed und Zähler. Die Prüfsumme siehst du vorab, den Server-Seed nach dem nächsten Wechsel.</p>
      {seed && (
        <dl className="seed-liste">
          <dt>Prüfsumme des Server-Seeds</dt>
          <dd>{seed.serverHash}</dd>
          <dt>Client-Seed</dt>
          <dd>{seed.clientSeed}</dd>
          <dt>Nächster Zähler</dt>
          <dd className="num">{seed.nextNonce}</dd>
        </dl>
      )}
      <a className="knopf" href="#/fairness" onClick={onClose}>Seeds verwalten und Runden prüfen</a>
    </Sheet>
  )
}
