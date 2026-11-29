import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Chip, EmptyState, Header, Segmented } from '../../components/ui'
import { ItemGrid } from '../../components/ItemGrid'
import { useCategories, useItems } from '../../db/hooks'
import { useStickyState } from '../../lib/store'
import { defaultFilters, filterItems, groupItems } from '../closet/filters'
import { ShufflePanel } from './ShufflePanel'
import { ForgottenPanel } from './ForgottenPanel'
import { StatsPanel } from './StatsPanel'

type Tab = 'shuffle' | 'around' | 'forgotten' | 'stats'

function AroundPicker() {
  const items = useItems()
  const navigate = useNavigate()
  const { categories, nameOf } = useCategories()
  const [cat, setCat] = useState<string | null>(null)
  const groups = useMemo(
    () =>
      groupItems(
        filterItems(items ?? [], { ...defaultFilters, category: cat }, nameOf),
        cat ? 'none' : 'category',
        categories,
      ),
    [items, cat, nameOf, categories],
  )
  if (!items) return null
  if (!items.length) return <EmptyState icon="sparkle" title="Your closet is empty" />
  return (
    <>
      <p className="muted small" style={{ marginBottom: 10 }}>
        Pick a piece and get five outfits that use it.
      </p>
      <div className="chips scroll" style={{ marginBottom: 12 }}>
        <Chip on={!cat} onClick={() => setCat(null)}>
          All
        </Chip>
        {categories.map((c) => (
          <Chip key={c.id} on={cat === c.id} onClick={() => setCat(c.id)}>
            {c.name}
          </Chip>
        ))}
      </div>
      <ItemGrid groups={groups} onPick={(it) => navigate(`/ideas/around/${it.id}`)} />
    </>
  )
}

export function IdeasPage() {
  const [tab, setTab] = useStickyState<Tab>('ideas-tab', 'shuffle')
  return (
    <>
      <Header large="Ideas" />
      <div className="page">
        <Segmented<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { value: 'shuffle', label: 'Shuffle' },
            { value: 'around', label: 'Around' },
            { value: 'forgotten', label: 'Forgotten' },
            { value: 'stats', label: 'Stats' },
          ]}
        />
        {tab === 'shuffle' && <ShufflePanel />}
        {tab === 'around' && <AroundPicker />}
        {tab === 'forgotten' && <ForgottenPanel />}
        {tab === 'stats' && <StatsPanel />}
      </div>
    </>
  )
}
