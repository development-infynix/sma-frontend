/** Default loading indicator. Orbiting three-dot loader adapted from Uiverse.io by dovatgabriel. */
type LoaderProps = {
  /** Announced to screen readers. */
  label?: string
  /** Fill the content area and centre the loader in it. */
  fill?: boolean
  /** A small loader for inline spots such as a search list. */
  small?: boolean
}

export function Loader({ label = 'Loading…', fill = false, small = false }: LoaderProps) {
  const className = ['loader', fill && 'loader--fill', small && 'loader--small'].filter(Boolean).join(' ')
  return (
    <div className={className} role="status">
      <div className="three-body" aria-hidden="true">
        <div className="three-body__dot" />
        <div className="three-body__dot" />
        <div className="three-body__dot" />
      </div>
      <span className="visually-hidden">{label}</span>
    </div>
  )
}
