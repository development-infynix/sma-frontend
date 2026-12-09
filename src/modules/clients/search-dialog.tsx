import { useEffect, useId, useState, type KeyboardEvent } from 'react'
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogTitle } from '@ui-sdk/react/dialog'
import { Input } from '@ui-sdk/react/input'
import { Search, X } from 'lucide-react'
import { formatPhone, listClients, type Client } from '@/api/clients'
import { ApiError } from '@/api/session'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { SearchSkeleton } from '@/defaultcomponents/search-skeleton'
import { plural } from './labels'

const SEARCH_DELAY = 300

/**
 * Find a client by name, phone or email (clients-module.md §2.7), searched on the server once typing
 * pauses. ↑/↓ move through the results; Enter or a click opens their details.
 */
export function SearchDialog({ open, onOpenChange, onSelect }: { open: boolean; onOpenChange: (open: boolean) => void; onSelect: (client: Client) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogBackdrop className="alert__backdrop" />
      <DialogContent className="client-search">
        <div className="client-search__head">
          <DialogTitle className="client-search__title">Search clients</DialogTitle>
          <DialogClose className="shell-icon-button" aria-label="Close" title="Close">
            <X aria-hidden="true" size={20} />
          </DialogClose>
        </div>
        {/* Mounted only while open, so every search starts empty. */}
        {open && (
          <SearchPanel
            onSelect={(client) => {
              onOpenChange(false)
              onSelect(client)
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

type Result = { query: string; items: Client[]; total: number } | { query: string; error: string }

function SearchPanel({ onSelect }: { onSelect: (client: Client) => void }) {
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const [active, setActive] = useState(0)
  const listId = useId()

  // Wait for a pause in typing, then ask the server.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), SEARCH_DELAY)
    return () => clearTimeout(timer)
  }, [text])

  useEffect(() => {
    if (!query) return
    let alive = true
    listClients({ q: query }).then(
      (page) => {
        if (!alive) return
        setResult({ query, items: page.items, total: page.total })
        setActive(0)
      },
      (caught: unknown) => alive && setResult({ query, error: caught instanceof ApiError ? caught.message : 'Could not search. Try again.' }),
    )
    return () => {
      alive = false
    }
  }, [query])

  const current = result && result.query === query && query ? result : null
  const items = current && 'items' in current ? current.items : []
  const waiting = Boolean(text.trim()) && (text.trim() !== query || !current)

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!items.length) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((i) => (i + 1) % items.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((i) => (i - 1 + items.length) % items.length)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const picked = items[active]
      if (picked) onSelect(picked)
    }
  }

  return (
    <div className="client-search__body">
      <label className="clients-search">
        <Search aria-hidden="true" size={16} />
        <Input
          autoFocus
          aria-label="Search clients"
          placeholder="Name, phone or email"
          role="combobox"
          aria-expanded={items.length > 0}
          aria-controls={listId}
          aria-activedescendant={items[active] ? `${listId}-${items[active].id}` : undefined}
          value={text}
          maxLength={100}
          onValueChange={setText}
          onKeyDown={onKeyDown}
        />
        {text && (
          <button type="button" className="clients-search__clear" aria-label="Clear search" onClick={() => setText('')}>
            <X aria-hidden="true" size={14} />
          </button>
        )}
      </label>

      <div className="client-search__results">
        {!text.trim() ? (
          <EmptyState art="search" message="Find a client" detail="Search by name, phone number or email, across every salon." />
        ) : waiting ? (
          <SearchSkeleton label="Searching clients…" />
        ) : current && 'error' in current ? (
          <p className="user-form__error" role="alert">{current.error}</p>
        ) : !items.length ? (
          <EmptyState art="search" message="No client found" detail={`Nothing matches “${query}”. Check the spelling, or try their phone number.`} />
        ) : (
          <>
            <ul id={listId} role="listbox" aria-label="Matching clients" className="client-search__list">
              {items.map((client, index) => (
                <li
                  key={client.id}
                  id={`${listId}-${client.id}`}
                  role="option"
                  aria-selected={index === active}
                  className="client-search__item"
                  onMouseEnter={() => setActive(index)}
                  onClick={() => onSelect(client)}
                >
                  <span className="client-search__name">{client.name}</span>
                  <span className="client-search__meta">{[formatPhone(client.phone), client.email].filter(Boolean).join(' · ')}</span>
                </li>
              ))}
            </ul>
            {current && 'total' in current && current.total > items.length && (
              <p className="client-search__note">
                Showing {items.length} of {plural(current.total, 'match', 'matches')}. Type more to narrow it down.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  )
}
