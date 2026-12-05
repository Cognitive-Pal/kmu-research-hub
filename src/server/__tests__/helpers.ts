import { fakeEmbedder } from "@/server/ai/fake-embedder.server"
import { fakeAuth } from "@/server/auth/fake-auth.server"
import { testDb } from "@/server/db/test-db.server"
import { memoryMailer } from "@/server/mail/memory-mailer.server"
import { setTestPorts } from "@/server/ports.server"
import { memoryStorage } from "@/server/storage/memory-storage.server"
import type { Deps } from "@/server/deps.server"
import type { Ports } from "@/server/ports.server"

/** In-memory ports plus the test database, with the fakes returned to drive and inspect. */
export function testDeps(overrides: Partial<Ports> = {}) {
  const auth = fakeAuth()
  const mailer = memoryMailer()
  const storage = memoryStorage()
  const sentJobs: Array<string> = []
  const ports = fakePorts({
    auth: auth.port,
    mailer,
    storage,
    jobs: { send: async (ids) => void sentJobs.push(...ids) },
    ...overrides,
  })
  const deps: Deps = { db: testDb(), ports }
  return { deps, auth, mailer, storage, sentJobs }
}

/** In-memory ports only, for unit tests that never touch the database. */
export function fakePorts(overrides: Partial<Ports> = {}): Ports {
  return {
    auth: fakeAuth().port,
    mailer: memoryMailer(),
    storage: memoryStorage(),
    embedder: fakeEmbedder(),
    jobs: { send: async () => {} },
    turnstile: { verify: async () => true },
    rateLimit: { limit: async () => true },
    now: () => new Date(),
    ...overrides,
  }
}

/** Installs in-memory ports for code that reads getPorts() (loadViewer, middleware). */
export function testPorts(overrides: Partial<Ports> = {}) {
  const t = testDeps(overrides)
  setTestPorts(t.deps.ports)
  return t
}
