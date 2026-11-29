/**
 * The slip password the person just typed on the sign-in page, kept in memory only, so the
 * first sign-in page need not ask for it again. A reload forgets it and the page asks.
 */
let remembered: string | null = null

export const rememberOneTimePassword = (pw: string) => {
  remembered = pw
}

export function takeOneTimePassword(): string | null {
  const pw = remembered
  remembered = null
  return pw
}
