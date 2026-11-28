type AuthenticatedScreenProps = {
  title: string
}

/**
 * Placeholder body for screens not built yet. The shell's top bar already
 * carries the page title (the page's h1), so this does not repeat it.
 */
export function AuthenticatedScreen({ title }: AuthenticatedScreenProps) {
  return (
    <section className="screen-placeholder" aria-label={title}>
      <p>This screen will be available in a later milestone.</p>
    </section>
  )
}
