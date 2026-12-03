/** For a manager with nothing allocated to them. */
export function NoSalons() {
  return (
    <section className="app-shell__empty" aria-labelledby="no-salons-title">
      <h2 id="no-salons-title">No salons assigned</h2>
      <p>You are not assigned to any salon yet. Ask your admin.</p>
    </section>
  )
}
