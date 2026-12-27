import { eq, inArray, isNull } from "drizzle-orm"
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
import {
  archiveImports,
  files,
  jobsOutbox,
  profiles,
  research,
  students,
} from "@/server/db/schema.server"
import { drainPendingJobs } from "@/server/jobs/jobs.server"
import "@/server/jobs/archive.jobs.server"
import {
  addArchiveBatch,
  archiveImportsOf,
  attachArchivePdfs,
  finishArchiveImport,
  myPastTheses,
  startArchiveImport,
  undoArchiveImport,
} from "@/server/services/archive.server"
import { runCheck } from "@/server/services/check.server"
import type { NumberedArchiveRow } from "@/domain/archive"

afterAll(closeTestDb)
beforeEach(async () => {
  await resetTestDb([
    "audit_log",
    "jobs_outbox",
    "similarity_checks",
    "archive_imports",
    "research",
    "files",
    "students",
    "supervisors",
    "memberships",
    "profiles",
    "programs",
    "institutes",
  ])
  const db = testDb()
  await seedInstitute(db)
  await seedInstitute(db, { id: "ins_pic", code: "PIC" })
  await seedInstituteAdmin(db, "usr_admin")
  await seedInstituteAdmin(db, "usr_pic_admin", { instituteId: "ins_pic" })
  await seedStudent(db, "usr_ayesha")
  await seedSupervisor(db, "usr_farah")
})

const admin = viewerFor("usr_admin", [
  { role: "institute_admin", instituteId: "ins_ipmr" },
])
const picAdmin = viewerFor("usr_pic_admin", [
  { role: "institute_admin", instituteId: "ins_pic" },
])
const ayesha = viewerFor("usr_ayesha", [
  { role: "student", instituteId: "ins_ipmr" },
])

const rowsOf = (n: number, from = 0): Array<NumberedArchiveRow> =>
  Array.from({ length: n }, (_, i) => ({
    row: i + 2,
    title: `Archive thesis number ${from + i} on shoulder rehabilitation`,
    year: 2015,
    keywords: ["shoulder"],
    studentCnics: [],
    studentRegNos: ["2015/KMU/IPMR/DPT/1"],
    supervisorCnics: [],
    program: "dpt",
  }))

async function importRows(
  rows: Array<NumberedArchiveRow>,
  deps = testDeps().deps
): Promise<string> {
  const { importId } = await startArchiveImport(deps, admin, {
    instituteId: "ins_ipmr",
    fileName: "ipmr-2015.xlsx",
    rowCount: rows.length,
  })
  for (let i = 0; i < rows.length; i += 200)
    await addArchiveBatch(deps, admin, {
      importId,
      rows: rows.slice(i, i + 200),
      offset: i,
    })
  await finishArchiveImport(deps, admin, importId)
  return importId
}

const importedRows = (importId: string) =>
  testDb().select().from(research).where(eq(research.importId, importId))

describe("archive import", () => {
  it("imports 450 rows in three batches, embeds them through three jobs and maps the program", async () => {
    const t = testDeps()
    const importId = await importRows(rowsOf(450), t.deps)

    const rows = await importedRows(importId)
    expect(rows).toHaveLength(450)
    expect(rows[0]).toMatchObject({
      source: "archive",
      stage: "completed",
      programId: "prg_dpt",
      programLabel: null,
      year: 2015,
    })
    const jobs = await testDb()
      .select()
      .from(jobsOutbox)
      .where(eq(jobsOutbox.kind, "archive_embed_batch"))
    expect(jobs).toHaveLength(3)

    await drainPendingJobs(testDb(), t.deps.ports, {
      olderThanMs: 0,
      limit: 10,
    })
    const missing = await testDb()
      .select({ id: research.id })
      .from(research)
      .where(isNull(research.embedding))
    expect(missing).toEqual([])

    const [imp] = await archiveImportsOf(t.deps, admin, "ins_ipmr")
    expect(imp).toMatchObject({
      status: "done",
      rowCount: 450,
      importedCount: 450,
      skipped: [],
    })
    expect(imp!.undoUntil!.getTime() - imp!.finishedAt!.getTime()).toBe(
      86_400_000
    )
  })

  it("keeps an unknown program as written and skips titles already in Research Hub", async () => {
    const t = testDeps()
    await importRows(rowsOf(1), t.deps)
    const { importId } = await startArchiveImport(t.deps, admin, {
      instituteId: "ins_ipmr",
      fileName: "again.xlsx",
      rowCount: 2,
    })
    const result = await addArchiveBatch(t.deps, admin, {
      importId,
      rows: [
        {
          ...rowsOf(1)[0]!,
          row: 5,
          studentRegNos: [],
          studentNames: "Ali, 2015/KMU/IPMR/DPT/1",
          title: "Archive Thesis Number 0 on Shoulder Rehabilitation.",
        },
        { ...rowsOf(1, 7)[0]!, program: "MS Physio", pdfFileName: "t7.pdf" },
      ],
      offset: 0,
    })
    expect(result).toEqual({
      imported: 1,
      skipped: [
        {
          row: 5,
          reason:
            "Already in Research Hub. Its CNICs and registration numbers were updated",
        },
      ],
    })
    const [row] = await importedRows(importId)
    expect(row).toMatchObject({ programId: null, programLabel: "MS Physio" })

    expect(await attachArchivePdfs(t.deps, admin, { importId })).toEqual([
      { researchId: row!.id, pdfFileName: "t7.pdf" },
    ])
  })

  it("leaves out a title repeated inside the file, naming why", async () => {
    const t = testDeps()
    const { importId } = await startArchiveImport(t.deps, admin, {
      instituteId: "ins_ipmr",
      fileName: "dupes.xlsx",
      rowCount: 3,
    })
    const [a] = rowsOf(1)
    await addArchiveBatch(t.deps, admin, {
      importId,
      offset: 0,
      rows: [a!, { ...a!, row: 3 }],
    })
    const second = await addArchiveBatch(t.deps, admin, {
      importId,
      offset: 2,
      rows: [{ ...a!, row: 4 }],
    })
    const reason = "Same title as an earlier row in this file"
    expect(second.skipped).toEqual([{ row: 4, reason }])
    const [imp] = await archiveImportsOf(t.deps, admin, "ins_ipmr")
    expect(imp!.skipped).toEqual([
      { row: 3, reason },
      { row: 4, reason },
    ])
  })

  it("leaves out rows whose Institute is another institute", async () => {
    const t = testDeps()
    const { importId } = await startArchiveImport(t.deps, admin, {
      instituteId: "ins_ipmr",
      fileName: "mixed.xlsx",
      rowCount: 3,
    })
    const [a, b, c] = rowsOf(3)
    const result = await addArchiveBatch(t.deps, admin, {
      importId,
      offset: 0,
      rows: [
        { ...a!, institute: "IPMR, Peshawar" },
        { ...b!, institute: "PIC" },
        c!,
      ],
    })
    expect(result).toEqual({
      imported: 2,
      skipped: [{ row: 3, reason: "Names another institute: PIC" }],
    })
  })

  it("leaves out a thesis with no CNIC or registration number of any author", async () => {
    const t = testDeps()
    const { importId } = await startArchiveImport(t.deps, admin, {
      instituteId: "ins_ipmr",
      fileName: "no-numbers.xlsx",
      rowCount: 2,
    })
    const [a, b] = rowsOf(2)
    const result = await addArchiveBatch(t.deps, admin, {
      importId,
      offset: 0,
      rows: [{ ...a!, studentNames: "Ali; Sara", studentRegNos: [] }, b!],
    })
    expect(result).toEqual({
      imported: 1,
      skipped: [
        { row: 2, reason: "No CNIC or registration number for any author" },
      ],
    })
  })

  it("refuses a batch that does not continue where the import stopped", async () => {
    const t = testDeps()
    const { importId } = await startArchiveImport(t.deps, admin, {
      instituteId: "ins_ipmr",
      fileName: "x.xlsx",
      rowCount: 400,
    })
    await addArchiveBatch(t.deps, admin, {
      importId,
      rows: rowsOf(200),
      offset: 0,
    })
    await expect(
      addArchiveBatch(t.deps, admin, {
        importId,
        rows: rowsOf(200),
        offset: 0,
      })
    ).rejects.toMatchObject({ code: "CONFLICT" })
    expect(await importedRows(importId)).toHaveLength(200)
  })

  it("undo within 24 hours deletes the import's rows and PDFs, and nothing else", async () => {
    const t = testDeps()
    const keep = await importRows(rowsOf(2, 100), t.deps)
    const importId = await importRows(rowsOf(3), t.deps)
    const [first] = await importedRows(importId)
    await testDb().insert(files).values({
      id: "fil_pdf",
      kind: "thesis_pdf",
      objectKey: "thesis_pdf/fil_pdf.pdf",
      fileName: "a.pdf",
      contentType: "application/pdf",
      sizeBytes: 10,
      sha256: "x",
      instituteId: "ins_ipmr",
      createdAt: new Date(),
    })
    await t.storage.put(
      "thesis_pdf/fil_pdf.pdf",
      new Uint8Array([1]),
      "application/pdf"
    )
    await testDb()
      .update(research)
      .set({ pdfFileId: "fil_pdf" })
      .where(eq(research.id, first!.id))

    await undoArchiveImport(t.deps, admin, importId)

    expect(await importedRows(importId)).toEqual([])
    expect(await importedRows(keep)).toHaveLength(2)
    expect(
      await testDb()
        .select()
        .from(files)
        .where(inArray(files.id, ["fil_pdf"]))
    ).toEqual([])
    expect(await t.storage.get("thesis_pdf/fil_pdf.pdf")).toBeNull()
    const [imp] = await testDb()
      .select()
      .from(archiveImports)
      .where(eq(archiveImports.id, importId))
    expect(imp).toMatchObject({ status: "undone", undoneBy: "usr_admin" })
  })

  it("refuses undo after 24 hours", async () => {
    const importId = await importRows(rowsOf(1))
    const later = testDeps({
      now: () => new Date(Date.now() + 25 * 3_600_000),
    })
    await expect(
      undoArchiveImport(later.deps, admin, importId)
    ).rejects.toMatchObject({
      code: "VALIDATION",
      message:
        "This import can no longer be undone. Hide single records instead.",
    })
  })

  it("refuses another institute's admin at every step", async () => {
    const { deps } = testDeps()
    await expect(
      startArchiveImport(deps, picAdmin, {
        instituteId: "ins_ipmr",
        fileName: "x.xlsx",
        rowCount: 1,
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
    const importId = await importRows(rowsOf(1), deps)
    const refused = { code: "FORBIDDEN" }
    await expect(
      addArchiveBatch(deps, picAdmin, {
        importId,
        rows: rowsOf(1),
        offset: 1,
      })
    ).rejects.toMatchObject(refused)
    await expect(
      finishArchiveImport(deps, picAdmin, importId)
    ).rejects.toMatchObject(refused)
    await expect(
      undoArchiveImport(deps, picAdmin, importId)
    ).rejects.toMatchObject(refused)
    await expect(
      attachArchivePdfs(deps, picAdmin, { importId })
    ).rejects.toMatchObject(refused)
    await expect(
      archiveImportsOf(deps, picAdmin, "ins_ipmr")
    ).rejects.toMatchObject(refused)
  })

  it("lets the title check find an imported title", async () => {
    const t = testDeps()
    await importRows(
      [
        {
          title:
            "Reliability of the Urdu version of the Oswestry Disability Index",
          row: 2,
          year: 2018,
          keywords: ["oswestry", "urdu"],
          studentCnics: [],
          studentRegNos: ["2015/KMU/IPMR/DPT/1"],
          supervisorCnics: [],
        },
      ],
      t.deps
    )
    await drainPendingJobs(testDb(), t.deps.ports, {
      olderThanMs: 0,
      limit: 10,
    })
    const check = await runCheck(t.deps, ayesha, {
      researchId: null,
      title: "Reliability of the Urdu version of the Oswestry Disability Index",
      keywords: ["oswestry", "urdu"],
    })
    expect(check.matches[0]).toMatchObject({
      title: "Reliability of the Urdu version of the Oswestry Disability Index",
    })
    expect(check.band).toBe("blocked")
  })
})

describe("past theses by CNIC", () => {
  const AYESHA = "1730100000011"
  const FARAH = "1730100000022"
  const farah = viewerFor("usr_farah", [
    { role: "supervisor", instituteId: "ins_ipmr" },
  ])
  const setCnic = (id: string, cnic: string) =>
    testDb().update(profiles).set({ cnic }).where(eq(profiles.id, id))
  const thesis = (over: Partial<NumberedArchiveRow> = {}) => ({
    ...rowsOf(1)[0]!,
    studentNames: "Ayesha Khan, 17301-0000001-1; Sara",
    supervisorName: "Dr. Farah",
    supervisorCnics: [FARAH],
    ...over,
  })

  it("shows a thesis to its student and supervisor, and to nobody else", async () => {
    const { deps } = testDeps()
    const importId = await importRows([thesis(), ...rowsOf(1, 5)], deps)
    expect(await myPastTheses(deps, ayesha)).toEqual([])

    await setCnic("usr_ayesha", AYESHA)
    await setCnic("usr_farah", FARAH)
    const mine = await myPastTheses(deps, ayesha)
    expect(mine).toHaveLength(1)
    expect(mine[0]).toMatchObject({
      students: "Ayesha Khan; Sara",
      asStudent: true,
      instituteCode: "IPMR",
    })
    // No CNIC goes to the browser, not even inside a name.
    expect(JSON.stringify(mine)).not.toMatch(/17301/)
    expect(await myPastTheses(deps, farah)).toMatchObject([
      { asStudent: false },
    ])
    await setCnic("usr_ayesha", "1730100000099")
    expect(await myPastTheses(deps, ayesha)).toEqual([])
    await expect(myPastTheses(deps, admin)).rejects.toMatchObject({
      code: "FORBIDDEN",
    })

    await undoArchiveImport(deps, admin, importId)
    expect(await myPastTheses(deps, farah)).toEqual([])
  })

  it("adds CNICs when the same file is imported again, only within the institute", async () => {
    const { deps } = testDeps()
    await setCnic("usr_farah", FARAH)
    await importRows([thesis({ supervisorCnics: [] })], deps)
    expect(await myPastTheses(deps, farah)).toEqual([])
    const again = await importRows([thesis()], deps)
    const imp = (await archiveImportsOf(deps, admin, "ins_ipmr")).find(
      (i) => i.id === again
    )
    expect(imp).toMatchObject({
      importedCount: 0,
      skipped: [
        {
          row: 2,
          reason:
            "Already in Research Hub. Its CNICs and registration numbers were updated",
        },
      ],
    })
    expect(await myPastTheses(deps, farah)).toHaveLength(1)
  })

  it("shows a thesis to every author by registration number, with all the names, within their institute", async () => {
    const { deps } = testDeps()
    const setRegNo = (registrationNo: string) =>
      testDb()
        .update(students)
        .set({ registrationNo })
        .where(eq(students.userId, "usr_ayesha"))
    await importRows(
      [
        thesis({
          studentNames:
            "Ayesha Khan, 2020/KMU/IPMR/P&O/05; Sara\nRegistration: 2020/KMU/IPMR/PO/16",
        }),
      ],
      deps
    )
    expect(await myPastTheses(deps, ayesha)).toEqual([])
    for (const regNo of ["2020/KMU/IPMR/PO/5", "2020/KMU/IPMR/P&O/16"]) {
      await setRegNo(regNo)
      const mine = await myPastTheses(deps, ayesha)
      expect(mine).toMatchObject([
        { students: "Ayesha Khan; Sara", asStudent: true },
      ])
      expect(JSON.stringify(mine)).not.toMatch(/2020\/KMU/)
    }
    await testDb()
      .update(students)
      .set({ instituteId: "ins_pic", programId: null })
      .where(eq(students.userId, "usr_ayesha"))
    expect(await myPastTheses(deps, ayesha)).toEqual([])
  })
})
