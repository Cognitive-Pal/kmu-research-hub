import { devices, expect, test } from "@playwright/test"
import { E2E, NEAR_ARCHIVE_TITLE, hydrated, stateFile } from "./fixtures"
import type { Page } from "@playwright/test"

const ORIGINAL_TITLE =
  "Grip Strength and Sleep Quality Among University Field Hockey Goalkeepers"
const ABSTRACT =
  "This cross-sectional study measures hand grip strength and sleep quality in university field hockey goalkeepers and looks at how the two relate."

/** Types a title and runs the check with Enter, as a student would. */
async function writeTitle(page: Page, title: string) {
  const field = page.getByLabel("Proposed title")
  await field.fill(title)
  await field.press("Enter")
}

test("a student sends an original title and the supervisor approves it", async ({
  browser,
}) => {
  test.setTimeout(120_000)

  const studentContext = await browser.newContext({
    ...devices["Pixel 7"],
    storageState: stateFile("student"),
  })
  const student = await studentContext.newPage()
  await student.goto("/my-research/new")
  await hydrated(student)

  // Close to a seeded archive thesis first.
  await writeTitle(student, NEAR_ARCHIVE_TITLE.replace("Athletes", "Runners"))
  // Real embeddings on preview score this "Blocked"; local fakes score it "Similar work exists".
  await expect(
    student.getByText(/Similar work exists|Blocked/).first()
  ).toBeVisible({ timeout: 20_000 })

  await writeTitle(student, ORIGINAL_TITLE)
  await expect(student.getByText("Looks original").first()).toBeVisible({
    timeout: 20_000,
  })
  const keywords = student.getByLabel("Keywords")
  for (const k of ["grip strength", "sleep quality", "field hockey"]) {
    await keywords.fill(k)
    await keywords.press("Enter")
  }
  await student.getByLabel("Abstract").fill(ABSTRACT)
  await student
    .getByRole("radio", { name: new RegExp(E2E.supervisor.name) })
    .check()
  await student
    .getByRole("button", { name: `Send to ${E2E.supervisor.name}` })
    .click()
  // Sending runs the similarity check on the server, which is slower on preview.
  await expect(student).toHaveURL(/\/my-research\/(?!new)/, {
    timeout: 20_000,
  })

  const supervisorContext = await browser.newContext({
    storageState: stateFile("supervisor"),
  })
  const supervisor = await supervisorContext.newPage()
  await supervisor.goto("/supervisor")
  await hydrated(supervisor)
  await supervisor.getByRole("button", { name: "Confirm student" }).click()
  await supervisor
    .getByRole("dialog")
    .getByRole("button", { name: "Confirm student" })
    .click()
  await supervisor.getByRole("button", { name: "Accept student" }).click()
  await expect(supervisor.getByText("No requests waiting")).toBeVisible()

  await supervisor.goto("/supervisor/review")
  await hydrated(supervisor)
  await supervisor.getByRole("button", { name: "Approve title" }).click()
  await expect(
    supervisor.getByRole("button", { name: "Approve title" })
  ).toBeHidden()
  await supervisorContext.close()

  await student.goto("/home")
  const researchId = student.getByText(/^E2E-TST-\d{4}-\d{3}$/).first()
  await expect(researchId).toBeVisible()
  const code = (await researchId.textContent())?.trim() ?? ""

  await student.goto(`/research/${code}`)
  await expect(
    student.getByRole("heading", { name: ORIGINAL_TITLE })
  ).toBeVisible()
  await studentContext.close()
})
