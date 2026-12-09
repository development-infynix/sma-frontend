import offDayArt from '@/assets/illustrations/off-day.svg?raw'
import noReportsArt from '@/assets/illustrations/no-reports.svg'
/**
 * The illustration for an empty list: a clipboard with a checklist and a calendar page.
 * Drawn with design tokens, so it follows the theme (design.md §2).
 */
function EmptyIllustration() {
  return (
    <svg className="empty-state__art" viewBox="0 0 160 120" aria-hidden="true" focusable="false">
      {/* Soft ground shadow */}
      <ellipse cx="80" cy="108" rx="56" ry="6" fill="var(--line)" />
      {/* Clipboard */}
      <rect x="34" y="14" width="64" height="86" rx="8" fill="var(--surface)" stroke="var(--line-strong)" strokeWidth="2" />
      <rect x="52" y="8" width="28" height="12" rx="4" fill="var(--secondary)" stroke="var(--line-strong)" strokeWidth="2" />
      {[34, 52, 70].map((y, index) => (
        <g key={y}>
          <rect x="44" y={y} width="12" height="12" rx="3" fill={index === 0 ? 'var(--accent)' : 'var(--surface)'} stroke={index === 0 ? 'var(--accent)' : 'var(--line-strong)'} strokeWidth="2" />
          {index === 0 && <path d={`M47 ${y + 6} l3 3 l5 -6`} fill="none" stroke="var(--btn-label)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
          <rect x="62" y={y + 3} width={index === 2 ? 18 : 26} height="6" rx="3" fill="var(--line)" />
        </g>
      ))}
      {/* Calendar page */}
      <g transform="translate(88 44) rotate(8)">
        <rect width="40" height="40" rx="6" fill="var(--surface)" stroke="var(--line-strong)" strokeWidth="2" />
        <rect width="40" height="12" rx="6" fill="var(--accent-soft)" />
        <rect y="6" width="40" height="6" fill="var(--accent-soft)" />
        <path d="M0 12 H40" stroke="var(--line-strong)" strokeWidth="2" />
        <circle cx="12" cy="6" r="2" fill="var(--accent)" />
        <circle cx="28" cy="6" r="2" fill="var(--accent)" />
        {[0, 1, 2].map((row) =>
          [0, 1, 2, 3].map((col) => (
            <rect key={`${row}-${col}`} x={6 + col * 8} y={17 + row * 7} width="4" height="4" rx="1" fill="var(--line-strong)" opacity="0.6" />
          )),
        )}
      </g>
    </svg>
  )
}

/**
 * The illustration for a search: a client's contact card under a magnifying glass.
 * Drawn with design tokens, so it follows the theme (design.md §2).
 */
function SearchIllustration() {
  return (
    <svg className="empty-state__art" viewBox="0 0 160 120" aria-hidden="true" focusable="false">
      {/* Soft ground shadow */}
      <ellipse cx="80" cy="108" rx="56" ry="6" fill="var(--line)" />
      {/* A second card behind, then the contact card */}
      <rect x="40" y="22" width="76" height="54" rx="8" fill="var(--secondary)" stroke="var(--line-strong)" strokeWidth="2" transform="rotate(-6 78 49)" />
      <rect x="30" y="30" width="80" height="58" rx="8" fill="var(--surface)" stroke="var(--line-strong)" strokeWidth="2" />
      <circle cx="50" cy="52" r="10" fill="var(--accent-soft)" stroke="var(--line-strong)" strokeWidth="2" />
      <circle cx="50" cy="49" r="3.5" fill="var(--line-strong)" />
      <path d="M43.5 58.5 a6.5 5 0 0 1 13 0" fill="var(--line-strong)" />
      <rect x="66" y="44" width="34" height="6" rx="3" fill="var(--line-strong)" opacity="0.7" />
      <rect x="66" y="56" width="24" height="5" rx="2.5" fill="var(--line)" />
      <rect x="40" y="72" width="60" height="5" rx="2.5" fill="var(--line)" />
      {/* Magnifying glass */}
      <g transform="translate(96 54)">
        <path d="M22 22 L36 36" stroke="var(--line-strong)" strokeWidth="7" strokeLinecap="round" />
        <path d="M22 22 L36 36" stroke="var(--accent)" strokeWidth="4" strokeLinecap="round" />
        <circle cx="12" cy="12" r="15" fill="var(--surface)" fillOpacity="0.85" stroke="var(--accent)" strokeWidth="4" />
        <path d="M5 8 a9 9 0 0 1 7 -5" fill="none" stroke="var(--accent-soft)" strokeWidth="3" strokeLinecap="round" />
      </g>
    </svg>
  )
}

/**
 * A day off: the client's "Closed sign" illustration (Storyset by Freepik). It keeps its own colours,
 * which read on both themes; only its pink is the primary colour. Checked: shapes only, no scripts or links.
 */
function OffDayIllustration() {
  return <span className="empty-state__art empty-state__art--scene" aria-hidden="true" dangerouslySetInnerHTML={{ __html: offDayArt }} />
}

/** An empty state: a message (and an optional line under it), centred under its illustration. */
export function EmptyState({
  message,
  detail,
  art = 'checklist',
}: {
  message: string
  detail?: string
  /** Which illustration: an empty checklist (default) or a day off. */
  art?: 'checklist' | 'off-day' | 'no-reports' | 'search'
}) {
  return (
    <div className="empty-state">
      {art === 'off-day' ? <OffDayIllustration /> : art === 'no-reports' ? (
        <img className="empty-state__art empty-state__art--scene" src={noReportsArt} alt="" />
      ) : art === 'search' ? <SearchIllustration /> : <EmptyIllustration />}
      <p className={detail ? 'empty-state__title' : 'empty-state__text'}>{message}</p>
      {detail && <p className="empty-state__text">{detail}</p>}
    </div>
  )
}
