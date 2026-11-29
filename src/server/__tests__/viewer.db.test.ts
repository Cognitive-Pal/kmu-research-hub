import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { setTestPorts } from "@/server/ports.server"
import { upsertProfile } from "@/server/repos/people.server"
import { memberships } from "@/server/db/schema.server"
import { loadViewer } from "@/server/viewer.server"
import { testPorts } from "./helpers"

vi.mock("@/server/db/client.server", async (orig) => ({
  ...(await orig<object>()),
  getDb: () => testDb(),
}))

afterAll(closeTestDb)
beforeEach(() => resetTestDb(["memberships", "profiles"]))
afterEach(() => setTestPorts(undefined))

describe("loadViewer", () => {
  it("is null when signed out", async () => {
    testPorts()
    expect(await loadViewer()).toBeNull()
  })

  it("returns only active memberships", async () => {
    const { auth } = testPorts()
    const { userId } = await auth.port.signUp(
      "Kashif Mehmood",
      "kashif@example.com",
      "a-long-password"
    )
    await upsertProfile(testDb(), {
      id: userId,
      fullName: "Kashif Mehmood",
      email: "kashif@example.com",
      addedVia: "self",
    })
    await testDb()
      .insert(memberships)
      .values([
        {
          id: "mem_a",
          userId,
          role: "kmu_admin",
          instituteId: null,
          status: "active",
          createdAt: new Date(),
        },
        {
          id: "mem_b",
          userId,
          role: "student",
          instituteId: null,
          status: "deactivated",
          createdAt: new Date(),
        },
      ])
    expect((await loadViewer())?.memberships).toEqual([
      { role: "kmu_admin", instituteId: null },
    ])
  })
})
