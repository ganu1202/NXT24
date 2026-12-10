// Purpose: labelled text search over Guild name, purpose and tags.
import { Input } from '@/components/ui/input'

type GuildSearchBarProps = { value: string; onChange: (value: string) => void }

export function GuildSearchBar({ value, onChange }: GuildSearchBarProps) {
  return (
    <div role="search" className="w-full">
      <Input
        label="Search Guilds"
        type="search"
        placeholder="Try “AI”, “running” or “photo”"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}
