import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { Button, Notice } from "@/components/rh"
import { AddCoAuthors } from "@/features/team/add-co-authors"
import { TeamMembers } from "@/features/team/team-members"
import { teamViewQuery } from "@/features/team/team.queries"

export const Route = createFileRoute("/_app/_student/my-research/$id_/team")({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(teamViewQuery(params.id)),
  head: () => ({ meta: [{ title: "Research team · Research Hub" }] }),
  component: TeamPage,
})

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
        <Button
          size="sm"
          icon="arrow-left"
          link={{ to: "/my-research/$id", params: { id } }}
        >
          Back to the research
        </Button>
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
