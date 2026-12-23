import { expect } from "@playwright/test"
import { E2E } from "./accounts"
import type { Page } from "@playwright/test"

export { E2E, NEAR_ARCHIVE_TITLE } from "./accounts"

export const PASSWORD = process.env.E2E_PASSWORD ?? ""

export type Role = "kmu" | "admin" | "supervisor" | "student"

/** The signed-in browser state auth.setup.ts saves for each seeded person. */
export const stateFile = (role: Role) => `e2e/.auth/${role}.json`

export const ACCOUNTS: Record<Role, { email: string }> = {
  kmu: E2E.kmu,
  admin: E2E.admin,
  supervisor: E2E.supervisor,
  student: E2E.students[0],
}

/** The sign-in tab each seeded person uses. */
export const SIGN_IN_TAB: Record<Role, string> = {
  kmu: "kmu_admin",
  admin: "institute_admin",
  supervisor: "supervisor",
  student: "student",
}

/**
 * Waits for React to hydrate (the root sets data-hydrated): input typed before that is wiped,
 * and a click submits the form natively. Not network idle: the Turnstile frame keeps polling.
 */
export async function hydrated(page: Page) {
  await page.waitForFunction(
    () => document.documentElement.dataset.hydrated === "true"
  )
}

export async function signIn(
  page: Page,
  email: string,
  password: string,
  tab: string
) {
  await page.goto(`/sign-in?as=${tab}`)
  await hydrated(page)
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("Password", { exact: true }).fill(password)
  await page.getByRole("button", { name: "Sign in", exact: true }).click()
  await expect(page).not.toHaveURL(/\/sign-in/)
}
