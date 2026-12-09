/** Default loading indicator. Four-circle spinner adapted from Uiverse.io by AbanoubMagdy1. */
type LoaderProps = {
  /** Announced to screen readers. */
  label?: string
  /** Fill the content area and centre the spinner in it. */
  fill?: boolean
  /** A small spinner for inline spots such as a search list. */
  small?: boolean
}

export function Loader({ label = 'Loading…', fill = false, small = false }: LoaderProps) {
  const className = ['loader', fill && 'loader--fill', small && 'loader--small'].filter(Boolean).join(' ')
  return (
    <div className={className} role="status">
      <div className="spinner" aria-hidden="true">
        <div className="circle" />
        <div className="circle" />
        <div className="circle" />
        <div className="circle" />
      </div>
      <span className="visually-hidden">{label}</span>
    </div>
  )
}
