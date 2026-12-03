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

/** An empty list's message, centred under its illustration. */
export function EmptyState({ message }: { message: string }) {
  return (
    <div className="empty-state">
      <EmptyIllustration />
      <p className="empty-state__text">{message}</p>
    </div>
  )
}
