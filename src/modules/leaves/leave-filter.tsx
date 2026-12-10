import { Menu, MenuContent, MenuGroupLabel, MenuRadioGroup, MenuRadioItem, MenuSeparator, MenuTrigger } from '@ui-sdk/react/menu'
import { Check, Funnel } from 'lucide-react'

type Option = { value: string; label: string }
type Group = { label: string; value: string; fallback: string; options: Option[]; onChange: (value: string) => void }

/** The Leaves bar's funnel (as the Sales one): one menu of radio groups, a dot while any is narrowed. */
export function LeaveFilter({ groups, label }: { groups: Group[]; label: string }) {
  const shown = groups.filter((group) => group.options.length > 1)
  if (!shown.length) return null
  const active = shown.some((group) => group.value !== group.fallback)
  const summary = shown.map((group) => group.options.find((item) => item.value === group.value)?.label).filter(Boolean).join(', ')
  return (
    <Menu>
      <MenuTrigger
        className="btn settings-tabs__action settings-tabs__action--icon clients-filter"
        data-variant="primary"
        data-active={active || undefined}
        aria-label={`${label}: ${summary}`}
        title={`Filter: ${summary}`}
      >
        <Funnel aria-hidden="true" size={16} />
      </MenuTrigger>
      <MenuContent className="calendar-new-menu sales-filter-menu leaves-filter-menu" align="end" sideOffset={8}>
        {shown.map((group, index) => (
          <div key={group.label}>
            {index > 0 && <MenuSeparator className="sales-filter-menu__separator" />}
            <MenuRadioGroup value={group.value} onValueChange={(value) => group.onChange(String(value))}>
              <MenuGroupLabel className="sales-filter-menu__label">{group.label}</MenuGroupLabel>
              {group.options.map((item) => (
                <MenuRadioItem key={item.value} value={item.value} className="sales-filter-menu__item">
                  {item.label}
                  {group.value === item.value && <Check aria-hidden="true" size={16} />}
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
          </div>
        ))}
      </MenuContent>
    </Menu>
  )
}
