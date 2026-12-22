import { expect, test } from "@playwright/test"
import { E2E } from "./accounts"
import { hydrated, stateFile } from "./fixtures"

test("a faculty member registers, and their admin sees and checks them", async ({
  browser,
}) => {
  // A fresh email and CNIC each run: earlier runs' faculty are deactivated by the seed.
  const stamp = String(Date.now()).slice(-13).padStart(13, "1")
  const email = `e2e-faculty-${stamp}@example.com`

  const page = await browser.newPage()
  await page.goto("/register")
  await hydrated(page)
  await page.getByRole("tab", { name: "I am faculty" }).click()
  await expect(
    page.getByRole("heading", { name: "Register as faculty" })
  ).toBeVisible()
  await hydrated(page)
  await page.getByLabel("Full name").fill("Dr. E2E Faculty")
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("Password", { exact: true }).fill(`fac-${stamp}-river`)
  await page.getByLabel("Institute").click()
  await page
    .getByRole("option", { name: new RegExp(`\\(${E2E.instituteCode}\\)`) })
    .click()
  await page.getByLabel("Designation").click()
  await page.getByRole("option", { name: "Lecturer" }).click()
  await page.getByLabel("CNIC").fill(stamp)
  await page.getByLabel("Mobile").fill("0333-9182736")
  await page.getByRole("button", { name: "Continue" }).click()

  await expect(
    page.getByRole("heading", { name: "Tell students about your work" })
  ).toBeVisible()
  await hydrated(page)
  await page.getByLabel("Research interests").fill(E2E.interest.name)
  await page.getByRole("option", { name: E2E.interest.name }).click()
  await page.getByLabel("Skills").fill(E2E.skill.name)
  await page.getByRole("option", { name: E2E.skill.name }).click()
  await page.getByRole("button", { name: "Save and open requests" }).click()
  await expect(
    page.getByRole("heading", { name: "Supervision requests" })
  ).toBeVisible()
  await page.close()

  const adminContext = await browser.newContext({
    storageState: stateFile("admin"),
  })
  const admin = await adminContext.newPage()
  await admin.goto("/admin/supervisors")
  await hydrated(admin)
  const row = admin.getByRole("row", { name: /Dr\. E2E Faculty/ })
  await expect(row.getByText("New", { exact: true })).toBeVisible()
  await row.getByRole("button", { name: "Mark checked" }).click()
  await expect(row.getByText("New", { exact: true })).toHaveCount(0)
  await adminContext.close()
})
