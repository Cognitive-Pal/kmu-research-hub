import { test as setup } from "@playwright/test"
import { ACCOUNTS, PASSWORD, signIn, stateFile } from "./fixtures"
import type { Role } from "./fixtures"

// Signing in once per person keeps the suite under the per-IP sign-in limit.
for (const role of Object.keys(ACCOUNTS) as Array<Role>) {
  setup(`sign in as ${role}`, async ({ page }) => {
    await signIn(page, ACCOUNTS[role].email, PASSWORD)
    await page.context().storageState({ path: stateFile(role) })
  })
}
