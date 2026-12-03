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
import { files, memberships, profiles } from "@/server/db/schema.server"
import { setTestPorts } from "@/server/ports.server"
import { handleFileUpload } from "@/server/services/upload-route.server"
import { receiveUpload } from "@/server/services/uploads.server"
import { testDeps, testPorts } from "@/server/__tests__/helpers"
import type { UploadOptions } from "@/server/services/uploads.server"

vi.mock("@/server/db/client.server", async (orig) => ({
  ...(await orig<object>()),
  getDb: () => testDb(),
}))

afterAll(closeTestDb)
beforeEach(() => resetTestDb(["files", "memberships", "profiles"]))
afterEach(() => setTestPorts(undefined))

const png = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3,
])
const req = (
  bytes: Uint8Array<ArrayBuffer>,
  headers: Record<string, string> = {}
) =>
  new Request("http://localhost:3000/api/files/student-card?name=card.png", {
    method: "POST",
    body: bytes,
    headers,
  })
const opts: UploadOptions = {
  kind: "student_card",
  maxBytes: 5 * 1024 * 1024,
  allowed: ["image/png", "image/jpeg", "application/pdf"],
  instituteId: "ins_ipmr",
  uploadedBy: "usr_1",
  fileName: "card.png",
}

describe("receiveUpload", () => {
  it("stores an allowed file and records it", async () => {
    const t = testDeps()
    const { fileId } = await receiveUpload(t.deps, req(png), opts)
    const [row] = await testDb().select().from(files)
    expect(row).toMatchObject({
      id: fileId,
      kind: "student_card",
      contentType: "image/png",
      sizeBytes: png.length,
      uploadedBy: "usr_1",
    })
    expect(row!.objectKey).toBe(`student_card/${fileId}.png`)
    expect(row!.sha256).toMatch(/^[0-9a-f]{64}$/)
    expect(t.storage.objects.has(row!.objectKey)).toBe(true)
  })

  it("rejects a file whose bytes are not an allowed type", async () => {
    await expect(
      receiveUpload(
        testDeps().deps,
        req(new TextEncoder().encode("MZ executable")),
        opts
      )
    ).rejects.toMatchObject({ code: "VALIDATION" })
  })

  it("rejects a file over the limit without storing it", async () => {
    const t = testDeps()
    await expect(
      receiveUpload(t.deps, req(png), { ...opts, maxBytes: 4 })
    ).rejects.toMatchObject({
      code: "VALIDATION",
      message: expect.stringContaining("too big"),
    })
    expect(t.storage.objects.size).toBe(0)
    expect(await testDb().select().from(files)).toEqual([])
  })
})

describe("handleFileUpload", () => {
  const sameOrigin = { origin: "http://localhost:3000" }

  async function signedInStudent() {
    const t = testPorts()
    const { userId } = await t.auth.port.signUp(
      "Ayesha Khan",
      "ayesha@example.com",
      "hamstring-season-41"
    )
    await testDb().insert(profiles).values({
      id: userId,
      fullName: "Ayesha Khan",
      email: "ayesha@example.com",
      addedVia: "self",
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    await testDb().insert(memberships).values({
      id: "mem_1",
      userId,
      role: "student",
      instituteId: null,
      status: "active",
      createdAt: new Date(),
    })
    return { ...t, userId }
  }

  it("refuses a request from another site", async () => {
    await signedInStudent()
    const res = await handleFileUpload(
      req(png, { origin: "https://evil.example" }),
      "student-card"
    )
    expect(res.status).toBe(403)
  })

  it("refuses a signed-out visitor", async () => {
    testPorts()
    const res = await handleFileUpload(req(png, sameOrigin), "student-card")
    expect(res.status).toBe(401)
  })

  it("refuses an unknown kind", async () => {
    await signedInStudent()
    const res = await handleFileUpload(req(png, sameOrigin), "thesis")
    expect(res.status).toBe(404)
  })

  it("stores a student's card photo under their name", async () => {
    const t = await signedInStudent()
    const res = await handleFileUpload(req(png, sameOrigin), "student-card")
    expect(res.status).toBe(200)
    const { fileId } = await res.json<{ fileId: string }>()
    const [row] = await testDb().select().from(files)
    expect(row).toMatchObject({
      id: fileId,
      fileName: "card.png",
      uploadedBy: t.userId,
    })
  })

  it("answers a bad file with its plain message", async () => {
    await signedInStudent()
    const res = await handleFileUpload(
      req(new TextEncoder().encode("not an image"), sameOrigin),
      "student-card"
    )
    expect(res.status).toBe(400)
    expect(await res.json()).toMatchObject({
      code: "VALIDATION",
      message: "Upload a PDF, JPG or PNG file.",
    })
  })

  it("takes a public authorisation letter only with a passed Turnstile check", async () => {
    testPorts({ turnstile: { verify: async (token) => token === "ok" } })
    const pdf = new TextEncoder().encode("%PDF-1.7 letter")
    const letter = (headers: Record<string, string>) =>
      new Request(
        "http://localhost:3000/api/files/authorisation-letter?name=letter.pdf",
        { method: "POST", body: pdf, headers: { ...sameOrigin, ...headers } }
      )
    const refused = await handleFileUpload(letter({}), "authorisation-letter")
    expect(refused.status).toBe(400)
    const res = await handleFileUpload(
      letter({ "x-turnstile-token": "ok" }),
      "authorisation-letter"
    )
    expect(res.status).toBe(200)
    const [row] = await testDb().select().from(files)
    expect(row).toMatchObject({
      kind: "authorisation_letter",
      uploadedBy: null,
      usedBy: null,
    })
  })
})
