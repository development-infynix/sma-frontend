import type { ReactNode } from 'react'
import { Tooltip as UiTooltip, TooltipContent, TooltipTrigger } from '@ui-sdk/react/tooltip'

export function Tooltip({ children, label, content }: { children: ReactNode; label: string; content: string }) {
  return (
    <UiTooltip type="description">
      <TooltipTrigger aria-label={label} render={<span className="app-tooltip__trigger" tabIndex={0} />}>
        {children}
      </TooltipTrigger>
      <TooltipContent className="app-tooltip">{content}</TooltipContent>
    </UiTooltip>
  )
}
