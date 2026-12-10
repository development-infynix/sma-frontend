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
 * The illustration for payments: a bill receipt with the rupee mark, beside a stack of coins.
 * Drawn with design tokens, so it follows the theme (design.md §2).
 */
function PaymentsIllustration() {
  return (
    <svg className="empty-state__art" viewBox="0 0 160 120" aria-hidden="true" focusable="false">
      {/* Soft ground shadow */}
      <ellipse cx="80" cy="108" rx="56" ry="6" fill="var(--line)" />
      {/* Receipt with a torn (zigzag) foot */}
      <path
        d="M36 12 H92 a4 4 0 0 1 4 4 V96 l-6 5 l-6 -5 l-6 5 l-6 -5 l-6 5 l-6 -5 l-6 5 l-6 -5 l-6 5 l-6 -5 V16 a4 4 0 0 1 4 -4 Z"
        fill="var(--surface)"
        stroke="var(--line-strong)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Rupee badge */}
      <circle cx="64" cy="34" r="12" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="2" />
      <path d="M59 28.5 H69 M59 32.5 H69 M60 28.5 h3 a4 4 0 0 1 0 8 h-3 l7 7" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {/* Line items, then the total under a rule */}
      <rect x="44" y="54" width="26" height="5" rx="2.5" fill="var(--line)" />
      <rect x="76" y="54" width="12" height="5" rx="2.5" fill="var(--line-strong)" opacity="0.6" />
      <rect x="44" y="64" width="20" height="5" rx="2.5" fill="var(--line)" />
      <rect x="76" y="64" width="12" height="5" rx="2.5" fill="var(--line-strong)" opacity="0.6" />
      <path d="M44 76 H88" stroke="var(--line-strong)" strokeWidth="2" strokeDasharray="3 3" />
      <rect x="44" y="82" width="16" height="6" rx="3" fill="var(--line-strong)" opacity="0.7" />
      <rect x="70" y="82" width="18" height="6" rx="3" fill="var(--accent)" />
      {/* Coin stack */}
      <g>
        {[0, 1, 2].map((index) => (
          <g key={index} transform={`translate(0 ${-index * 9})`}>
            <path d="M102 94 v6 a16 5 0 0 0 32 0 v-6" fill="var(--secondary)" stroke="var(--line-strong)" strokeWidth="2" />
            <ellipse cx="118" cy="94" rx="16" ry="5" fill="var(--secondary)" stroke="var(--line-strong)" strokeWidth="2" />
          </g>
        ))}
        <ellipse cx="118" cy="76" rx="9" ry="2.5" fill="none" stroke="var(--accent)" strokeWidth="2" />
      </g>
    </svg>
  )
}

/**
 * The illustration for targets: target rings with an arrow in the centre, beside a rising bar chart.
 * Drawn with design tokens, so it follows the theme (design.md §2).
 */
function TargetsIllustration() {
  return (
    <svg className="empty-state__art" viewBox="0 0 160 120" aria-hidden="true" focusable="false">
      {/* Soft ground shadow */}
      <ellipse cx="80" cy="108" rx="56" ry="6" fill="var(--line)" />
      {/* Rising bars behind */}
      <g>
        <rect x="24" y="72" width="12" height="28" rx="3" fill="var(--secondary)" stroke="var(--line-strong)" strokeWidth="2" />
        <rect x="40" y="58" width="12" height="42" rx="3" fill="var(--secondary)" stroke="var(--line-strong)" strokeWidth="2" />
        <rect x="56" y="44" width="12" height="56" rx="3" fill="var(--accent-soft)" stroke="var(--line-strong)" strokeWidth="2" />
      </g>
      {/* Target rings, standing on the ground like the bars */}
      <g transform="translate(0 8)">
        <circle cx="104" cy="58" r="34" fill="var(--surface)" stroke="var(--line-strong)" strokeWidth="2" />
        <circle cx="104" cy="58" r="24" fill="var(--accent-soft)" stroke="var(--line-strong)" strokeWidth="2" />
        <circle cx="104" cy="58" r="14" fill="var(--surface)" stroke="var(--line-strong)" strokeWidth="2" />
        <circle cx="104" cy="58" r="6" fill="var(--accent)" />
        {/* Arrow in the centre, flights up and to the right */}
        <path d="M104 58 L134 28" stroke="var(--line-strong)" strokeWidth="3" strokeLinecap="round" />
        <path d="M134 28 l2 -9 m-2 9 l9 -2 M130 32 l2 -9 m-2 9 l9 -2" fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" />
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

/**
 * The illustration for leave: a wall calendar with a run of days booked off, beside a packed
 * suitcase. Drawn with design tokens, so it follows the theme (design.md §2).
 */
function LeavesIllustration() {
  const cells = [0, 1, 2, 3].flatMap((col) => [0, 1, 2].map((row) => ({ x: 31 + col * 17, y: 46 + row * 15, key: `${col}-${row}` })))
  return (
    <svg className="empty-state__art" viewBox="0 0 160 120" aria-hidden="true" focusable="false">
      {/* Soft ground shadow */}
      <ellipse cx="80" cy="108" rx="56" ry="6" fill="var(--line)" />
      {/* Wall calendar: page, header band, rings */}
      <rect x="22" y="18" width="82" height="84" rx="8" fill="var(--surface)" stroke="var(--line-strong)" strokeWidth="2" />
      <path d="M22 26 a8 8 0 0 1 8 -8 H96 a8 8 0 0 1 8 8 V36 H22 Z" fill="var(--accent-soft)" stroke="var(--line-strong)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M42 12 V24 M84 12 V24" stroke="var(--line-strong)" strokeWidth="4" strokeLinecap="round" />
      <rect x="52" y="24" width="22" height="5" rx="2.5" fill="var(--accent)" opacity="0.7" />
      {/* Days */}
      {cells.map((cell) => (
        <rect key={cell.key} x={cell.x} y={cell.y} width="11" height="9" rx="2.5" fill="var(--line)" />
      ))}
      {/* The days off: a highlighted run across the middle row */}
      <rect x="44" y="58" width="49" height="15" rx="7.5" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="2" />
      <circle cx="53.5" cy="65.5" r="3" fill="var(--accent)" />
      <circle cx="68.5" cy="65.5" r="3" fill="var(--accent)" />
      <circle cx="83.5" cy="65.5" r="3" fill="var(--accent)" />
      {/* Suitcase, standing in front of the calendar's corner */}
      <g>
        <path d="M112 62 V55 a4 4 0 0 1 4 -4 H128 a4 4 0 0 1 4 4 V62" fill="none" stroke="var(--line-strong)" strokeWidth="3" strokeLinecap="round" />
        <rect x="100" y="62" width="44" height="38" rx="7" fill="var(--secondary)" stroke="var(--line-strong)" strokeWidth="2" />
        <path d="M113 62 V100 M131 62 V100" stroke="var(--accent)" strokeWidth="4" />
        <path d="M100 74 H144" stroke="var(--line-strong)" strokeWidth="2" opacity="0.5" />
        <circle cx="108" cy="103" r="3" fill="var(--surface)" stroke="var(--line-strong)" strokeWidth="2" />
        <circle cx="136" cy="103" r="3" fill="var(--surface)" stroke="var(--line-strong)" strokeWidth="2" />
      </g>
    </svg>
  )
}

/** An empty state: a message (and an optional line under it), centred under its illustration. */
export function EmptyState({
  message,
  detail,
  art = 'checklist',
}: {
  message: string
  detail?: string
  /** Which illustration: an empty checklist (default), a day off, reports, a search, payments, targets or leave. */
  art?: 'checklist' | 'off-day' | 'no-reports' | 'search' | 'payments' | 'targets' | 'no-leaves'
}) {
  return (
    <div className="empty-state">
      {art === 'off-day' ? <OffDayIllustration /> : art === 'no-reports' ? (
        <img className="empty-state__art empty-state__art--scene" src={noReportsArt} alt="" />
      ) : art === 'no-leaves' ? <LeavesIllustration /> : art === 'search' ? <SearchIllustration /> : art === 'payments' ? <PaymentsIllustration /> : art === 'targets' ? <TargetsIllustration /> : <EmptyIllustration />}
      <p className={detail ? 'empty-state__title' : 'empty-state__text'}>{message}</p>
      {detail && <p className="empty-state__text">{detail}</p>}
    </div>
  )
}
