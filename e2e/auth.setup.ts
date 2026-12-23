import { test as setup } from "@playwright/test"
import { ACCOUNTS, PASSWORD, SIGN_IN_TAB, signIn, stateFile } from "./fixtures"
import type { Role } from "./fixtures"

// Signing in once per person keeps the suite under the per-IP sign-in limit.
for (const role of Object.keys(ACCOUNTS) as Array<Role>) {
  setup(`sign in as ${role}`, async ({ page }) => {
    await signIn(page, ACCOUNTS[role].email, PASSWORD, SIGN_IN_TAB[role])
    await page.context().storageState({ path: stateFile(role) })
  })
}
