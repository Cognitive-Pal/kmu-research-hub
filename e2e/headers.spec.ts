import { expect, test } from "@playwright/test"

test("pages carry the security headers", async ({ request }) => {
  const res = await request.get("/library")
  const h = res.headers()
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'")
  expect(h["strict-transport-security"]).toContain("max-age=31536000")
  expect(h["x-content-type-options"]).toBe("nosniff")
})
