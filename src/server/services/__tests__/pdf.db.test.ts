import { eq } from "drizzle-orm"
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
import {
  seedInstitute,
  seedInstituteAdmin,
  viewerFor,
} from "@/server/__tests__/seed"
import { testDeps, testPorts } from "@/server/__tests__/helpers"
import { auditLog, files, research } from "@/server/db/schema.server"
import { setTestPorts } from "@/server/ports.server"
import { replaceRules } from "@/server/repos/rules.server"
import { DEFAULT_RULES } from "@/domain/rules"
import { pdfDownloadLink } from "@/server/services/pdf.server"
import { handleFileUpload } from "@/server/services/upload-route.server"

vi.mock("@/server/db/client.server", async (orig) => ({
  ...(await orig<object>()),
  getDb: () => testDb(),
}))

afterAll(closeTestDb)
afterEach(() => setTestPorts(undefined))
beforeEach(async () => {
  await resetTestDb([
    "audit_log",
    "university_rules",
    "research",
    "files",
    "memberships",
    "profiles",
    "programs",
    "institutes",
  ])
  const db = testDb()
  await seedInstitute(db)
  await seedInstitute(db, { id: "ins_pic", code: "PIC" })
  const at = new Date()
  await db.insert(files).values({
    id: "fil_old",
    kind: "thesis_pdf",
    objectKey: "thesis_pdf/fil_old.pdf",
    fileName: "old.pdf",
    contentType: "application/pdf",
    sizeBytes: 10,
    sha256: "x",
    instituteId: "ins_ipmr",
    createdAt: at,
  })
  await db.insert(research).values([
    {
      id: "res_odi",
      source: "submitted",
      instituteId: "ins_ipmr",
      title: "Reliability of the Urdu ODI",
      titleNorm: "reliability urdu odi",
      stage: "completed",
      researchCode: "IPMR-DPT-2020-018",
      pdfFileId: "fil_old",
      version: 1,
      createdAt: at,
      updatedAt: at,
    },
    {
      id: "res_bare",
      source: "archive",
      instituteId: "ins_ipmr",
      title: "Neck pain in bankers",
      titleNorm: "neck pain bankers",
      stage: "completed",
      version: 1,
      createdAt: at,
      updatedAt: at,
    },
  ])
})

const picStudent = viewerFor("usr_pic", [
  { role: "student", instituteId: "ins_pic" },
])

describe("pdfDownloadLink", () => {
  it("refuses a signed-out visitor while PDFs are for KMU users", async () => {
    await expect(
      pdfDownloadLink(testDeps().deps, null, "res_odi")
    ).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
      message:
        "Sign in with your Research Hub account to download the full thesis.",
    })
  })

  it("lets a signed-out visitor download once PDFs are public", async () => {
    await replaceRules(testDb(), {
      rules: { ...DEFAULT_RULES, pdfAccess: "public" },
      expectedVersion: 0,
      by: "usr_kmu",
    })
    const link = await pdfDownloadLink(testDeps().deps, null, "res_odi")
    expect(link.expiresInSeconds).toBe(300)
  })

  it("gives a student of another institute a 5-minute link with a readable name", async () => {
    const t = testDeps()
    const presign = vi.spyOn(t.storage, "presignGet")
    const link = await pdfDownloadLink(t.deps, picStudent, "res_odi")
    expect(presign).toHaveBeenCalledWith("thesis_pdf/fil_old.pdf", {
      expiresIn: 300,
      fileName: "IPMR-DPT-2020-018-reliability-of-the-urdu-odi.pdf",
    })
    expect(link).toEqual({
      url: "memory://thesis_pdf/fil_old.pdf?expires=300",
      expiresInSeconds: 300,
    })
    const [audit] = await testDb().select().from(auditLog)
    expect(audit).toMatchObject({
      action: "pdf.downloaded",
      actorId: "usr_pic",
      subjectId: "res_odi",
    })
  })

  it("answers NOT_FOUND when the record has no PDF", async () => {
    await expect(
      pdfDownloadLink(testDeps().deps, picStudent, "res_bare")
    ).rejects.toMatchObject({ code: "NOT_FOUND" })
  })
})

describe("thesis PDF upload", () => {
  const pdf = new TextEncoder().encode("%PDF-1.7 thesis")
  const upload = (researchId: string) =>
    handleFileUpload(
      new Request(
        `http://localhost:3000/api/files/thesis-pdf?researchId=${researchId}&name=thesis.pdf`,
        {
          method: "POST",
          body: pdf,
          headers: { origin: "http://localhost:3000" },
        }
      ),
      "thesis-pdf"
    )

  async function signedInAdmin(instituteId: string) {
    const t = testPorts()
    const { userId } = await t.auth.port.signUp(
      "Admin",
      `admin-${instituteId}@example.com`,
      "hamstring-season-41"
    )
    await seedInstituteAdmin(testDb(), userId, { instituteId })
    return t
  }

  it("refuses another institute's admin", async () => {
    await signedInAdmin("ins_pic")
    const res = await upload("res_odi")
    expect(res.status).toBe(403)
  })

  it("replaces the old PDF and deletes its object", async () => {
    const t = await signedInAdmin("ins_ipmr")
    await t.storage.put("thesis_pdf/fil_old.pdf", pdf, "application/pdf")
    const res = await upload("res_odi")
    expect(res.status).toBe(200)
    const { fileId } = await res.json<{ fileId: string }>()

    const [r] = await testDb()
      .select({ pdfFileId: research.pdfFileId })
      .from(research)
      .where(eq(research.id, "res_odi"))
    expect(r!.pdfFileId).toBe(fileId)
    expect(t.storage.objects.has("thesis_pdf/fil_old.pdf")).toBe(false)
    expect(t.storage.objects.has(`thesis_pdf/${fileId}.pdf`)).toBe(true)
    const left = await testDb().select({ id: files.id }).from(files)
    expect(left).toEqual([{ id: fileId }])
  })

  it("accepts PDFs only", async () => {
    await signedInAdmin("ins_ipmr")
    const res = await handleFileUpload(
      new Request(
        "http://localhost:3000/api/files/thesis-pdf?researchId=res_bare&name=x.png",
        {
          method: "POST",
          body: new Uint8Array([
            0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
          ]),
          headers: { origin: "http://localhost:3000" },
        }
      ),
      "thesis-pdf"
    )
    expect(res.status).toBe(400)
    expect(await res.json()).toMatchObject({ message: "Upload a PDF file." })
  })
})
