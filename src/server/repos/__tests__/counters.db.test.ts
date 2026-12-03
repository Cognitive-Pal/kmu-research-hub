import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { nextCounter } from "@/server/repos/counters.server"

afterAll(closeTestDb)
beforeEach(() => resetTestDb(["counters"]))

describe("nextCounter", () => {
  it("starts at 1 and counts per key", async () => {
    expect(await nextCounter(testDb(), "REQ:2026")).toBe(1)
    expect(await nextCounter(testDb(), "REQ:2026")).toBe(2)
    expect(await nextCounter(testDb(), "REQ:2027")).toBe(1)
  })

  it("never hands out the same number to concurrent callers", async () => {
    const got = await Promise.all(
      Array.from({ length: 25 }, () =>
        testDb().transaction((tx) => nextCounter(tx, "RID:x:y:2026"))
      )
    )
    expect(new Set(got).size).toBe(25)
    expect(Math.max(...got)).toBe(25)
  })
})
