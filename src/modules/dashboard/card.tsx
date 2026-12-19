import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { Check, ChevronRight, CircleAlert } from 'lucide-react'
import type { ScreenKey, ScreenPath } from '@/lib/menus'
import { MenuGlyph } from '@/modules/shell/menu-glyph'
import type { Finding } from './insights'

/** A dashboard card: its name, the screen it opens, and what its figures say. `area` places it in the grid;
 * the icon is the one of its menu. */
export function Card({ title, to, glyph = to?.slice(1) as ScreenKey | undefined, finding, area, children }: {
  title: string
  to?: ScreenPath
  glyph?: ScreenKey
  finding?: Finding
  area: string
  children?: ReactNode
}) {
  return (
    <section className="dash-card" data-area={area} aria-label={title}>
      <header className="dash-card__head">
        {glyph && <span className="dash-chip" aria-hidden="true"><MenuGlyph menu={glyph} size={18} /></span>}
        <h2>{title}</h2>
        {to && (
          <Link className="dash-card__open" to={to} aria-label={`Open ${title}`}>
            Open
            <ChevronRight aria-hidden="true" size={14} />
          </Link>
        )}
      </header>
      {finding && <Says {...finding} />}
      {children}
    </section>
  )
}

export function Says({ tone, text }: Finding) {
  return (
    <p className="dash-says" data-tone={tone}>
      {tone === 'ok' && <Check aria-hidden="true" size={15} />}
      {(tone === 'bad' || tone === 'warn') && <CircleAlert aria-hidden="true" size={15} />}
      <span>{text}</span>
    </p>
  )
}
