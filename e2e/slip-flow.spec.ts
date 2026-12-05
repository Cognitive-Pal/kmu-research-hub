import { expect, test } from "@playwright/test"
import { hydrated, signIn, stateFile } from "./fixtures"

test("an admin hands out a sign-in slip and the supervisor gets started", async ({
  browser,
}) => {
  // A fresh email each run: earlier runs' slip supervisors are deactivated by the seed.
  const email = `e2e-slip-${Date.now()}@example.com`

  const adminContext = await browser.newContext({
    storageState: stateFile("admin"),
  })
  const admin = await adminContext.newPage()
  await admin.goto("/admin/supervisors")
  await hydrated(admin)
  await admin.getByRole("button", { name: "Add supervisor" }).first().click()
  const dialog = admin.getByRole("dialog", { name: "Add a supervisor" })
  await dialog.getByLabel("Full name").fill("Dr. E2E Slip")
  await dialog.getByLabel("Official email").fill(email)
  await dialog.getByText("I will give the sign-in details").click()
  await dialog.getByRole("button", { name: "Add supervisor" }).click()

  const done = admin.getByRole("dialog", { name: "Dr. E2E Slip is added" })
  const oneTimePassword =
    (await done.locator(".otp").textContent())?.trim() ?? ""
  expect(oneTimePassword).toMatch(/^[A-Z]+-\d{4}-[A-Z]+$/)
  await done.getByRole("button", { name: "Done" }).click()
  await adminContext.close()

  const page = await browser.newPage()
  await signIn(page, email, oneTimePassword)
  await expect(
    page.getByRole("heading", { name: "Choose your own password" })
  ).toBeVisible()
  await hydrated(page)
  await page.getByLabel("New password").fill(`slip-${Date.now()}-river`)
  await page.getByRole("button", { name: "Save and continue" }).click()

  await expect(
    page.getByRole("heading", { name: "Tell students about your work" })
  ).toBeVisible()
  await hydrated(page)
  const expertise = page.getByLabel("Areas of expertise")
  await expertise.fill("Cardiac rehabilitation")
  await expertise.press("Enter")
  await page.getByRole("button", { name: "Save and open requests" }).click()
  await expect(
    page.getByRole("heading", { name: "Supervision requests" })
  ).toBeVisible()
  await page.close()
})
