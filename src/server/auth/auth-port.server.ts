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
  requestPasswordReset: (email: string, redirectPath: string) => Promise<void>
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
    setUserPassword: (userId: string, newPassword: string) => Promise<void>
    banUser: (userId: string, reason: string) => Promise<void>
    unbanUser: (userId: string) => Promise<void>
    revokeSessions: (userId: string) => Promise<void>
  }
}
