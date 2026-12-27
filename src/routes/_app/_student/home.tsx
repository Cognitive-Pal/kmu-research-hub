import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import {
  AvatarStack,
  Button,
  Icon,
  Notice,
  Panel,
  ResearchId,
  SkelFill,
  SkelText,
} from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import { dayLabel } from "@/domain/dates"
import { eventLine } from "@/domain/research-events"
import { PastThesesPanel } from "@/features/past-theses/past-theses-panel"
import { pastThesesQuery } from "@/features/past-theses/past-theses.queries"
import { ResearchJourney } from "@/features/research/research-journey"
import { myResearchQuery } from "@/features/research/research.queries"
import { SupervisorPeople } from "@/features/research/supervisor-people"
import { sampleResearchView } from "@/features/research/research-samples"
import { StageBadge } from "@/features/research/stage-badge"
import { studentHomeQuery } from "@/features/registration/registration.queries"
import { InvitationCard } from "@/features/team/invitation-card"
import { myInvitationsQuery } from "@/features/team/team.queries"
import type { ReactNode } from "react"
import type { StudentHome } from "@/features/registration/registration.queries"
import type { ResearchView } from "@/features/research/research.queries"
import type { Invitation } from "@/features/team/team.queries"

export const Route = createFileRoute("/_app/_student/home")({
  staticData: { crumbs: ["Dashboard"] },
  loader: ({ context: { queryClient } }) =>
    Promise.all([
      queryClient.ensureQueryData(studentHomeQuery),
      queryClient.ensureQueryData(myResearchQuery),
      queryClient.ensureQueryData(myInvitationsQuery),
      queryClient.ensureQueryData(pastThesesQuery),
    ]),
  head: () => ({ meta: [{ title: "Home · Research Hub" }] }),
  component: Home,
  pendingComponent: HomePending,
})

const SAMPLE_HOME: StudentHome = {
  detailsDone: true,
  limited: false,
  instituteName: "Institute of Physical Medicine and Rehabilitation",
  instituteLive: true,
  programName: "Doctor of Physical Therapy",
  semester: 9,
  confirmedOnce: true,
}

/** Shaped like a student with research under way, the usual case. */
function HomePending() {
  const { session } = Route.useRouteContext()
  return (
    <PendingPage>
      <HomeView
        name={session.name}
        home={SAMPLE_HOME}
        mine={sampleResearchView()}
        invitations={[]}
      />
    </PendingPage>
  )
}

function Home() {
  const { session } = Route.useRouteContext()
  const { data: home } = useSuspenseQuery(studentHomeQuery)
  const { data: mine } = useSuspenseQuery(myResearchQuery)
  const { data: invitations } = useSuspenseQuery(myInvitationsQuery)
  return (
    <HomeView
      name={session.name}
      home={home}
      mine={mine}
      invitations={invitations}
    >
      <PastThesesPanel />
    </HomeView>
  )
}

function HomeView({
  name,
  home,
  mine,
  invitations,
  children,
}: {
  name: string
  home: StudentHome
  mine: ResearchView | null
  invitations: Array<Invitation>
  children?: ReactNode
}) {
  const about = [
    home.programName,
    home.semester ? `Semester ${home.semester}` : null,
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <div className="home">
      <div className="home__greet">
        <h1>Assalam-o-Alaikum, {name.split(" ")[0]}</h1>
        {about ? (
          <span>
            <SkelText>{about}</SkelText>
          </span>
        ) : null}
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
            You can test title similarity against every thesis KMU has. Sending
            a title to a supervisor waits until your institute joins.
          </Notice>
          <Button size="sm" link={{ to: "/test-a-title" }}>
            Test title similarity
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
            <Button link={{ to: "/test-a-title" }}>
              Test title similarity first
            </Button>
          </div>
        </Panel>
      )}
      {children}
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
        <p className="home-card__title">
          <SkelText>{r.title}</SkelText>
        </p>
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
                <SkelFill>
                  <FeedIcon kind={e.kind} />
                </SkelFill>
                <div>
                  <SkelText>{eventLine(e)}</SkelText>
                  <time>
                    <SkelText>{dayLabel(e.at, now)}</SkelText>
                  </time>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  )
}
