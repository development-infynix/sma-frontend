/** The server's password rule (backend/src/auth/password-policy.ts), checked as you type. */
export const PASSWORD_RULES: Array<{ label: string; test: (value: string) => boolean }> = [
  { label: 'At least 8 characters', test: (v) => v.length >= 8 },
  { label: 'A lowercase letter', test: (v) => /[a-z]/.test(v) },
  { label: 'An uppercase letter', test: (v) => /[A-Z]/.test(v) },
  { label: 'A number', test: (v) => /[0-9]/.test(v) },
  { label: 'A special character', test: (v) => /[^A-Za-z0-9\s]/.test(v) },
]

export function meetsPasswordRules(password: string): boolean {
  return PASSWORD_RULES.every((rule) => rule.test(password))
}

/** The server's limit: bcrypt ignores everything after 72 bytes. */
export function isPasswordTooLong(password: string): boolean {
  return new TextEncoder().encode(password).length > 72
}

/** Why this password cannot be used yet, or null. */
export function passwordError(password: string): string | null {
  if (isPasswordTooLong(password)) return 'The password is too long. Use 72 characters or fewer.'
  return meetsPasswordRules(password) ? null : 'The password does not meet every rule yet.'
}
