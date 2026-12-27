import { Link } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import { Button, Icon } from "@/components/rh"
import { hasRole } from "@/domain/authz"
import { sessionQuery } from "@/features/auth/auth.queries"
import type { LinkOptions } from "@tanstack/react-router"
import type { IconName } from "@/components/rh"
import type { Role, Viewer } from "@/domain/authz"

type Task = {
  title: string
  body: string
  icon: IconName
  link: LinkOptions
}

const SUBMIT: Task = {
  title: "Submit research",
  body: "Write your title and abstract, then send them to a supervisor.",
  icon: "upload",
  link: { to: "/my-research/new" },
}
const TRACK: Task = {
  title: "Track progress",
  body: "See where your research is, from draft to approval.",
  icon: "clock",
  link: { to: "/home" },
}
const TEST: Task = {
  title: "Test your title",
  body: "Compare your idea with every thesis in the library.",
  icon: "search",
  link: { to: "/test-a-title" },
}
const REVIEW: Task = {
  title: "Supervisor review",
  body: "Read the titles students sent you and decide.",
  icon: "users",
  link: { to: "/supervisor" },
}
const PEOPLE: Task = {
  title: "Find people",
  body: "See students and supervisors by interest and skill.",
  icon: "user",
  link: { to: "/people" },
}
const CO_SUPERVISED: Task = {
  title: "Co-supervised research",
  body: "Follow the research you co-supervise.",
  icon: "layers",
  link: { to: "/co-supervised" },
}

/** What each role comes here to do, in the order of `homePathFor`: the highest role first. */
const ROLE_TASKS: Array<[Role, Array<Task>]> = [
  [
    "kmu_admin",
    [
      {
        title: "Institutes",
        body: "Add institutes and see how each one is doing.",
        icon: "building",
        link: { to: "/kmu/institutes" },
      },
      {
        title: "University rules",
        body: "Set the rules every research title follows.",
        icon: "sliders",
        link: { to: "/kmu/rules" },
      },
      {
        title: "Interests and skills",
        body: "Keep the lists people choose from.",
        icon: "hash",
        link: { to: "/kmu/tags" },
      },
      {
        title: "Audit log",
        body: "See who changed what, and when.",
        icon: "table",
        link: { to: "/kmu/audit" },
      },
    ],
  ],
  [
    "institute_admin",
    [
      {
        title: "Add past theses",
        body: "Upload a spreadsheet of your institute’s theses.",
        icon: "upload",
        link: { to: "/admin/archive/new" },
      },
      {
        title: "Approvals",
        body: "Decide on requests that wait for your institute.",
        icon: "check-circle",
        link: { to: "/admin/approvals" },
      },
      {
        title: "Supervisors",
        body: "Check new faculty and see who supervises.",
        icon: "users",
        link: { to: "/admin/supervisors" },
      },
      {
        title: "Programs",
        body: "Keep your institute’s list of programs.",
        icon: "cap",
        link: { to: "/admin/programs" },
      },
    ],
  ],
  [
    "supervisor",
    [
      REVIEW,
      {
        title: "My students",
        body: "See the students you supervise and their research.",
        icon: "cap",
        link: { to: "/supervisor/students" },
      },
      CO_SUPERVISED,
      PEOPLE,
    ],
  ],
  ["student", [SUBMIT, TRACK, TEST, PEOPLE]],
  ["external_cosupervisor", [CO_SUPERVISED, PEOPLE]],
]
const MAX_TASKS = 4

/** A visitor is asked to sign in on the way; a signed-in person gets what their own roles can open. */
const tasksFor = (viewer: Viewer | null | undefined) =>
  viewer
    ? [
        ...new Set(
          ROLE_TASKS.flatMap(([role, tasks]) =>
            hasRole(viewer, role) ? tasks : []
          )
        ),
      ].slice(0, MAX_TASKS)
    : [SUBMIT, TRACK, REVIEW, TEST]

/** The university's name across the top of the library. */
export function LibraryBand() {
  return (
    <div className="lt-band">
      <div className="lt-band__name">
        {/* The name is written beside it, so the logo itself needs no text. */}
        <img src="/kmu-logo.png" alt="" />
        <p>
          <b>Khyber Medical University Business Incubation Center</b>
          <span>Peshawar, Pakistan</span>
        </p>
      </div>
      <i>Advancing Knowledge... Improving Lives</i>
    </div>
  )
}

/** The welcome above the library: what the hub is, and the main things people do in it. */
export function LibraryHero() {
  const { data: session } = useQuery(sessionQuery)
  const tasks = tasksFor(session)
  return (
    <section className="lt-hero">
      <div>
        <h1>
          <span className="lt-hero__welcome">Welcome to</span>{" "}
          <span className="lt-hero__kmu">KMU</span> Research Hub
        </h1>
        <p className="lt-hero__motto">
          Connect <i aria-hidden="true">•</i> Collaborate{" "}
          <i aria-hidden="true">•</i> Contribute
        </p>
        <p className="lt-hero__lead">
          One place for KMU and its institutes to check research titles, send
          them to a supervisor, and share finished theses.
        </p>
        <Button
          variant="primary"
          iconRight="arrow-right"
          link={{ to: "/library", search: true, hash: "library" }}
        >
          Explore the library
        </Button>
      </div>
      {tasks.length ? (
        <ul className="lt-tasks">
          {tasks.map((t) => (
            <li key={t.title}>
              <Link {...t.link} className="lt-task">
                <span className="lt-task__icon">
                  <Icon name={t.icon} size={26} />
                </span>
                <span>
                  <b>{t.title}</b>
                  <span className="lt-task__body">{t.body}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
