/**
 * Default loading indicator. Spinner adapted from Uiverse.io by PriyanshuGupta28.
 * Styles: `.loader` / `.spinner` in src/styles/app.css (bars use the --accent token,
 * the app's primary coral, so it matches the primary action and follows the theme).
 */
type LoaderProps = {
  /** Announced to screen readers. */
  label?: string
  /** Fill the content area and centre the spinner in it. */
  fill?: boolean
}

const BARS = 10

export function Loader({ label = 'Loading…', fill = false }: LoaderProps) {
  return (
    <div className={fill ? 'loader loader--fill' : 'loader'} role="status">
      <div className="spinner" aria-hidden="true">
        {Array.from({ length: BARS }, (_, i) => (
          <div key={i} />
        ))}
      </div>
      <span className="visually-hidden">{label}</span>
    </div>
  )
}
