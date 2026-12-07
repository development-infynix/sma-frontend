/** Default loading indicator. Four-circle spinner adapted from Uiverse.io by AbanoubMagdy1. */
type LoaderProps = {
  /** Announced to screen readers. */
  label?: string
  /** Fill the content area and centre the spinner in it. */
  fill?: boolean
}

export function Loader({ label = 'Loading…', fill = false }: LoaderProps) {
  return (
    <div className={fill ? 'loader loader--fill' : 'loader'} role="status">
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
