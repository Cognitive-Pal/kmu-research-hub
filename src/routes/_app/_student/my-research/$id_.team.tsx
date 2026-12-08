import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { Button, Notice, SkelText } from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import {
  AddCoAuthors,
  AddCoAuthorsSkeleton,
} from "@/features/team/add-co-authors"
import { TeamMembers, TeamMembersSkeleton } from "@/features/team/team-members"
import { teamViewQuery } from "@/features/team/team.queries"

export const Route = createFileRoute("/_app/_student/my-research/$id_/team")({
  staticData: { crumbs: ["My research", "Research team"] },
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(teamViewQuery(params.id)),
  head: () => ({ meta: [{ title: "Research team · Research Hub" }] }),
  component: TeamPage,
  pendingComponent: TeamPagePending,
})

function BackButton({ id }: { id: string }) {
  return (
    <Button
      size="sm"
      icon="arrow-left"
      link={{ to: "/my-research/$id", params: { id } }}
    >
      Back to the research
    </Button>
  )
}

/** Shaped like the lead's view, who manages the team. */
function TeamPagePending() {
  const { id } = Route.useParams()
  return (
    <PendingPage>
      <div className="rh-pagehead">
        <div className="rh-pagehead__txt">
          <h1>Research team</h1>
          <p>
            <SkelText>2 of 20 places used: 1 joined, 1 invited.</SkelText> A
            declined invitation frees its place.
          </p>
        </div>
        <BackButton id={id} />
      </div>
      <div className="team-grid">
        <TeamMembersSkeleton />
        <div className="team-side">
          <AddCoAuthorsSkeleton />
        </div>
      </div>
    </PendingPage>
  )
}

function TeamPage() {
  const { id } = Route.useParams()
  const { data: team } = useSuspenseQuery(teamViewQuery(id))
  const joined = team.members.filter((m) => m.status === "joined").length
  return (
    <>
      <div className="rh-pagehead">
        <div className="rh-pagehead__txt">
          <h1>Research team</h1>
          <p>
            {team.placesUsed} of {team.maxStudents} places used: {joined}{" "}
            joined, {team.openInvitations} invited. A declined invitation frees
            its place.
          </p>
        </div>
        <BackButton id={id} />
      </div>
      <div className={team.canManage ? "team-grid" : undefined}>
        <TeamMembers team={team} />
        {team.canManage ? (
          <div className="team-side">
            <AddCoAuthors team={team} />
            {team.openInvitations ? (
              <Notice
                tone="review"
                title={`${team.openInvitations} ${team.openInvitations === 1 ? "invitation" : "invitations"} still open`}
              >
                Send to a supervisor once they join or you withdraw them.
                Invitations expire after {team.inviteDays} days.
              </Notice>
            ) : null}
          </div>
        ) : null}
      </div>
    </>
  )
}
