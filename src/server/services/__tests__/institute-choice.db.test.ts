import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { institutes, programs } from "@/server/db/schema.server"
import {
  findInstitutes,
  instituteChoice,
} from "@/server/services/institute-choice.server"
import { testDeps } from "@/server/__tests__/helpers"

afterAll(closeTestDb)
beforeEach(async () => {
  await resetTestDb(["programs", "institutes"])
  const at = new Date()
  for (const [id, code, name, city, stage] of [
    ["ins_1", "GCN", "Govt. College of Nursing, Bannu", "Bannu", "setting_up"],
    ["ins_2", "GCN3", "Govt. College of Nursing, Kohat", "Kohat", "live"],
    ["ins_3", "KMC", "Khyber Medical College", "Peshawar", "live"],
    ["ins_4", "OLD", "Old Nursing School", "Kohat", "suspended"],
    ["ins_5", "REQ", "Requested Nursing College", "Kohat", "requested"],
  ] as const)
    await testDb().insert(institutes).values({
      id,
      name,
      code,
      status: "affiliated",
      city,
      stage,
      createdAt: at,
      updatedAt: at,
    })
  for (const [id, instituteId, code, active] of [
    ["prg_1", "ins_2", "BSN", true],
    ["prg_2", "ins_2", "BSNPRN", false],
  ] as const)
    await testDb().insert(programs).values({
      id,
      instituteId,
      code,
      name: code,
      level: "undergraduate",
      active,
      createdAt: at,
      updatedAt: at,
    })
})

describe("findInstitutes", () => {
  it("finds open institutes (setting up or live) by every word typed, in name, code or city", async () => {
    const { deps } = testDeps()
    const r = await findInstitutes(deps, { q: "nursing koh" })
    expect(r.institutes.map((i) => i.code)).toEqual(["GCN3"])
    expect(r.institutes[0]).toMatchObject({ city: "Kohat", live: true })
    expect((await findInstitutes(deps, { q: "gcn" })).institutes).toHaveLength(
      2
    )
  })

  it("lists the first open institutes by name with the total when nothing is typed", async () => {
    const r = await findInstitutes(testDeps().deps, { q: "", limit: 2 })
    expect(r.total).toBe(3)
    expect(r.institutes.map((i) => i.code)).toEqual(["GCN", "GCN3"])
    expect(r.institutes[0]?.live).toBe(false)
  })
})

describe("instituteChoice", () => {
  it("gives an open institute with its active programs", async () => {
    expect(
      await instituteChoice(testDeps().deps, { id: "ins_2" })
    ).toMatchObject({
      institute: { code: "GCN3", live: true },
      programs: [{ id: "prg_1" }],
    })
  })

  it("gives nothing for an institute that is not open", async () => {
    expect(await instituteChoice(testDeps().deps, { id: "ins_4" })).toBeNull()
    expect(await instituteChoice(testDeps().deps, { id: "nope" })).toBeNull()
  })
})
