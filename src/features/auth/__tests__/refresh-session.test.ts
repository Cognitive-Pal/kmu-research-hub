import { QueryClient, dehydrate, hydrate } from "@tanstack/react-query"
import { describe, expect, it, vi } from "vitest"
import { refreshSession, sessionQuery } from "@/features/auth/auth.queries"

vi.mock("@/features/auth/auth.functions", () => ({
  sessionFn: () => Promise.resolve({ needsTags: false }),
  turnstileSiteKeyFn: () => Promise.resolve(undefined),
}))

describe("refreshSession", () => {
  it("replaces a session that came with the server-rendered page", async () => {
    const server = new QueryClient()
    server.setQueryData(sessionQuery.queryKey, { needsTags: true } as never)
    const browser = new QueryClient()
    hydrate(browser, dehydrate(server))

    await refreshSession(browser)
    expect(browser.getQueryData(sessionQuery.queryKey)).toEqual({
      needsTags: false,
    })
  })
})
