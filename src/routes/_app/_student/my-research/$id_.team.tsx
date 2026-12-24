import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { Button, Notice, SAMPLE, SkelText } from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import { DEFAULT_RULES } from "@/domain/rules"
import { AddCoAuthors } from "@/features/team/add-co-authors"
import { TeamMembers } from "@/features/team/team-members"
import { teamViewQuery } from "@/features/team/team.queries"
import type { TeamView } from "@/features/team/team.queries"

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
      <TeamPageView id={id} team={sampleTeam(id)} />
    </PendingPage>
  )
}

/** The lead and one co-author who joined. */
function sampleTeam(researchId: string): TeamView {
  const member = (role: "lead" | "co_author", i: number) => ({
    memberId: `sample-${i}`,
    userId: `sample-${i}`,
    role,
    status: "joined" as const,
    crossInstitute: false,
    expiresAt: null,
    name: SAMPLE.student,
    programCode: SAMPLE.program,
    semester: 9,
    institute: "IPMR",
    you: i === 0,
  })
  return {
    researchId,
    title: SAMPLE.title,
    stage: "draft",
    canManage: true,
    maxStudents: DEFAULT_RULES.maxStudents,
    inviteDays: DEFAULT_RULES.coAuthorInviteDays,
    placesUsed: 2,
    openInvitations: 0,
    members: [member("lead", 0), member("co_author", 1)],
  }
}

function TeamPage() {
  const { id } = Route.useParams()
  const { data: team } = useSuspenseQuery(teamViewQuery(id))
  return <TeamPageView id={id} team={team} />
}

function TeamPageView({ id, team }: { id: string; team: TeamView }) {
  const joined = team.members.filter((m) => m.status === "joined").length
  return (
    <>
      <div className="rh-pagehead">
        <div className="rh-pagehead__txt">
          <h1>Research team</h1>
          <p>
            <SkelText>
              {team.placesUsed} of {team.maxStudents} places used: {joined}{" "}
              joined, {team.openInvitations} invited.
            </SkelText>{" "}
            A declined invitation frees its place.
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
