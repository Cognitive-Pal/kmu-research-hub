/** Why a newly chosen password is refused, or null when it is fine. Same rules on every password form. */
export function newPasswordIssue(
  password: string,
  person: { email: string; name: string; oneTimePassword?: string }
): string | null {
  if (password.length < 8) return "Use at least 8 characters."
  if (password.length > 128) return "Use at most 128 characters."
  const pw = password.toLowerCase()
  if (pw === person.email.toLowerCase() || pw === person.name.toLowerCase())
    return "Do not use your email or name as the password."
  if (person.oneTimePassword && password === person.oneTimePassword)
    return "Choose a password other than the one-time password."
  return null
}
