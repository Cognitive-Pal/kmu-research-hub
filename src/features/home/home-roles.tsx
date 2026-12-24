import { Link } from "@tanstack/react-router"
import { Icon } from "@/components/rh"
import type { LinkOptions } from "@tanstack/react-router"
import type { CSSProperties } from "react"
import type { IconName } from "@/components/rh/icon-paths"

const ROLES: Array<{
  icon: IconName
  title: string
  text: string
  action: string
  link: LinkOptions
}> = [
  {
    icon: "cap",
    title: "Students",
    text: "Register with your enrollment number. Your institute verifies you against its student list, then you can test titles and send one to your supervisor.",
    action: "Register as a student",
    link: { to: "/register" },
  },
  {
    icon: "users",
    title: "Supervisors",
    text: "Accept or decline students, read each similarity report, and approve titles. Your approval issues the Research ID.",
    action: "Register as faculty",
    link: { to: "/register/faculty" },
  },
  {
    icon: "upload",
    title: "Institute admins",
    text: "Import past theses from Excel, verify students against the official list, and keep programs and faculty up to date.",
    action: "Sign in as an admin",
    link: { to: "/sign-in", search: { as: "institute_admin" } },
  },
  {
    icon: "library",
    title: "KMU",
    text: "One library and one duplication check across every institute. Set the university rules and review requests to join.",
    action: "Sign in as KMU admin",
    link: { to: "/sign-in", search: { as: "kmu_admin" } },
  },
]

/** What each kind of account does, with its way in. */
export function HomeRoles() {
  return (
    <section
      className="front-sec front-sec--band"
      aria-labelledby="front-roles"
    >
      <div className="front-wrap">
        <div className="front-head front-reveal">
          <span className="rh-overline">
            One registry for everyone in research
          </span>
          <h2 className="front-h2" id="front-roles">
            Each person sees only what they need to act on
          </h2>
        </div>
        <div className="front-roles">
          {ROLES.map((r, i) => (
            <div
              key={r.title}
              className="front-role front-reveal"
              style={{ "--i": i } as CSSProperties}
            >
              <span className="front-well">
                <Icon name={r.icon} />
              </span>
              <h3>{r.title}</h3>
              <p>{r.text}</p>
              <Link {...r.link}>
                {r.action}
                <Icon name="arrow-right" />
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
