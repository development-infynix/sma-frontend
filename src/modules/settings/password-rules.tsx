import { Check } from 'lucide-react'
import { PASSWORD_RULES } from './password-policy'

/** The live checklist under a password field; each rule ticks once it is met. */
export function PasswordRules({ password }: { password: string }) {
  return (
    <ul className="user-form__rules" aria-label="Password rules">
      {PASSWORD_RULES.map((rule) => {
        const met = rule.test(password)
        return (
          <li key={rule.label} data-met={met || undefined}>
            <Check aria-hidden="true" size={14} />
            <span>{rule.label}</span>
            <span className="visually-hidden">{met ? ' (met)' : ' (not yet)'}</span>
          </li>
        )
      })}
    </ul>
  )
}
