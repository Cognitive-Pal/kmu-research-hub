import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import {
  AvatarStack,
  Button,
  Icon,
  Notice,
  Panel,
  Person,
  ResearchId,
} from "@/components/rh"
import { dayLabel } from "@/domain/dates"
import { eventLine } from "@/domain/research-events"
import { ResearchJourney } from "@/features/research/research-journey"
import { myResearchQuery } from "@/features/research/research.queries"
import { SupervisorPeople } from "@/features/research/supervisor-people"
import { StageBadge } from "@/features/research/stage-badge"
import { studentHomeQuery } from "@/features/registration/registration.queries"
import { InvitationCard } from "@/features/team/invitation-card"
import { myInvitationsQuery } from "@/features/team/team.queries"
import type { ResearchView } from "@/features/research/research.queries"

export const Route = createFileRoute("/_app/_student/home")({
  loader: ({ context: { queryClient } }) =>
    Promise.all([
      queryClient.ensureQueryData(studentHomeQuery),
      queryClient.ensureQueryData(myResearchQuery),
      queryClient.ensureQueryData(myInvitationsQuery),
    ]),
  head: () => ({ meta: [{ title: "Home · Research Hub" }] }),
  component: Home,
})

function Home() {
  const { session } = Route.useRouteContext()
  const { data: home } = useSuspenseQuery(studentHomeQuery)
  const { data: mine } = useSuspenseQuery(myResearchQuery)
  const { data: invitations } = useSuspenseQuery(myInvitationsQuery)
  const firstName = session.name.split(" ")[0]
  const about = [
    home.programName,
    home.semester ? `Semester ${home.semester}` : null,
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <div className="home">
      <div className="home__greet">
        <h1>Assalam-o-Alaikum, {firstName}</h1>
        {about ? <span>{about}</span> : null}
      </div>
      {invitations.map((i) => (
        <InvitationCard key={i.memberId} invitation={i} />
      ))}
      {!home.detailsDone ? (
        <Notice
          tone="review"
          title="Add your academic details"
          action={
            <Button
              variant="primary"
              size="sm"
              link={{ to: "/register/academic" }}
            >
              Continue
            </Button>
          }
        >
          Your supervisor needs them to confirm you are their student.
        </Notice>
      ) : home.limited ? (
        <Panel title="Your account">
          <p>{home.instituteName}</p>
          <Notice tone="review" title="Your institute has not joined yet">
            You can test titles against every thesis KMU has. Sending a title to
            a supervisor waits until your institute joins.
          </Notice>
          <Button size="sm" link={{ to: "/test-a-title" }}>
            Test a title
          </Button>
        </Panel>
      ) : mine ? (
        <ResearchCard view={mine} />
      ) : (
        <Panel title="My research">
          <p className="home__lead">
            Write your idea and see at once what KMU already has on record.
            Nothing is sent until you choose a supervisor.
          </p>
          <div className="home__actions">
            <Button
              variant="primary"
              icon="plus"
              link={{ to: "/my-research/new" }}
            >
              Submit your research idea
            </Button>
            <Button link={{ to: "/test-a-title" }}>Test a title first</Button>
          </div>
        </Panel>
      )}
    </div>
  )
}

/** Steps that set the research back get a plain marker, not a tick. */
const SETBACKS = new Set([
  "withdrawn",
  "declined",
  "revision_requested",
  "rejected",
])

function FeedIcon({ kind }: { kind: string }) {
  const [tone, icon] =
    kind === "approved"
      ? (["id", "hash"] as const)
      : SETBACKS.has(kind)
        ? (["note", "info"] as const)
        : (["ok", "check"] as const)
  return (
    <span className={`feed__ic feed__ic--${tone}`}>
      <Icon name={icon} />
    </span>
  )
}

function ResearchCard({ view }: { view: ResearchView }) {
  const r = view.research
  const now = new Date()
  const recent = view.events.slice(-4).reverse()
  return (
    <>
      <section className="home-card">
        <div className="home-card__top">
          <span className="rh-overline">
            {view.team.length > 1 ? "Group research" : "My research"}
          </span>
          <StageBadge stage={r.stage} />
        </div>
        <p className="home-card__title">{r.title}</p>
        {r.researchCode ? (
          <ResearchId value={r.researchCode} size="lg" copyable />
        ) : null}
        {view.team.length > 1 ? (
          <div className="team-line">
            <AvatarStack names={view.team.map((m) => m.name)} max={4} />
            <span className="muted-s">
              You and {view.team.length - 1}{" "}
              {view.team.length === 2 ? "other" : "others"}
            </span>
          </div>
        ) : null}
        <ResearchJourney view={view} />
        <SupervisorPeople view={view} />
        {view.team.length > 1 && !view.canEdit ? (
          <Notice
            tone="info"
            title={`Only ${view.team.find((m) => m.lead)?.name ?? "the lead"} edits the title`}
          >
            Everyone can comment. Each change shows who made it.
          </Notice>
        ) : null}
        <Button
          size="sm"
          iconRight="arrow-right"
          link={{ to: "/my-research/$id", params: { id: r.id } }}
        >
          {view.canEdit && (r.stage === "draft" || r.stage === "revision")
            ? "Continue"
            : "Open"}
        </Button>
      </section>
      {recent.length ? (
        <section className="home-card home-card--feed">
          <ul className="feed">
            {recent.map((e) => (
              <li key={e.id}>
                <FeedIcon kind={e.kind} />
                <div>
                  {eventLine(e)}
                  <time>{dayLabel(e.at, now)}</time>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  )
}
