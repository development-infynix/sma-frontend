import { useEffect, useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Input } from '@ui-sdk/react/input'
import { Search } from 'lucide-react'
import { formatPhone } from '@/api/clients'
import { searchClients, type PickerClient } from '@/api/sales'
import { ApiError } from '@/api/session'

const SEARCH_DELAY = 300

/** Picks a client from the directory, or shows the one picked (S13). Search runs on the server. */
export function ClientPicker({ value, onChange }: { value: PickerClient | null; onChange: (client: PickerClient | null) => void }) {
  const [query, setQuery] = useState('')
  const [items, setItems] = useState<PickerClient[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (value) return
    let alive = true
    const timer = setTimeout(() => {
      setLoading(true)
      setError(null)
      searchClients(query)
        .then(
          (found) => {
            if (alive) setItems(found)
          },
          (caught: unknown) => {
            if (alive) setError(caught instanceof ApiError ? caught.message : 'Could not search clients.')
          },
        )
        .finally(() => {
          if (alive) setLoading(false)
        })
    }, SEARCH_DELAY)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [query, value])

  if (value) {
    return (
      <div className="client-picked">
        <span className="client-picked__avatar" aria-hidden="true">
          {value.name.trim().charAt(0).toUpperCase()}
        </span>
        <span className="client-picked__text">
          <span className="client-picked__name">{value.name}</span>
          <span className="client-picked__meta">{formatPhone(value.phone) || 'No phone'}</span>
        </span>
        <Button className="btn drawer-action" data-variant="neutral" type="button" onClick={() => onChange(null)}>
          Change
        </Button>
      </div>
    )
  }

  return (
    <div className="client-picker">
      <label className="clients-search">
        <Search aria-hidden="true" size={16} />
        <Input aria-label="Search clients" placeholder="Name or phone" maxLength={100} value={query} onValueChange={setQuery} />
      </label>
      <div className="client-picker__results">
        {loading ? (
          <ul className="client-picker__list client-picker__list--loading" role="status" aria-label="Searching clients">
            {[0, 1, 2].map((row) => (
              <li key={row} className="client-picker__item" aria-hidden="true">
                <span className="skeleton skeleton--name" />
                <span className="skeleton skeleton--meta" />
              </li>
            ))}
          </ul>
        ) : error ? (
          <p className="user-form__error" role="alert">{error}</p>
        ) : items.length ? (
          <ul className="client-picker__list" aria-label="Matching clients">
            {items.map((client) => (
              <li key={client.id}>
                <button type="button" className="client-picker__item" onClick={() => onChange(client)}>
                  <span className="client-picker__name">{client.name}</span>
                  <span className="client-picker__meta">{formatPhone(client.phone) || 'No phone'}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="client-picker__empty">{query.trim() ? `No client matches “${query.trim()}”. Add them as a new client instead.` : 'No clients yet. Add them as a new client.'}</p>
        )}
      </div>
    </div>
  )
}
