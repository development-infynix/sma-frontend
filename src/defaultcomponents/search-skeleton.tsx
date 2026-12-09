/** Placeholder rows for a search list while it loads: a name over a detail line, optionally with an amount. */
const NAME_WIDTHS = ['46%', '34%', '58%', '40%']
const META_WIDTHS = ['62%', '48%', '54%', '44%']

export function SearchSkeleton({ rows = 4, amount = false, label = 'Searching…' }: { rows?: number; amount?: boolean; label?: string }) {
  return (
    <ul className="client-search__list search-skeleton" role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, row) => (
        <li key={row} className={amount ? 'client-search__item payment-search__item' : 'client-search__item'} aria-hidden="true">
          <span className="skeleton skeleton--name" style={{ width: NAME_WIDTHS[row % 4] }} />
          {amount && <span className="skeleton search-skeleton__amount" />}
          <span className="skeleton skeleton--meta" style={{ width: META_WIDTHS[row % 4] }} />
        </li>
      ))}
    </ul>
  )
}
