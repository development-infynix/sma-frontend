import { Button } from '@ui-sdk/react/button'
import { FiMoon, FiSun } from 'react-icons/fi'
import { useTheme } from '@/lib/theme'

const ICON_SIZE = 18

type ThemeToggleProps = {
  /** floating: fixed to the viewport corner (auth screens). inline: sits in the app top bar. */
  placement?: 'floating' | 'inline'
}

export function ThemeToggle({ placement = 'floating' }: ThemeToggleProps) {
  const { resolved, toggle } = useTheme()
  const next = resolved === 'dark' ? 'light' : 'dark'

  return (
    <Button
      type="button"
      className="theme-toggle"
      data-placement={placement}
      data-resolved={resolved}
      onClick={toggle}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
    >
      <span className="theme-toggle__icon" data-icon="sun" aria-hidden="true">
        <FiSun size={ICON_SIZE} />
      </span>
      <span className="theme-toggle__icon" data-icon="moon" aria-hidden="true">
        <FiMoon size={ICON_SIZE} />
      </span>
    </Button>
  )
}
