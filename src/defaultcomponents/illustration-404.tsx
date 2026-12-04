import art from '@/assets/illustrations/error-404.svg?raw'

/**
 * "404 Error" illustration (Storyset by Freepik, the client's file), recoloured to design
 * tokens so it follows the theme. Checked: shapes only, no scripts or outside links.
 */
export function Illustration404({ className }: { className?: string }) {
  return <span className={className} aria-hidden="true" dangerouslySetInnerHTML={{ __html: art }} />
}
