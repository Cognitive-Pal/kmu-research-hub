import { eq } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { testDeps } from "@/server/__tests__/helpers"
import { seedInstitute, seedStudent, viewerFor } from "@/server/__tests__/seed"
import { research, similarityChecks } from "@/server/db/schema.server"
import { runCheck, testTitle } from "@/server/services/check.server"
import { insertMember } from "@/server/repos/members.server"
import { embeddingText } from "@/server/repos/similarity.server"
import { normaliseTitle } from "@/domain/text"
import { fakeEmbedder } from "@/server/ai/fake-embedder.server"

afterAll(closeTestDb)
beforeEach(async () => {
  await resetTestDb([
    "research_members",
    "similarity_checks",
    "research",
    "students",
    "memberships",
    "profiles",
    "programs",
    "institutes",
  ])
  await seedInstitute(testDb())
  await seedStudent(testDb(), "usr_ayesha")
})

const ayesha = viewerFor("usr_ayesha", [
  { role: "student", instituteId: "ins_ipmr" },
])
const keywords = ["low back pain", "nurses", "exercise"]

async function addRecord(
  id: string,
  title: string,
  stage: "draft" | "title_approved" | "rejected",
  source: "submitted" | "archive" = "submitted",
  leadStudentId: string | null = null
) {
  const [embedding] = await fakeEmbedder().embed([
    embeddingText(title, keywords),
  ])
  await testDb()
    .insert(research)
    .values({
      id,
      source,
      instituteId: "ins_ipmr",
      programId: "prg_dpt",
      leadStudentId,
      title,
      titleNorm: normaliseTitle(title),
      keywords,
      abstract: "x".repeat(60),
      stage,
      embedding,
      embeddingModel: "fake",
      year: 2021,
      researchCode:
        stage === "title_approved" ? `IPMR-DPT-2021-0${id.slice(-2)}` : null,
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
  if (leadStudentId)
    await insertMember(testDb(), {
      researchId: id,
      userId: leadStudentId,
      role: "lead",
      status: "joined",
      active: stage === "draft",
      crossInstitute: false,
      invitedBy: leadStudentId,
      invitedAt: new Date(),
      respondedAt: new Date(),
    })
}

describe("runCheck", () => {
  it("finds a near-identical approved title and blocks it", async () => {
    await addRecord(
      "res_a01",
      "Effect of core stability exercises on chronic non-specific low back pain among nurses",
      "title_approved"
    )
    const r = await runCheck(testDeps().deps, ayesha, {
      researchId: null,
      title:
        "Effect of core stability exercise on chronic low back pain among nurses",
      keywords,
    })
    expect(r.band).toBe("blocked")
    expect(r.matches[0]?.id).toBe("res_a01")
    expect(r.matches[0]?.wording).toBeGreaterThan(75)
  })

  it("includes archive records and ignores drafts and rejected ones", async () => {
    await addRecord(
      "res_d01",
      "Core stability exercises for low back pain in nurses",
      "draft"
    )
    await addRecord(
      "res_r01",
      "Core stability exercises for low back pain in nurses of Peshawar",
      "rejected"
    )
    await addRecord(
      "res_x01",
      "Core stability exercises for low back pain in hospital nurses",
      "title_approved",
      "archive"
    )
    const r = await runCheck(testDeps().deps, ayesha, {
      researchId: null,
      title: "Core stability exercises for low back pain in nurses",
      keywords,
    })
    expect(r.matches.map((m) => m.id)).toEqual(["res_x01"])
  })

  it("calls an unrelated title original and stores every check", async () => {
    await addRecord(
      "res_a02",
      "Prevalence of dental anxiety among school children in Swat",
      "title_approved"
    )
    const r = await testTitle(testDeps().deps, ayesha, {
      title:
        "Reliability of the Urdu Oswestry Disability Index in cardiac rehabilitation",
      keywords: ["oswestry", "urdu", "reliability"],
    })
    expect(r.band).toBe("original")
    const stored = await testDb().select().from(similarityChecks)
    expect(stored).toHaveLength(1)
    expect(stored[0]).toMatchObject({
      id: r.checkId,
      researchId: null,
      userId: "usr_ayesha",
      band: "original",
      meaningSkipped: false,
    })
  })

  it("still checks wording when the meaning layer is down", async () => {
    await addRecord(
      "res_a03",
      "Core stability exercises for low back pain in nurses",
      "title_approved"
    )
    const t = testDeps({
      embedder: {
        embed: () => Promise.reject(new Error("Workers AI unavailable")),
      },
    })
    const r = await runCheck(t.deps, ayesha, {
      researchId: null,
      title: "Core stability exercises for low back pain in nurses",
      keywords,
    })
    expect(r).toMatchObject({ meaningSkipped: true, band: "blocked" })
    expect(r.matches[0]).toMatchObject({ id: "res_a03", meaning: 0 })
  })

  it("links the check to the student's own research and refuses anyone else's", async () => {
    await addRecord(
      "res_own",
      "Core stability exercises for low back pain in nurses",
      "draft",
      "submitted",
      "usr_ayesha"
    )
    const input = {
      researchId: "res_own",
      title: "Core stability exercises for low back pain in nurses",
      keywords,
    }
    const r = await runCheck(testDeps().deps, ayesha, input)
    // A research is never compared with itself.
    expect(r.matches).toEqual([])
    const [row] = await testDb()
      .select({ latestCheckId: research.latestCheckId })
      .from(research)
      .where(eq(research.id, "res_own"))
    expect(row?.latestCheckId).toBe(r.checkId)

    await seedStudent(testDb(), "usr_bilal")
    const bilal = viewerFor("usr_bilal", [
      { role: "student", instituteId: "ins_ipmr" },
    ])
    await expect(runCheck(testDeps().deps, bilal, input)).rejects.toMatchObject(
      { code: "FORBIDDEN" }
    )
    const supervisor = viewerFor("usr_sup", [
      { role: "supervisor", instituteId: "ins_ipmr" },
    ])
    await expect(
      runCheck(testDeps().deps, supervisor, { ...input, researchId: null })
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
  })
})
