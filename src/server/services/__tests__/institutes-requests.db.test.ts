import { eq } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { institutes, memberships, programs } from "@/server/db/schema.server"
import { drainPendingJobs } from "@/server/jobs/jobs.server"
import {
  requestChecks,
  requestForChanges,
  resubmitInstituteRequest,
  reviewRequest,
  submitInstituteRequest,
} from "@/server/services/institutes-requests.server"
import { receiveUpload } from "@/server/services/uploads.server"
import { testDeps } from "@/server/__tests__/helpers"
import type { Viewer } from "@/domain/authz"
import type { InstituteRequestInput } from "@/domain/institutes"

afterAll(closeTestDb)

const kmu: Viewer = {
  userId: "usr_kmu",
  name: "Dr. Nadia Rehman",
  email: "n@example.com",
  memberships: [{ role: "kmu_admin", instituteId: null }],
  mustChangePassword: false,
  slipExpired: false,
}
const someAdmin: Viewer = {
  ...kmu,
  userId: "usr_x",
  memberships: [{ role: "institute_admin", instituteId: "ins_other" }],
}

let t: ReturnType<typeof testDeps>
const year = new Date().getFullYear()
const drain = () =>
  drainPendingJobs(testDb(), t.deps.ports, { olderThanMs: 0, limit: 20 })

async function letter(): Promise<string> {
  const body = new TextEncoder().encode("%PDF-1.7 letter")
  const req = new Request("http://localhost/api/files/authorisation-letter", {
    method: "POST",
    body,
  })
  const { fileId } = await receiveUpload(t.deps, req, {
    kind: "authorisation_letter",
    maxBytes: 10 * 1024 * 1024,
    allowed: ["application/pdf"],
    instituteId: null,
    uploadedBy: null,
    fileName: "letter.pdf",
  })
  return fileId
}

const input = async (
  over: Partial<InstituteRequestInput> = {}
): Promise<InstituteRequestInput> => ({
  name: "Swat College of Rehabilitation Sciences",
  code: "SCRS",
  status: "affiliated",
  city: "Mingora",
  affiliationNumber: "KMU/AFF/2019/12",
  head: { name: "Prof. Imran Khan", designation: "Principal" },
  focal: {
    name: "Hina Afridi",
    email: "hina@example.com",
    mobile: "0301-2345678",
  },
  programs: [
    { name: "Doctor of Physical Therapy", code: "DPT", level: "undergraduate" },
    { name: "MS Physical Therapy", code: "MSPT", level: "ms_mphil" },
  ],
  letterFileId: over.letterFileId ?? (await letter()),
  turnstileToken: "ok",
  ...over,
})

const row = async (ref: string) =>
  (
    await testDb()
      .select()
      .from(institutes)
      .where(eq(institutes.requestRef, ref))
  )[0]!

beforeEach(async () => {
  await resetTestDb([
    "students",
    "supervisors",
    "invitations",
    "memberships",
    "profiles",
    "programs",
    "institutes",
    "files",
    "audit_log",
    "jobs_outbox",
    "counters",
  ])
  t = testDeps({ turnstile: { verify: async (token) => token === "ok" } })
})

describe("submitInstituteRequest", () => {
  it("stores the request with a reference and emails the focal person", async () => {
    const { ref } = await submitInstituteRequest(t.deps, await input(), null)
    expect(ref).toBe(`REQ-${year}-0001`)
    expect(await row(ref)).toMatchObject({ stage: "requested", code: "SCRS" })
    await drain()
    expect(t.mailer.outbox).toHaveLength(1)
    expect(t.mailer.outbox[0]).toMatchObject({
      to: "hina@example.com",
      subject: `We received your request ${ref}`,
    })
  })

  it("refuses a failed check and writes nothing", async () => {
    await expect(
      submitInstituteRequest(
        t.deps,
        await input({ turnstileToken: "bad" }),
        null
      )
    ).rejects.toMatchObject({
      code: "VALIDATION",
      message: "Please complete the check and try again.",
    })
    expect(await testDb().select().from(institutes)).toHaveLength(0)
  })

  it("refuses a letter that was already used", async () => {
    const letterFileId = await letter()
    await submitInstituteRequest(t.deps, await input({ letterFileId }), null)
    await expect(
      submitInstituteRequest(
        t.deps,
        await input({
          letterFileId,
          code: "OTHER",
          focal: {
            name: "Sana Gul",
            email: "sana@example.com",
            mobile: "0301-2345678",
          },
        }),
        null
      )
    ).rejects.toMatchObject({
      code: "VALIDATION",
      message: "Attach the authorisation letter again.",
    })
  })
})

describe("reviewRequest", () => {
  it("approves: programs created, setup stage, focal person becomes admin", async () => {
    const { ref } = await submitInstituteRequest(t.deps, await input(), null)
    const inst = await row(ref)
    const checks = await requestChecks(t.deps, kmu, inst.id)
    expect(checks.filter((c) => !c.ok).map((c) => c.key)).toEqual([
      "affiliation_format",
    ])
    await reviewRequest(t.deps, kmu, { id: inst.id, decision: "approve" })
    expect((await row(ref)).stage).toBe("setting_up")
    const progs = await testDb()
      .select()
      .from(programs)
      .where(eq(programs.instituteId, inst.id))
    expect(progs.map((p) => p.code).sort()).toEqual(["DPT", "MSPT"])
    expect(await testDb().select().from(memberships)).toContainEqual(
      expect.objectContaining({ role: "institute_admin", instituteId: inst.id })
    )
  })

  it("asks for changes with a note and accepts one resubmission with the link", async () => {
    const { ref } = await submitInstituteRequest(t.deps, await input(), null)
    const inst = await row(ref)
    await expect(
      reviewRequest(t.deps, kmu, { id: inst.id, decision: "changes" })
    ).rejects.toMatchObject({ code: "VALIDATION" })
    await reviewRequest(t.deps, kmu, {
      id: inst.id,
      decision: "changes",
      note: "Please attach the letter on letterhead.",
    })
    await drain()
    const mail = t.mailer.outbox.at(-1)!
    const match = new RegExp(
      `/institutes/request/${ref}\\?token=([A-Za-z0-9_-]+)`
    ).exec(mail.text)
    expect(match).not.toBeNull()
    const token = match![1]!
    const prefill = await requestForChanges(t.deps, ref, token)
    expect(prefill).toMatchObject({
      note: "Please attach the letter on letterhead.",
      input: { code: "SCRS", city: "Mingora" },
    })
    await resubmitInstituteRequest(
      t.deps,
      { ref, token, request: await input({ city: "Saidu Sharif" }) },
      null
    )
    expect((await row(ref)).city).toBe("Saidu Sharif")
    await expect(
      resubmitInstituteRequest(
        t.deps,
        { ref, token, request: await input() },
        null
      )
    ).rejects.toMatchObject({ code: "NOT_FOUND" })
  })

  it("declines with a reason and frees the code", async () => {
    const { ref } = await submitInstituteRequest(t.deps, await input(), null)
    const inst = await row(ref)
    await expect(
      reviewRequest(t.deps, kmu, { id: inst.id, decision: "decline" })
    ).rejects.toMatchObject({ code: "VALIDATION" })
    await reviewRequest(t.deps, kmu, {
      id: inst.id,
      decision: "decline",
      note: "Not affiliated with KMU.",
    })
    expect((await row(ref)).stage).toBe("declined")
    await drain()
    expect(t.mailer.outbox.at(-1)!.text).toContain("Not affiliated with KMU.")
    const again = await submitInstituteRequest(
      t.deps,
      await input({
        focal: {
          name: "Sana Gul",
          email: "sana@example.com",
          mobile: "0301-2345678",
        },
      }),
      null
    )
    expect(again.ref).toBe(`REQ-${year}-0002`)
  })

  it("is only for the KMU admin", async () => {
    const { ref } = await submitInstituteRequest(t.deps, await input(), null)
    const inst = await row(ref)
    await expect(
      reviewRequest(t.deps, someAdmin, { id: inst.id, decision: "approve" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
    await expect(
      requestChecks(t.deps, someAdmin, inst.id)
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
  })
})
