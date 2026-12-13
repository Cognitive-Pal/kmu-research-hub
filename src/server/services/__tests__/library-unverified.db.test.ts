import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { seedInstitute, seedStudent } from "@/server/__tests__/seed"
import { testDeps } from "@/server/__tests__/helpers"
import { research } from "@/server/db/schema.server"
import { researchRecord, searchLibrary } from "@/server/services/library.server"
import type { Stage } from "@/domain/research"

const { deps } = testDeps({ now: () => new Date("2026-06-01T00:00:00Z") })
const at = new Date()

/** Submitted research in each stage, plus one archive record. */
beforeAll(async () => {
  await resetTestDb([
    "research_members",
    "research",
    "students",
    "memberships",
    "profiles",
    "programs",
    "institutes",
  ])
  const db = testDb()
  await seedInstitute(db)
  await seedStudent(db, "usr_hira")
  const stages: Array<Stage> = [
    "draft",
    "awaiting_supervisor",
    "accepted",
    "revision",
    "title_approved",
    "rejected",
    "withdrawn",
  ]
  await db.insert(research).values([
    ...stages.map((stage) => ({
      id: `res_${stage}`,
      source: "submitted" as const,
      stage,
      instituteId: "ins_ipmr",
      title: `Stroke rehabilitation ${stage}`,
      titleNorm: `stroke rehabilitation ${stage}`,
      researchCode:
        stage === "title_approved" ? "IPMR-DPT-2026-001" : undefined,
      leadStudentId: "usr_hira",
      version: 1,
      createdAt: at,
      updatedAt: at,
    })),
    {
      id: "res_archive",
      source: "archive" as const,
      stage: "completed" as const,
      instituteId: "ins_ipmr",
      title: "Stroke rehabilitation archive",
      titleNorm: "stroke rehabilitation archive",
      version: 1,
      createdAt: at,
      updatedAt: at,
    },
  ])
})
afterAll(closeTestDb)

describe("unverified research in the library", () => {
  it("lists research from the moment it is sent, marked verified or not", async () => {
    const r = await searchLibrary(deps, {})
    const status = Object.fromEntries(r.results.map((x) => [x.id, x.verified]))
    expect(status).toEqual({
      res_awaiting_supervisor: false,
      res_accepted: false,
      res_revision: false,
      res_title_approved: true,
      res_archive: true,
    })
  })

  it("opens unverified research by its own id, but never a draft or rejected one", async () => {
    const r = await researchRecord(deps, null, "res_accepted")
    expect(r).toMatchObject({ id: "res_accepted", verified: false })
    for (const id of ["res_draft", "res_rejected", "res_withdrawn"])
      await expect(researchRecord(deps, null, id)).rejects.toMatchObject({
        code: "NOT_FOUND",
      })
  })
})
