import { createFileRoute, redirect } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { homePathFor } from "@/domain/home"
import { sessionQuery } from "@/features/auth/auth.queries"
import { HomePage } from "@/features/home/home-page"
import { librarySearchQuery } from "@/features/library/library.queries"

/** The library's newest page feeds the homepage: its figures, shelf and newest records. */
const NEWEST = { sort: "newest" } as const

/** The front door: signed-in people go to their own home, everyone else sees the homepage. */
export const Route = createFileRoute("/")({
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.ensureQueryData(sessionQuery)
    if (session) throw redirect({ href: homePathFor(session) })
  },
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(librarySearchQuery(NEWEST)),
  head: () => ({
    meta: [
      { title: "Research Hub · Khyber Medical University" },
      {
        name: "description",
        content:
          "Search every thesis from Khyber Medical University institutes, check a research idea against them, and send it to your supervisor.",
      },
    ],
  }),
  component: Home,
})

function Home() {
  const { data } = useSuspenseQuery(librarySearchQuery(NEWEST))
  return <HomePage result={data} />
}
