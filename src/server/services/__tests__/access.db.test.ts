import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { testDeps } from "@/server/__tests__/helpers"
import {
  seedInstitute,
  seedInstituteAdmin,
  seedStudent,
  seedSupervisor,
  viewerFor,
} from "@/server/__tests__/seed"
import { pgCode } from "@/lib/app-error"
import { insertMember } from "@/server/repos/members.server"
import { updateResearch } from "@/server/repos/research.server"
import { researchAccess } from "@/server/services/access.server"
import { moveStage, saveDraft } from "@/server/services/research.server"

afterAll(closeTestDb)
beforeEach(async () => {
  await resetTestDb([
    "research_members",
    "research_events",
    "research",
    "supervisors",
    "students",
    "memberships",
    "profiles",
    "programs",
    "institutes",
  ])
  await seedInstitute(testDb())
  await seedInstitute(testDb(), { id: "ins_pic", code: "PIC" })
  for (const id of ["usr_ayesha", "usr_usman", "usr_sana"])
    await seedStudent(testDb(), id)
  await seedSupervisor(testDb(), "usr_farah")
  await seedSupervisor(testDb(), "usr_bilal", { instituteId: "ins_pic" })
  await seedInstituteAdmin(testDb(), "usr_ipmr_admin")
  await seedInstituteAdmin(testDb(), "usr_pic_admin", {
    instituteId: "ins_pic",
  })
})

const student = (id: string) =>
  viewerFor(id, [{ role: "student", instituteId: "ins_ipmr" }])
const idea = {
  title: "Core stability training for chronic low back pain in nurses",
  keywords: ["low back pain", "nurses", "core stability"],
  abstract:
    "A randomised trial in three Peshawar hospitals comparing core stabilisation with routine physiotherapy.",
}

async function draftWithTeam() {
  const t = testDeps()
  const { researchId } = await saveDraft(t.deps, student("usr_ayesha"), idea)
  const at = new Date()
  const member = (userId: string, status: "joined" | "invited") =>
    insertMember(testDb(), {
      researchId,
      userId,
      role: "co_author",
      status,
      active: status === "joined",
      crossInstitute: false,
      invitedBy: "usr_ayesha",
      invitedAt: at,
      respondedAt: status === "joined" ? at : null,
    })
  await member("usr_usman", "joined")
  await member("usr_sana", "invited")
  await updateResearch(testDb(), researchId, {
    supervisorId: "usr_farah",
    coSupervisorId: "usr_bilal",
  })
  return researchId
}

describe("researchAccess", () => {
  it("gives each person the access their place in the research allows", async () => {
    const id = await draftWithTeam()
    const access = (userId: string, ms = student(userId).memberships) =>
      researchAccess(testDb(), id, viewerFor(userId, ms))

    expect(await access("usr_ayesha")).toMatchObject({
      role: "lead",
      canRead: true,
      canEdit: true,
      canComment: true,
      canDecide: false,
    })
    expect(await access("usr_usman")).toMatchObject({
      role: "co_author",
      canRead: true,
      canEdit: false,
      canComment: true,
    })
    expect(await access("usr_sana")).toMatchObject({
      role: null,
      canRead: false,
    })
    expect(
      await access("usr_farah", [
        { role: "supervisor", instituteId: "ins_ipmr" },
      ])
    ).toMatchObject({
      role: "supervisor",
      canRead: true,
      canComment: true,
      canDecide: true,
    })
    expect(
      await access("usr_bilal", [
        { role: "supervisor", instituteId: "ins_pic" },
      ])
    ).toMatchObject({
      role: "co_supervisor",
      canRead: true,
      canComment: true,
      canDecide: false,
    })
    expect(
      await access("usr_ipmr_admin", [
        { role: "institute_admin", instituteId: "ins_ipmr" },
      ])
    ).toMatchObject({
      role: "institute_admin",
      canRead: true,
      canComment: false,
      canEdit: false,
    })
    expect(
      await access("usr_pic_admin", [
        { role: "institute_admin", instituteId: "ins_pic" },
      ])
    ).toMatchObject({ role: null, canRead: false })
    expect(
      await access("usr_kmu", [{ role: "kmu_admin", instituteId: null }])
    ).toMatchObject({ role: "kmu_admin", canRead: true, canComment: false })
  })

  it("lets a student be a joined member of only one active research", async () => {
    await draftWithTeam()
    const t = testDeps()
    // usr_usman is joined in ayesha's draft, so leading a second one is refused.
    await expect(saveDraft(t.deps, student("usr_usman"), idea)).rejects.toThrow(
      "You already have a research in progress"
    )
    // An invitation is not a membership: usr_sana can still lead her own draft.
    const { researchId: other } = await saveDraft(
      t.deps,
      student("usr_sana"),
      idea
    )
    const err = await insertMember(testDb(), {
      researchId: other,
      userId: "usr_usman",
      role: "co_author",
      status: "joined",
      active: true,
      crossInstitute: false,
      invitedBy: "usr_sana",
      invitedAt: new Date(),
      respondedAt: new Date(),
    }).catch((e: unknown) => e)
    expect(pgCode(err)).toBe("23505")
  })

  it("frees every member when the research leaves the active stages", async () => {
    const id = await draftWithTeam()
    await moveStage(testDb(), { id, stage: "draft" }, "withdrawn")
    const t = testDeps()
    await expect(
      saveDraft(t.deps, student("usr_usman"), idea)
    ).resolves.toMatchObject({ version: 1 })
  })
})
