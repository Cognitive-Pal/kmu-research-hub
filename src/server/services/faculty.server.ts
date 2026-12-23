import { normaliseCnic, normaliseMobile } from "@/domain/students"
import { AppError, pgCode, pgConstraint } from "@/lib/app-error"
import { isOpen } from "@/domain/institute-choice"
import { writeAudit } from "../repos/audit.server"
import { getInstitute } from "../repos/institutes.server"
import { addMembership, cnicTaken, insertProfile } from "../repos/people.server"
import { insertSupervisor } from "../repos/staff.server"
import { verifyHuman } from "../turnstile.server"
import type { Deps } from "../deps.server"
import type { FacultyRegisterInput } from "@/domain/faculty"

const PICK_INSTITUTE = "Choose your institute from the list."
const CNIC_TAKEN =
  "This CNIC is already registered. Sign in to that account, or contact your institute admin."
const EMAIL_TAKEN = "An account with this email already exists."

/**
 * Creates a faculty account that is active at once and signs the person in (spec D2).
 * Their institute admin can deactivate it later. No email is sent.
 */
export async function registerFacultyAccount(
  deps: Deps,
  input: FacultyRegisterInput,
  ip: string | null
): Promise<{ userId: string }> {
  await verifyHuman(deps, input.turnstileToken, ip)
  const cnic = normaliseCnic(input.cnic)!
  const mobile = normaliseMobile(input.mobile)!
  // Checked before the auth user exists, so a refused form leaves nothing behind.
  const inst = await getInstitute(deps.db, input.instituteId)
  // Faculty may join an institute while it sets up, so students find supervisors on day one.
  if (!inst || !isOpen(inst.stage))
    throw new AppError("VALIDATION", PICK_INSTITUTE, {
      instituteId: PICK_INSTITUTE,
    })
  if (await cnicTaken(deps.db, cnic, ""))
    throw new AppError("CONFLICT", CNIC_TAKEN, { cnic: CNIC_TAKEN })

  let userId: string
  try {
    ;({ userId } = await deps.ports.auth.signUp(
      input.fullName,
      input.email,
      input.password
    ))
  } catch (error) {
    if (error instanceof AppError && error.code === "CONFLICT")
      throw new AppError("CONFLICT", `${EMAIL_TAKEN} Sign in instead.`, {
        email: EMAIL_TAKEN,
      })
    throw error
  }
  try {
    await deps.db.transaction(async (tx) => {
      await insertProfile(tx, {
        id: userId,
        fullName: input.fullName,
        email: input.email,
        mobile,
        cnic,
        addedVia: "self",
      })
      await addMembership(tx, {
        userId,
        role: "supervisor",
        instituteId: inst.id,
      })
      await insertSupervisor(tx, {
        userId,
        instituteId: inst.id,
        designation: input.designation,
      })
      await writeAudit(tx, {
        actorId: userId,
        action: "supervisor.registered",
        subjectType: "profile",
        subjectId: userId,
        instituteId: inst.id,
      })
    })
  } catch (error) {
    // Two people saving the same CNIC at once: the unique index decides.
    if (pgCode(error) === "23505" && pgConstraint(error) === "profiles_cnic_uq")
      throw new AppError("CONFLICT", CNIC_TAKEN, { cnic: CNIC_TAKEN })
    throw error
  }
  return { userId }
}
