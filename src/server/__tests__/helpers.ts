import { fakeAuth } from "@/server/auth/fake-auth.server"
import { setTestPorts } from "@/server/ports.server"
import type { Ports } from "@/server/ports.server"

/** Installs in-memory ports for one test and returns the fakes to drive and inspect. */
export function testPorts(overrides: Partial<Ports> = {}) {
  const auth = fakeAuth()
  // Storage, mailer and embedder fakes arrive with plan 01 Task 9.
  setTestPorts({
    auth: auth.port,
    storage: {} as never,
    mailer: {} as never,
    embedder: {} as never,
    jobs: { send: async () => {} },
    ...overrides,
  })
  return { auth }
}
