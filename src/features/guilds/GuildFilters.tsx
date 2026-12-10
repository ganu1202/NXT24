'use client'
// Purpose: category, interest and location filters. Inline on wide screens; on phones they move
// behind a "Filters" button into a bottom sheet so the results stay visible.
import { useState } from 'react'
import { Filter } from '@carbon/icons-react'
import { categories } from '@/config'
import type { CategoryId } from '@/api/types'
import { Button } from '@/components/ui/button'
import { BottomSheet } from '@/components/layout/BottomSheet'
import type { GuildFilterValues } from './useDiscover'

type GuildFiltersProps = {
  filters: GuildFilterValues
  options: { interests: string[]; locations: string[] }
  isFiltered: boolean
  onChange: (filters: GuildFilterValues) => void
  onClear: () => void
}

const selectClass = 'h-11 w-full rounded-md border border-input bg-input/30 px-2 text-sm md:h-9'

function Select({ label, value, onChange, choices }: { label: string; value: string; onChange: (v: string) => void; choices: [string, string][] }) {
  return (
    <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm font-medium">
      {label}
      <select className={selectClass} value={value} onChange={(e) => onChange(e.target.value)}>
        {choices.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </label>
  )
}

export function GuildFilters({ filters, options, isFiltered, onChange, onClear }: GuildFiltersProps) {
  const [sheetOpen, setSheetOpen] = useState(false)
  const fields = (
    <>
      <Select label="Category" value={filters.category} onChange={(v) => onChange({ ...filters, category: v as CategoryId | 'all' })}
        choices={[['all', 'All categories'], ...categories.map((c): [string, string] => [c.id, c.label])]} />
      <Select label="Interest" value={filters.interest} onChange={(v) => onChange({ ...filters, interest: v })}
        choices={[['all', 'Any interest'], ...options.interests.map((i): [string, string] => [i, i.replace('-', ' ')])]} />
      <Select label="Location" value={filters.location} onChange={(v) => onChange({ ...filters, location: v })}
        choices={[['all', 'Anywhere'], ...options.locations.map((l): [string, string] => [l, l])]} />
    </>
  )

  return (
    <>
      <div className="hidden items-end gap-3 md:flex">
        {fields}
        {isFiltered && <Button variant="ghost" onClick={onClear}>Clear</Button>}
      </div>
      <div className="flex gap-2 md:hidden">
        <Button variant="outline" onClick={() => setSheetOpen(true)}>
          <Filter aria-hidden="true" /> Filters{isFiltered ? ' (on)' : ''}
        </Button>
        {isFiltered && <Button variant="ghost" onClick={onClear}>Clear</Button>}
      </div>
      <BottomSheet open={sheetOpen} title="Filter Guilds" onClose={() => setSheetOpen(false)}>
        <div className="flex flex-col gap-4">
          {fields}
          <Button onClick={() => setSheetOpen(false)}>Show results</Button>
        </div>
      </BottomSheet>
    </>
  )
}
