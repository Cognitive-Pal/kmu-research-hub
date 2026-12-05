import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { EmptyState } from "@/components/rh"
import { InvitationCard } from "@/features/team/invitation-card"
import { myInvitationsQuery } from "@/features/team/team.queries"

export const Route = createFileRoute("/_app/_student/invitations")({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(myInvitationsQuery),
  head: () => ({ meta: [{ title: "Invitations · Research Hub" }] }),
  component: Invitations,
})

function Invitations() {
  const { data: invitations } = useSuspenseQuery(myInvitationsQuery)
  return (
    <>
      <div className="rh-pagehead">
        <div className="rh-pagehead__txt">
          <h1>Invitations</h1>
          <p>Joining a research is your choice. Read it before you answer.</p>
        </div>
      </div>
      {invitations.length ? (
        <div className="invites">
          {invitations.map((i) => (
            <InvitationCard key={i.memberId} invitation={i} />
          ))}
        </div>
      ) : (
        <EmptyState
          title="No invitations"
          body="When a classmate invites you to co-author their research, it appears here and you get an email."
        />
      )}
    </>
  )
}
