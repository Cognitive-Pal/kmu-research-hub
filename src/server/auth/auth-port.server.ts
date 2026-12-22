export type SessionUser = { id: string; name: string; email: string }

export interface AuthPort {
  currentUser: () => Promise<SessionUser | null>
  /** Sets the session cookie on the response and returns the user, since this request carries no session yet. */
  signIn: (email: string, password: string) => Promise<SessionUser>
  signUp: (
    name: string,
    email: string,
    password: string
  ) => Promise<{ userId: string }>
  signOut: () => Promise<void>
  /** A one-time reset token for this email, or null when no account has it. Sends nothing. */
  passwordResetToken: (email: string) => Promise<string | null>
  resetPassword: (token: string, newPassword: string) => Promise<void>
  changeOwnPassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<void>
  admin: {
    createUser: (input: {
      name: string
      email: string
      password: string
    }) => Promise<{ userId: string }>
    /** The auth user id for this email, or null. */
    findUserId: (email: string) => Promise<string | null>
    setUserPassword: (userId: string, newPassword: string) => Promise<void>
    /** New name and sign-in email; the email counts as confirmed. CONFLICT when another account has it. */
    updateUser: (
      userId: string,
      input: { name: string; email: string }
    ) => Promise<void>
    banUser: (userId: string, reason: string) => Promise<void>
    unbanUser: (userId: string) => Promise<void>
    revokeSessions: (userId: string) => Promise<void>
  }
}
