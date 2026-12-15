import { eq } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { contactMessages, profiles } from "@/server/db/schema.server"
import { runHourlyTasks } from "@/server/jobs/hourly.server"
import { sendContactMessage } from "@/server/services/contact.server"
import { testDeps } from "@/server/__tests__/helpers"
import {
  seedInstitute,
  seedStudent,
  seedTag,
  tagPerson,
} from "@/server/__tests__/seed"

const DAY = 86_400_000

afterAll(closeTestDb)
beforeEach(async () => {
  await resetTestDb([
    "contact_messages",
    "person_tags",
    "tags",
    "students",
    "memberships",
    "profiles",
    "programs",
    "institutes",
  ])
  const db = testDb()
  await seedInstitute(db)
  await seedTag(db, "tag_stroke", "Stroke", "interest")
  await seedTag(db, "tag_spss", "SPSS", "skill")
  await seedStudent(db, "u_amna")
  await tagPerson(db, "u_amna", ["tag_stroke", "tag_spss"])
})

const input = {
  recipientId: "u_amna",
  senderName: "Dr Bilal",
  senderEmail: "bilal@example.org",
  subject: "Your stroke project",
  message:
    "I would like to talk about your interest in stroke rehab.\n\nAre you free on Monday?",
  turnstileToken: "t",
}
const logged = () => testDb().select().from(contactMessages)

describe("sendContactMessage", () => {
  it("mails the person with Reply-To set to the sender and logs no body", async () => {
    const { deps, mailer } = testDeps()
    // Nothing about the recipient comes back to the browser.
    expect(await sendContactMessage(deps, input, "1.2.3.4")).toBeUndefined()
    expect(mailer.outbox).toHaveLength(1)
    const m = mailer.outbox[0]!
    expect(m.to).toBe("u_amna@example.com")
    expect(m.replyTo).toBe("bilal@example.org")
    expect(m.subject).toBe("Your stroke project")
    expect(m.text).toContain("I would like to talk")
    expect(m.text).toContain("Dr Bilal")
    expect(m.html).toContain("Are you free on Monday?</p>")
    const [row] = await logged()
    expect(row!.senderEmail).toBe("bilal@example.org")
    expect(row!.ipHash).not.toContain("1.2.3.4")
    expect(JSON.stringify(row)).not.toContain("stroke rehab")
    expect(m.text).toContain(row!.id)
  })

  it("refuses a failed human check", async () => {
    const { deps } = testDeps({
      turnstile: { verify: () => Promise.resolve(false) },
    })
    await expect(
      sendContactMessage(deps, input, "1.2.3.4")
    ).rejects.toMatchObject({ code: "VALIDATION" })
    expect(await logged()).toHaveLength(0)
  })

  it("refuses an unlisted or unknown person with the same message", async () => {
    const { deps, mailer } = testDeps()
    const gone = {
      code: "NOT_FOUND",
      message: "This person is not taking messages.",
    }
    await testDb()
      .update(profiles)
      .set({ listed: false })
      .where(eq(profiles.id, "u_amna"))
    await expect(
      sendContactMessage(deps, input, "1.2.3.4")
    ).rejects.toMatchObject(gone)
    await expect(
      sendContactMessage(deps, { ...input, recipientId: "u_nope" }, "1.2.3.4")
    ).rejects.toMatchObject(gone)
    expect(mailer.outbox).toHaveLength(0)
  })

  it("allows 5 messages an hour from one address, then again an hour later", async () => {
    let at = new Date("2026-12-15T09:00:00Z")
    const { deps, mailer } = testDeps({ now: () => at })
    for (let i = 0; i < 5; i++) await sendContactMessage(deps, input, "1.2.3.4")
    await expect(
      sendContactMessage(deps, input, "1.2.3.4")
    ).rejects.toMatchObject({
      code: "RATE_LIMITED",
      message: "Too many messages. Please try again later.",
    })
    at = new Date("2026-12-15T10:00:01Z")
    await sendContactMessage(deps, input, "1.2.3.4")
    expect(mailer.outbox).toHaveLength(6)
  })

  it("holds the limit when messages arrive at the same moment", async () => {
    const { deps, mailer } = testDeps()
    const results = await Promise.allSettled(
      Array.from({ length: 8 }, () =>
        sendContactMessage(deps, input, "1.2.3.4")
      )
    )
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(5)
    expect(mailer.outbox).toHaveLength(5)
  })

  it("allows 10 messages a day to one person", async () => {
    const { deps } = testDeps()
    for (let i = 0; i < 10; i++)
      await sendContactMessage(deps, input, `10.0.0.${i}`)
    await expect(
      sendContactMessage(deps, input, "10.0.0.99")
    ).rejects.toMatchObject({ code: "RATE_LIMITED" })
  })
})

describe("the hourly purge", () => {
  it("deletes message records after 90 days", async () => {
    const { deps } = testDeps()
    const row = (id: string, days: number) => ({
      id,
      recipientId: "u_amna",
      senderName: "Dr Bilal",
      senderEmail: "bilal@example.org",
      ipHash: "h",
      createdAt: new Date(Date.now() - days * DAY),
    })
    await testDb()
      .insert(contactMessages)
      .values([row("msg_old", 91), row("msg_recent", 89)])
    await runHourlyTasks(deps.db, deps.ports)
    expect((await logged()).map((r) => r.id)).toEqual(["msg_recent"])
  })
})
