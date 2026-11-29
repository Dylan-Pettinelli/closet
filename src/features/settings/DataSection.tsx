import { useEffect, useRef, useState } from 'react'
import { Toggle } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { useToast } from '../../components/Toast'
import { useItems, useOutfits, useSettings } from '../../db/hooks'
import { updateSettings } from '../../db/repo'
import { createBackup, restoreBackup, saveBackupFile } from '../../lib/backup'
import { requestPersistence, storageInfo } from '../../lib/storage'
import { DAY, formatBytes, plural, relativeDays } from '../../lib/util'

export const BACKUP_REMINDER_DAYS = 14

export function needsBackup(lastBackupAt: number | undefined, hasData: boolean, now = Date.now()) {
  return hasData && (!lastBackupAt || now - lastBackupAt > BACKUP_REMINDER_DAYS * DAY)
}

export function DataSection() {
  const settings = useSettings()
  const items = useItems()
  const outfits = useOutfits()
  const toast = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [prepared, setPrepared] = useState<Blob | null>(null)
  const [progress, setProgress] = useState<string | null>(null)
  const [info, setInfo] = useState<Awaited<ReturnType<typeof storageInfo>> | null>(null)

  const refreshInfo = () => storageInfo().then(setInfo)
  useEffect(() => {
    refreshInfo()
  }, [items?.length, outfits?.length])

  const hasData = (items?.length ?? 0) + (outfits?.length ?? 0) > 0
  const remind = needsBackup(settings.lastBackupAt, hasData)

  // Two steps on purpose: building the zip can take a few seconds, and iOS only opens the
  // share sheet from a fresh tap, so "Create" prepares it and "Save" shares it.
  const prepare = async () => {
    setProgress('Preparing…')
    try {
      const blob = await createBackup((d, t) => setProgress(`Packing ${d} of ${t}…`))
      setPrepared(blob)
    } catch (e) {
      toast({ message: `Backup failed: ${(e as Error).message}` })
    } finally {
      setProgress(null)
    }
  }

  const save = async () => {
    if (!prepared) return
    if (await saveBackupFile(prepared)) {
      await updateSettings({ lastBackupAt: Date.now() })
      setPrepared(null)
      toast({ message: 'Backup saved' })
    }
  }

  const restore = async (file: File) => {
    const ok = window.confirm(
      `Restore from “${file.name}”? This replaces your current closet (${plural(items?.length ?? 0, 'item')}, ${plural(outfits?.length ?? 0, 'outfit')}) with the backup.`,
    )
    if (!ok) return
    setProgress('Restoring…')
    try {
      const res = await restoreBackup(file)
      toast({ message: `Restored ${plural(res.items, 'item')} and ${plural(res.outfits, 'outfit')}` })
    } catch (e) {
      toast({ message: (e as Error).message })
    } finally {
      setProgress(null)
    }
  }

  return (
    <>
      {remind && (
        <div className="banner warn" role="alert">
          <Icon name="download" />
          <div style={{ flex: 1 }}>
            <b>Time to back up.</b>{' '}
            {settings.lastBackupAt
              ? `Last backup was ${relativeDays(settings.lastBackupAt).toLowerCase()}.`
              : 'You haven’t backed up yet.'}{' '}
            Everything lives only on this phone.
          </div>
        </div>
      )}

      <h3 className="section-title" style={{ marginTop: remind ? 8 : 12 }}>
        Backup
      </h3>
      <div className="list">
        {prepared ? (
          <button className="row" onClick={save}>
            <Icon name="download" size={20} />
            <span className="grow">
              Save backup
              <div className="sub">{formatBytes(prepared.size)} · choose “Save to Files”</div>
            </span>
            <Icon name="chevron" size={18} />
          </button>
        ) : (
          <button className="row" onClick={prepare} disabled={!!progress || !hasData}>
            <Icon name="download" size={20} />
            <span className="grow">
              {progress ?? 'Create backup'}
              <div className="sub">
                {settings.lastBackupAt
                  ? `Last backup ${relativeDays(settings.lastBackupAt).toLowerCase()}`
                  : 'A .zip of all photos plus your data'}
              </div>
            </span>
          </button>
        )}
        <button className="row" onClick={() => fileRef.current?.click()} disabled={!!progress}>
          <Icon name="upload" size={20} />
          <span className="grow">
            Restore from backup
            <div className="sub">Replaces everything on this phone</div>
          </span>
        </button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept=".zip,application/zip"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) restore(f)
        }}
      />

      <h3 className="section-title">Storage</h3>
      <div className="list">
        <div className="row">
          <span className="grow">
            Used
            <div className="sub">
              {plural(items?.length ?? 0, 'item')} · {plural(outfits?.length ?? 0, 'outfit')}
            </div>
          </span>
          <span className="value">
            {info?.usage != null ? formatBytes(info.usage) : '—'}
            {info?.quota ? ` of ${formatBytes(info.quota)}` : ''}
          </span>
        </div>
        <div className="row">
          <span className="grow">
            Persistent storage
            <div className="sub">
              {info?.persisted
                ? 'On. The browser won’t clear your closet to free space.'
                : 'Asks the browser not to clear your data when space runs low.'}
            </div>
          </span>
          {info?.persisted ? (
            <span className="value">
              <Icon name="check" size={20} />
            </span>
          ) : (
            <button
              className="btn small secondary"
              onClick={async () => {
                const ok = await requestPersistence()
                await refreshInfo()
                toast({
                  message: ok
                    ? 'Persistent storage is on'
                    : 'The browser declined. Add Closet to your Home Screen and try again.',
                })
              }}
            >
              Turn on
            </button>
          )}
        </div>
      </div>

      <h3 className="section-title">Photos</h3>
      <div className="list">
        <div className="row">
          <span className="grow">
            Remove backgrounds
            <div className="sub">
              Cuts out new item photos on your phone. The first use downloads about 45MB, and adding items gets slower.
            </div>
          </span>
          <Toggle
            label="Remove backgrounds"
            on={settings.bgRemoval}
            onChange={(bgRemoval) => updateSettings({ bgRemoval })}
          />
        </div>
      </div>
    </>
  )
}
