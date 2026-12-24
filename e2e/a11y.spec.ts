import AxeBuilder from "@axe-core/playwright"
import { expect, test } from "@playwright/test"
import { hydrated, stateFile } from "./fixtures"
import type { Role } from "./fixtures"

const PAGES: Array<{ path: string; as?: Role }> = [
  { path: "/" },
  { path: "/library" },
  { path: "/people" },
  { path: "/sign-in" },
  { path: "/register" },
  { path: "/home", as: "student" },
  { path: "/supervisor", as: "supervisor" },
  { path: "/admin", as: "admin" },
  { path: "/admin/supervisors", as: "admin" },
  { path: "/kmu/institutes", as: "kmu" },
  { path: "/kmu/tags", as: "kmu" },
]

for (const { path, as } of PAGES)
  for (const colorScheme of ["light", "dark"] as const)
    test.describe(() => {
      if (as) test.use({ storageState: stateFile(as) })

      test(`${path} has no serious accessibility problems (${colorScheme})`, async ({
        page,
      }) => {
        // Reduced motion: axe reads the finished page, not a frame of the homepage's entrance.
        await page.emulateMedia({ colorScheme, reducedMotion: "reduce" })
        await page.goto(path)
        await hydrated(page)
        const { violations } = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
          // Cloudflare's Turnstile frame is not ours to fix.
          .exclude(".turnstile")
          .analyze()
        const serious = violations
          .filter((v) => v.impact === "serious" || v.impact === "critical")
          .map(
            (v) =>
              `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`
          )
        expect(serious).toEqual([])
      })
    })
