import { expect, test } from "@playwright/test"
import { hydrated } from "./fixtures"

test("a visitor searches, filters by year and opens a record", async ({
  page,
}) => {
  await page.goto("/library")
  await hydrated(page)
  const search = page.getByRole("searchbox", { name: "Search research" })
  await search.fill("kinesio taping")
  await search.press("Enter")
  await expect(page).toHaveURL(/q=kinesio/)

  await page.getByRole("button", { name: /^Filter/ }).click()
  const sheet = page.getByRole("dialog", { name: "Filter results" })
  const year = sheet
    .locator(".rh-facet", { has: page.getByRole("button", { name: "Year" }) })
    .locator("label")
    .first()
  // The real checkbox sits under the styled box, so click its label like a person would.
  await year.click()
  await sheet.getByRole("button", { name: /^Show \d+ results?$/ }).click()
  await expect(page).toHaveURL(/year=/)

  await page.locator(".lib-list a").first().click()
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await expect(
    page.getByText("Sign in to download the full thesis")
  ).toBeVisible()
})

test("an unknown Research ID answers 404 with the not-found page", async ({
  page,
}) => {
  const res = await page.goto("/research/NO-SUCH-ID")
  expect(res?.status()).toBe(404)
  await expect(
    page.getByRole("heading", {
      name: "We could not find this thesis in the library",
    })
  ).toBeVisible()
})
