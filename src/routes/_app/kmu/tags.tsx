import { createFileRoute } from "@tanstack/react-router"
import { tagListInput } from "@/domain/tags"
import { TagsAdmin, TagsAdminPending } from "@/features/tags/tags-admin"
import { adminTagsQuery } from "@/features/tags/tags.queries"
import type { TagListState } from "@/features/tags/tags.queries"

/** Defaults stay out of the URL, so each view has one address and one cache entry. */
const tidy = ({ kind, q, page }: TagListState): TagListState => ({
  kind: kind === "interest" ? undefined : kind,
  q: q || undefined,
  page: page === 1 ? undefined : page,
})

export const Route = createFileRoute("/_app/kmu/tags")({
  staticData: { crumbs: ["Interests and skills"] },
  validateSearch: (raw): TagListState => {
    const r = tagListInput.safeParse(raw)
    return r.success ? tidy(r.data) : {}
  },
  loaderDeps: ({ search }) => search,
  // As on /people: the server waits for data, the browser keeps the old rows on screen.
  loader: async ({ context, deps }) => {
    const query = adminTagsQuery(deps)
    if (import.meta.env.SSR) await context.queryClient.ensureQueryData(query)
    else void context.queryClient.prefetchQuery(query)
  },
  head: () => ({ meta: [{ title: "Interests and skills · Research Hub" }] }),
  component: Tags,
  pendingComponent: () => <TagsAdminPending />,
})

function Tags() {
  const state = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <TagsAdmin
      state={state}
      onChange={(next) => void navigate({ search: tidy(next) })}
    />
  )
}
