import { Chip } from '../../components/ui'
import { useSettings } from '../../db/hooks'

export interface OutfitMeta {
  name: string
  tags: string[]
}

export function OutfitMetaForm({
  meta,
  onChange,
  placeholder,
}: {
  meta: OutfitMeta
  onChange: (m: OutfitMeta) => void
  placeholder?: string
}) {
  const { tags } = useSettings()
  const all = [...tags, ...meta.tags.filter((t) => !tags.includes(t))]
  return (
    <>
      <div className="field">
        <label htmlFor="outfit-name">Name</label>
        <input
          id="outfit-name"
          className="input"
          value={meta.name}
          placeholder={placeholder ?? 'e.g. Friday office'}
          autoCapitalize="sentences"
          onChange={(e) => onChange({ ...meta, name: e.target.value })}
        />
      </div>
      <div className="field">
        <span className="label">Tags</span>
        <div className="chips">
          {all.map((t) => (
            <Chip
              key={t}
              on={meta.tags.includes(t)}
              onClick={() =>
                onChange({
                  ...meta,
                  tags: meta.tags.includes(t) ? meta.tags.filter((x) => x !== t) : [...meta.tags, t],
                })
              }
            >
              {t}
            </Chip>
          ))}
        </div>
      </div>
    </>
  )
}
