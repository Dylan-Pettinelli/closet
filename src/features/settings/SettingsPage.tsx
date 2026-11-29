import { useState } from 'react'
import { Header } from '../../components/ui'
import { useToast } from '../../components/Toast'
import { TaxonomyEditor } from './TaxonomyEditor'
import { DataSection } from './DataSection'

function DevTools() {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  return (
    <>
      <h3 className="section-title">Developer</h3>
      <button
        className="btn secondary block"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          const { seedSampleItems } = await import('../../lib/seed')
          await seedSampleItems(300)
          setBusy(false)
          toast({ message: 'Added 300 sample items' })
        }}
      >
        {busy ? 'Adding…' : 'Add 300 sample items'}
      </button>
    </>
  )
}

export function SettingsPage() {
  return (
    <>
      <Header large="Settings" />
      <div className="page">
        <DataSection />
        <TaxonomyEditor />
        <p className="hint" style={{ marginTop: 24 }}>
          Appearance follows your iPhone's light/dark setting.
        </p>
        {import.meta.env.DEV && <DevTools />}
      </div>
    </>
  )
}
