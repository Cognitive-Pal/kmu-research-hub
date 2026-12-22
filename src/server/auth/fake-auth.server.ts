import { AppError } from "@/lib/app-error"
import type { AuthPort, SessionUser } from "./auth-port.server"

type FakeUser = SessionUser & { password: string; banned: boolean }

/** Shared across fakes, so two fakes in one test never hand out the same user id. */
let seq = 0

/** In-memory AuthPort for tests. `signedIn` stands for the current request's session. */
export function fakeAuth() {
  const users = new Map<string, FakeUser>()
  let signedIn: string | null = null

  const byEmail = (email: string) =>
    [...users.values()].find(
      (u) => u.email.toLowerCase() === email.toLowerCase()
    )
  const userById = (id: string) => {
    const u = users.get(id)
    if (!u) throw new AppError("NOT_FOUND", "No such user.")
    return u
  }
  const create = (name: string, email: string, password: string) => {
    if (byEmail(email))
      throw new AppError(
        "CONFLICT",
        "An account with this email already exists."
      )
    const id = `usr_${++seq}`
    users.set(id, { id, name, email, password, banned: false })
    return id
  }

  const port: AuthPort = {
    async currentUser() {
      const u = signedIn ? users.get(signedIn) : undefined
      return u ? { id: u.id, name: u.name, email: u.email } : null
    },
    async signIn(email, password) {
      const u = byEmail(email)
      if (!u || u.password !== password || u.banned)
        throw new AppError("VALIDATION", "Email or password is incorrect.")
      signedIn = u.id
      return { id: u.id, name: u.name, email: u.email }
    },
    async signUp(name, email, password) {
      const userId = create(name, email, password)
      signedIn = userId
      return { userId }
    },
    async signOut() {
      signedIn = null
    },
    async passwordResetToken(email) {
      return byEmail(email) ? `reset-${email}` : null
    },
    async resetPassword() {},
    async changeOwnPassword(current, next) {
      const u = signedIn ? users.get(signedIn) : undefined
      if (!u || u.password !== current)
        throw new AppError("VALIDATION", "Email or password is incorrect.")
      u.password = next
    },
    admin: {
      async createUser({ name, email, password }) {
        return { userId: create(name, email, password) }
      },
      async findUserId(email) {
        return byEmail(email)?.id ?? null
      },
      async setUserPassword(userId, password) {
        userById(userId).password = password
      },
      async updateUser(userId, { name, email }) {
        const u = userById(userId)
        const other = byEmail(email)
        if (other && other.id !== userId)
          throw new AppError(
            "CONFLICT",
            "An account with this email already exists."
          )
        Object.assign(u, { name, email })
      },
      async banUser(userId) {
        userById(userId).banned = true
      },
      async unbanUser(userId) {
        userById(userId).banned = false
      },
      async revokeSessions(userId) {
        if (signedIn === userId) signedIn = null
      },
    },
  }

  return {
    port,
    users,
    signInAs: (id: string | null) => {
      signedIn = id
    },
  }
}
