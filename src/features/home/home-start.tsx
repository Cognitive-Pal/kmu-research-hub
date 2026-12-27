import { Link } from "@tanstack/react-router"
import { Icon } from "@/components/rh"
import type { LinkOptions } from "@tanstack/react-router"

const STARTS: Array<{
  who: string
  text: string
  action: string
  link: LinkOptions
}> = [
  {
    who: "Students",
    text: "Test titles, submit your research alone or as a group, and follow it to approval.",
    action: "Register as a student",
    link: { to: "/register" },
  },
  {
    who: "Supervisors",
    text: "Accept or decline students, read each similarity report, and approve titles.",
    action: "Register as faculty",
    link: { to: "/register/faculty" },
  },
  {
    who: "Institutes",
    text: "Bring past theses in from a spreadsheet and keep your programs and faculty in one place.",
    action: "Request to join",
    link: { to: "/institutes/request" },
  },
]

/** What each kind of person does here, with their way in. */
export function HomeStart() {
  return (
    <section className="front-sec" aria-labelledby="front-start">
      <h2 id="front-start">Find your way in</h2>
      <ul className="front-starts">
        {STARTS.map((s) => (
          <li key={s.who}>
            <Link {...s.link}>
              <h3>{s.who}</h3>
              <p>{s.text}</p>
              <span className="front-starts__go">
                {s.action}
                <Icon name="chevron-right" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
