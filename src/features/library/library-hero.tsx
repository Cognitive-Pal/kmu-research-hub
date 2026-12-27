import { Link } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import { Button, Icon } from "@/components/rh"
import { hasRole } from "@/domain/authz"
import { sessionQuery } from "@/features/auth/auth.queries"
import type { LinkOptions } from "@tanstack/react-router"
import type { IconName } from "@/components/rh"
import type { Role } from "@/domain/authz"

const TASKS: Array<{
  title: string
  body: string
  icon: IconName
  role: Role
  link: LinkOptions
}> = [
  {
    title: "Submit research",
    body: "Write your title and abstract, then send them to a supervisor.",
    icon: "upload",
    role: "student",
    link: { to: "/my-research/new" },
  },
  {
    title: "Track progress",
    body: "See where your research is, from draft to approval.",
    icon: "clock",
    role: "student",
    link: { to: "/home" },
  },
  {
    title: "Supervisor review",
    body: "Read the titles students sent you and decide.",
    icon: "users",
    role: "supervisor",
    link: { to: "/supervisor" },
  },
  {
    title: "Test your title",
    body: "Compare your idea with every thesis in the library.",
    icon: "search",
    role: "student",
    link: { to: "/test-a-title" },
  },
]

/** The university's name across the top of the library. */
export function LibraryBand() {
  return (
    <div className="lt-band">
      <p>
        <b>Khyber Medical University Business Incubation Center</b>
        <span>Peshawar, Pakistan</span>
      </p>
      <i>Advancing Knowledge... Improving Lives</i>
    </div>
  )
}

/** The welcome above the library: what the hub is, and the main things people do in it. */
export function LibraryHero() {
  const { data: session } = useQuery(sessionQuery)
  // A visitor is asked to sign in on the way; a signed-in person sees only what their role can open.
  const tasks = TASKS.filter((t) => !session || hasRole(session, t.role))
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
