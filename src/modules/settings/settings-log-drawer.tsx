import { useEffect, useRef, useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
} from '@ui-sdk/react/drawer'
import { X } from 'lucide-react'
import { ApiError } from '@/api/session'
import { listSettingsLog, type LogEntry } from '@/api/settings-log'
import { Loader } from '@/defaultcomponents/loader'
import { LogIcon } from './log-icon'
import { changeText, groupByDay, logText, logTime } from './log-text'

type State = {
  entries: LogEntry[] | null
  nextBefore: string | null
  loading: boolean
  error: string | null
}

const START: State = { entries: null, nextBefore: null, loading: true, error: null }

/** The entries themselves; mounted each time the drawer opens, so the log is always fresh. */
function LogList() {
  const [state, setState] = useState<State>(START)
  const alive = useRef(true)

  function load(before?: string) {
    listSettingsLog(before).then(
      (page) => {
        if (!alive.current) return
        setState((old) => ({
          entries: before ? [...(old.entries ?? []), ...page.items] : page.items,
          nextBefore: page.nextBefore,
          loading: false,
          error: null,
        }))
      },
      (error: unknown) => {
        if (!alive.current) return
        const message = error instanceof ApiError ? error.message : 'Something went wrong. Try again.'
        setState((old) => ({ ...old, loading: false, error: message }))
      },
    )
  }

  function more(before?: string) {
    setState((old) => ({ ...old, loading: true, error: null }))
    load(before)
  }

  useEffect(() => {
    alive.current = true
    load()
    return () => {
      alive.current = false
    }
  }, [])

  const { entries, nextBefore, loading, error } = state
  return (
    <div className="user-drawer__body">
      {entries?.length === 0 && <p className="muted">No activity yet.</p>}
      {groupByDay(entries ?? []).map(({ day, entries: list }) => (
        <section key={day} className="log-day" aria-label={day}>
          <h3 className="log-day__title">{day}</h3>
          <ul className="log-list">
            {list.map((entry) => (
              <li key={entry.id} className="log-card">
                <LogIcon action={entry.action} />
                <div className="log-card__main">
                  <p className="log-card__text">{logText(entry)}</p>
                  {entry.changes.length > 0 && (
                    <ul className="log-card__changes">
                      {entry.changes.map((change) => (
                        <li key={change.field}>{changeText(change)}</li>
                      ))}
                    </ul>
                  )}
                </div>
                <time className="log-card__time" dateTime={entry.at}>{logTime(entry.at)}</time>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {error && <p className="app-shell__error" role="alert">{error}</p>}
      {loading && <Loader label="Loading logs…" fill={!entries} />}
      {!loading && (error || nextBefore) && (
        <Button
          className="btn drawer-action log-more"
          type="button"
          onClick={() => more(nextBefore ?? undefined)}
        >
          {error ? 'Try again' : 'Load more'}
        </Button>
      )}
    </div>
  )
}

/** Who did what in Settings, as far as the signed-in person may see (BR-41). */
export function SettingsLogDrawer({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Drawer side="right" open={open} onOpenChange={onOpenChange}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer">
        <div className="user-drawer__head user-drawer__head--compact">
          <DrawerTitle className="user-drawer__title">Logs</DrawerTitle>
          <DrawerClose className="shell-icon-button" aria-label="Close logs" title="Close">
            <X aria-hidden="true" size={20} />
          </DrawerClose>
        </div>
        {open && <LogList />}
      </DrawerContent>
    </Drawer>
  )
}
