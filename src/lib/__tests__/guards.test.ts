import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it } from "vitest"
import { sessionQuery } from "@/features/auth/auth.queries"
import { requireSignedIn } from "@/lib/guards"
import type { SessionView } from "@/features/auth/auth.functions"

/** Where the guard sends this session, or null when the page opens. */
async function sentTo(session: SessionView | null, pathname: string) {
  const queryClient = new QueryClient()
  queryClient.setQueryData(sessionQuery.queryKey, session)
  try {
    await requireSignedIn({ queryClient }, { href: pathname, pathname })
    return null
  } catch (thrown) {
    return (thrown as { options: { to: string } }).options.to
  }
}

describe("requireSignedIn", () => {
  it("sends a signed-out person to sign in and lets everyone else through", async () => {
    expect(await sentTo(null, "/home")).toBe("/sign-in")
    expect(await sentTo({ memberships: [] } as never, "/home")).toBeNull()
  })
})
