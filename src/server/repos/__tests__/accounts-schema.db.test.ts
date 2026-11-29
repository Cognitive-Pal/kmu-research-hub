import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { institutes, profiles, students } from "@/server/db/schema.server"
import { getMustChangePassword } from "@/server/repos/people.server"

afterAll(closeTestDb)
beforeEach(() =>
  resetTestDb([
    "students",
    "supervisors",
    "invitations",
    "memberships",
    "profiles",
    "programs",
    "institutes",
  ])
)
const at = () => new Date()

async function seed() {
  await testDb().insert(institutes).values({
    id: "ins_ipmr",
    name: "IPMR",
    code: "IPMR",
    status: "constituent",
    city: "Peshawar",
    stage: "live",
    createdAt: at(),
    updatedAt: at(),
  })
  for (const id of ["usr_a", "usr_b"])
    await testDb()
      .insert(profiles)
      .values({
        id,
        fullName: id,
        email: `${id}@example.com`,
        addedVia: "self",
        createdAt: at(),
        updatedAt: at(),
      })
}

describe("accounts schema", () => {
  it("allows one account per enrollment number per institute", async () => {
    await seed()
    const s = (userId: string, enrollmentNo: string) => ({
      userId,
      instituteId: "ins_ipmr",
      enrollmentNo,
      registrationNo: "KMU/2021/04718",
      semester: 9,
      createdAt: at(),
      updatedAt: at(),
    })
    await testDb().insert(students).values(s("usr_a", "21-IPMR-0147"))
    await expect(
      testDb().insert(students).values(s("usr_b", "21-IPMR-0147"))
    ).rejects.toThrow()
    await testDb().insert(students).values(s("usr_b", "21-IPMR-0150"))
  })

  it("allows any number of students who have not entered details yet", async () => {
    await seed()
    for (const userId of ["usr_a", "usr_b"])
      await testDb()
        .insert(students)
        .values({ userId, createdAt: at(), updatedAt: at() })
  })

  it("reports a one-time password and whether it expired", async () => {
    await seed()
    await testDb()
      .update(profiles)
      .set({
        mustChangePassword: true,
        oneTimeExpiresAt: new Date(Date.now() - 1000),
      })
    expect(await getMustChangePassword(testDb(), "usr_a")).toEqual({
      mustChange: true,
      expired: true,
    })
  })

  it("reports no one-time password for a normal account", async () => {
    await seed()
    expect(await getMustChangePassword(testDb(), "usr_a")).toEqual({
      mustChange: false,
      expired: false,
    })
  })
})
