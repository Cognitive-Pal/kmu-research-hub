import { requireRole } from "@/domain/authz"
import { karachiYear } from "@/domain/dates"
import { newId } from "@/domain/ids"
import { formatRequestRef } from "@/domain/institutes"
import { formatMobile, normaliseMobile } from "@/domain/students"
import { AppError, pgCode } from "@/lib/app-error"
import { hashToken, randomToken } from "../crypto/tokens.server"
import { appEnv } from "../env.server"
import { enqueueJob } from "../jobs/jobs.server"
import {
  requestChangesAsked,
  requestDeclined,
  requestReceived,
} from "../mail/templates.server"
import { writeAudit } from "../repos/audit.server"
import { nextCounter } from "../repos/counters.server"
import { claimLetter, getFile } from "../repos/files.server"
import {
  codeTaken,
  insertInstitute,
  insertPrograms,
  instituteByRef,
  nameTaken,
  updateInstitute,
} from "../repos/institutes.server"
import { profileIdByEmail } from "../repos/people.server"
import {
  FOCAL_HAS_ACCOUNT,
  checkCodeAndFocal,
  codeUsed,
  instituteOrThrow,
} from "./institutes.server"
import { inviteAccount } from "./staff.server"
import type { Tx } from "../db/client.server"
import type { Deps } from "../deps.server"
import type { InstituteRow } from "../repos/institutes.server"
import type { Viewer } from "@/domain/authz"
import type {
  InstituteRequestDetails,
  InstituteRequestInput,
} from "@/domain/institutes"

const CHECK_FAILED = "Please complete the check and try again."
const LETTER_AGAIN = "Attach the authorisation letter again."
const LINK_GONE =
  "This link has expired or was already used. Ask KMU for a new one."

async function verifyHuman(deps: Deps, token: string, ip: string | null) {
  if (!(await deps.ports.turnstile.verify(token, ip)))
    throw new AppError("VALIDATION", CHECK_FAILED, { _: CHECK_FAILED })
}

/** The request form's fields as stored on the institute row. */
function columnsFrom(input: InstituteRequestInput) {
  const details: InstituteRequestDetails = {
    affiliationNumber:
      input.status === "affiliated" ? input.affiliationNumber : undefined,
    head: input.head,
    focal: {
      ...input.focal,
      email: input.focal.email.trim().toLowerCase(),
      mobile: normaliseMobile(input.focal.mobile)!,
    },
    programs: input.programs,
    letterFileId: input.letterFileId,
  }
  return {
    name: input.name,
    code: input.code,
    status: input.status,
    city: input.city,
    details,
  }
}

async function attachLetter(tx: Tx, fileId: string, instituteId: string) {
  if (!(await claimLetter(tx, fileId, instituteId)))
    throw new AppError("VALIDATION", LETTER_AGAIN, {
      letterFileId: LETTER_AGAIN,
    })
}

/** A unique-index clash means someone took the code a moment earlier. */
function codeClash(error: unknown, code: string): never {
  if (pgCode(error) === "23505")
    throw new AppError("CONFLICT", codeUsed(code), { code: codeUsed(code) })
  throw error
}

/** Public: an institute asks to join. Stored as an institute in `requested` with a reference. */
export async function submitInstituteRequest(
  deps: Deps,
  input: InstituteRequestInput,
  ip: string | null
): Promise<{ ref: string }> {
  await verifyHuman(deps, input.turnstileToken, ip)
  await checkCodeAndFocal(deps, input.code, input.focal.email)
  const id = newId("ins")
  const c = columnsFrom(input)
  try {
    return await deps.db.transaction(async (tx) => {
      const year = karachiYear(new Date())
      const ref = formatRequestRef(year, await nextCounter(tx, `REQ:${year}`))
      await insertInstitute(tx, {
        id,
        name: c.name,
        code: c.code,
        status: c.status,
        city: c.city,
        stage: "requested",
        request: c.details,
        requestRef: ref,
      })
      await attachLetter(tx, input.letterFileId, id)
      await enqueueJob(tx, "email", {
        to: c.details.focal!.email,
        ...requestReceived({
          name: input.focal.name,
          instituteName: input.name,
          ref,
        }),
      })
      await writeAudit(tx, {
        actorId: null,
        action: "institute.requested",
        subjectType: "institute",
        subjectId: id,
        instituteId: id,
        data: { ref },
      })
      return { ref }
    })
  } catch (error) {
    codeClash(error, input.code)
  }
}

/** The open request behind a change link, or NOT_FOUND. */
async function requestByLink(deps: Deps, ref: string, token: string) {
  const inst = await instituteByRef(deps.db, ref)
  const hash = await hashToken(token, appEnv().TOKEN_PEPPER)
  if (inst?.stage !== "requested" || inst.request?.changeTokenHash !== hash)
    throw new AppError("NOT_FOUND", LINK_GONE)
  return inst as InstituteRow & { request: InstituteRequestDetails }
}

/** Public, with the link from the "changes" email: the request as sent, to prefill the form. */
export async function requestForChanges(
  deps: Deps,
  ref: string,
  token: string
) {
  const inst = await requestByLink(deps, ref, token)
  const d = inst.request
  const letter = d.letterFileId
    ? await getFile(deps.db, d.letterFileId)
    : undefined
  return {
    note: d.reviewNote ?? "",
    letterName: letter?.fileName ?? null,
    input: {
      name: inst.name,
      code: inst.code,
      status: inst.status,
      city: inst.city,
      affiliationNumber: d.affiliationNumber,
      head: d.head!,
      focal: { ...d.focal!, mobile: formatMobile(d.focal!.mobile) },
      programs: d.programs ?? [],
      letterFileId: d.letterFileId ?? "",
    },
  }
}

/** Public: the corrected request. The link works once. */
export async function resubmitInstituteRequest(
  deps: Deps,
  v: { ref: string; token: string; request: InstituteRequestInput },
  ip: string | null
): Promise<{ ref: string }> {
  const input = v.request
  await verifyHuman(deps, input.turnstileToken, ip)
  const inst = await requestByLink(deps, v.ref, v.token)
  if (input.code !== inst.code)
    await checkCodeAndFocal(deps, input.code, input.focal.email, inst.id)
  else if (await profileIdByEmail(deps.db, input.focal.email))
    throw new AppError("CONFLICT", FOCAL_HAS_ACCOUNT, {
      "focal.email": FOCAL_HAS_ACCOUNT,
    })
  const c = columnsFrom(input)
  try {
    await deps.db.transaction(async (tx) => {
      if (input.letterFileId !== inst.request.letterFileId)
        await attachLetter(tx, input.letterFileId, inst.id)
      await updateInstitute(tx, inst.id, {
        name: c.name,
        code: c.code,
        status: c.status,
        city: c.city,
        request: {
          ...c.details,
          reviewNote: inst.request.reviewNote,
          changeTokenHash: null,
        },
      })
      await writeAudit(tx, {
        actorId: null,
        action: "institute.resubmitted",
        subjectType: "institute",
        subjectId: inst.id,
        instituteId: inst.id,
      })
    })
  } catch (error) {
    codeClash(error, input.code)
  }
  return { ref: v.ref }
}

export type RequestCheck = {
  key:
    | "code_free"
    | "name_unique"
    | "letter_attached"
    | "affiliation_format"
    | "focal_email_free"
  ok: boolean
  note: string
}

/** Automatic checks shown to the reviewer. A failed check needs a person to look, it does not block. */
export async function requestChecks(
  deps: Deps,
  viewer: Viewer,
  id: string
): Promise<Array<RequestCheck>> {
  requireRole(viewer, "kmu_admin")
  const inst = await instituteOrThrow(deps, id)
  const d = inst.request ?? {}
  const [codeUsedElsewhere, nameUsed, letter, focalTaken] = await Promise.all([
    codeTaken(deps.db, inst.code, inst.id),
    nameTaken(deps.db, inst.name, inst.id),
    d.letterFileId ? getFile(deps.db, d.letterFileId) : undefined,
    d.focal ? profileIdByEmail(deps.db, d.focal.email) : undefined,
  ])
  const affiliation = d.affiliationNumber ?? ""
  return [
    {
      key: "code_free",
      ok: !codeUsedElsewhere,
      note: codeUsedElsewhere
        ? `Another institute uses ${inst.code}.`
        : `No other institute uses ${inst.code}.`,
    },
    {
      key: "name_unique",
      ok: !nameUsed,
      note: nameUsed
        ? "Another institute has the same name. Check it is not a duplicate."
        : "No other institute has this name.",
    },
    {
      key: "letter_attached",
      ok: letter?.usedBy === inst.id,
      note:
        letter?.usedBy === inst.id
          ? "PDF attached. Check it is signed by the head."
          : "No letter attached.",
    },
    // There is no list of affiliation numbers to match, so a person confirms it.
    {
      key: "affiliation_format",
      ok: inst.status === "constituent",
      note:
        inst.status === "constituent"
          ? "Not needed for a constituent institute."
          : `Confirm ${affiliation || "the number"} in KMU's affiliation records.`,
    },
    {
      key: "focal_email_free",
      ok: !focalTaken,
      note: focalTaken
        ? "The focal person's email already has an account."
        : "The focal person's email has no account yet.",
    },
  ]
}

/** Everything the reviewer sees: the request, the checks and a 5-minute link to the letter. */
export async function requestDetails(deps: Deps, viewer: Viewer, id: string) {
  const checks = await requestChecks(deps, viewer, id)
  const inst = await instituteOrThrow(deps, id)
  const { changeTokenHash: _hidden, ...d } = inst.request ?? {}
  const letter = d.letterFileId
    ? await getFile(deps.db, d.letterFileId)
    : undefined
  const letterUrl = letter
    ? await deps.ports.storage.presignGet(letter.objectKey, {
        expiresIn: 300,
        fileName: letter.fileName,
      })
    : null
  return {
    institute: {
      id: inst.id,
      name: inst.name,
      code: d.declinedCode ?? inst.code,
      status: inst.status,
      city: inst.city,
      stage: inst.stage,
      requestRef: inst.requestRef,
      createdAt: inst.createdAt,
    },
    request: d,
    awaitingChanges: Boolean(_hidden),
    checks,
    letter: letter ? { name: letter.fileName, url: letterUrl } : null,
  }
}

const NOTE_NEEDED = "Write a note for the institute."

/** KMU decides: approve (setup starts, focal person invited), ask for changes, or decline. */
export async function reviewRequest(
  deps: Deps,
  viewer: Viewer,
  v: { id: string; decision: "approve" | "changes" | "decline"; note?: string }
): Promise<void> {
  requireRole(viewer, "kmu_admin")
  const inst = await instituteOrThrow(deps, v.id)
  if (inst.stage !== "requested")
    throw new AppError("CONFLICT", "This request has already been decided.")
  const note = v.note?.trim() ?? ""
  if (v.decision !== "approve" && !note)
    throw new AppError("VALIDATION", NOTE_NEEDED, { note: NOTE_NEEDED })
  const d = inst.request ?? {}
  const focal = d.focal!
  const audit = (tx: Tx, action: string) =>
    writeAudit(tx, {
      actorId: viewer.userId,
      action,
      subjectType: "institute",
      subjectId: inst.id,
      instituteId: inst.id,
      data: note ? { note } : undefined,
    })

  if (v.decision === "approve") {
    if (await profileIdByEmail(deps.db, focal.email))
      throw new AppError("CONFLICT", FOCAL_HAS_ACCOUNT)
    await deps.db.transaction(async (tx) => {
      await updateInstitute(tx, inst.id, {
        stage: "setting_up",
        request: { ...d, changeTokenHash: null, reviewNote: note || null },
      })
      await insertPrograms(tx, inst.id, d.programs ?? [])
      await audit(tx, "institute.approved")
    })
    await inviteAccount(deps, viewer, {
      purpose: "institute_admin",
      instituteId: inst.id,
      fullName: focal.name,
      email: focal.email,
    })
    return
  }

  if (v.decision === "changes") {
    const env = appEnv()
    const token = randomToken()
    const changeTokenHash = await hashToken(token, env.TOKEN_PEPPER)
    const link = `${env.APP_ORIGIN}/institutes/request/${inst.requestRef}?token=${token}`
    await deps.db.transaction(async (tx) => {
      await updateInstitute(tx, inst.id, {
        request: { ...d, changeTokenHash, reviewNote: note },
      })
      await enqueueJob(tx, "email", {
        to: focal.email,
        ...requestChangesAsked({
          name: focal.name,
          ref: inst.requestRef!,
          note,
          link,
        }),
      })
      await audit(tx, "institute.changes_requested")
    })
    return
  }

  // Decline: the row keeps a suffixed code so the unique index frees the real one.
  await deps.db.transaction(async (tx) => {
    const n = await nextCounter(tx, `DECLINED:${inst.code}`)
    await updateInstitute(tx, inst.id, {
      stage: "declined",
      code: `${inst.code}-DECLINED-${n}`,
      request: {
        ...d,
        declinedCode: inst.code,
        changeTokenHash: null,
        reviewNote: note,
      },
    })
    await enqueueJob(tx, "email", {
      to: focal.email,
      ...requestDeclined({
        name: focal.name,
        instituteName: inst.name,
        ref: inst.requestRef!,
        note,
      }),
    })
    await audit(tx, "institute.declined")
  })
}
