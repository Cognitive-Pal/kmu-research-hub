import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it } from "vitest"
import { sessionQuery } from "@/features/auth/auth.queries"
import { requireSignedIn } from "@/lib/guards"
import type { SessionView } from "@/features/auth/auth.functions"

/** Where the guard sends this session, or null when the page opens. */
async function sentTo(patch: Partial<SessionView>, pathname: string) {
  const queryClient = new QueryClient()
  queryClient.setQueryData(sessionQuery.queryKey, {
    mustChangePassword: false,
    needsTags: false,
    ...patch,
  } as SessionView)
  try {
    await requireSignedIn({ queryClient }, { href: pathname, pathname })
    return null
  } catch (thrown) {
    return (thrown as { options: { href: string } }).options.href
  }
}

describe("requireSignedIn", () => {
  it("sends a person without an interest or a skill to pick them", async () => {
    expect(await sentTo({ needsTags: true }, "/home")).toBe(
      "/onboarding/interests"
    )
    expect(await sentTo({ needsTags: false }, "/home")).toBeNull()
  })

  it("leaves the pages that lift the gate open", async () => {
    for (const path of ["/onboarding/interests", "/onboarding/profile"])
      expect(await sentTo({ needsTags: true }, path)).toBeNull()
  })

  it("asks for a new password first", async () => {
    expect(
      await sentTo({ mustChangePassword: true, needsTags: true }, "/home")
    ).toBe("/first-sign-in")
  })
})
