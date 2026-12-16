import { expect, test } from "@playwright/test"
import { E2E, hydrated } from "./fixtures"

test("a visitor finds a student by interest and can write to them without seeing an address", async ({
  page,
}) => {
  const student = E2E.students[0]
  // Searching by name first keeps the seeded interest among the filters on a busy database.
  const res = await page.goto(`/people?q=${encodeURIComponent(student.name)}`)
  expect(await res?.text()).not.toContain(student.email)
  await hydrated(page)

  // The real checkbox sits under the styled box, so click its label like a person would.
  await page
    .getByRole("complementary", { name: "Filter people" })
    .locator("label", { hasText: E2E.interest.name })
    .click()
  await expect(page).toHaveURL(new RegExp(E2E.interest.id))

  const card = page.getByRole("article", { name: student.name })
  await expect(card).toContainText(E2E.interest.name)
  await expect(card).toContainText(E2E.skill.name)

  // Turnstile blocks automated submits; sending is covered by contact.db.test.ts.
  await card.getByRole("button", { name: /^Send a message/ }).click()
  await expect(page.getByRole("dialog").getByLabel("Your email")).toBeVisible()
  expect(await page.content()).not.toContain(student.email)
})
