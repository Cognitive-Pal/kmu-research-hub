import { Link } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { Icon, Panel } from "@/components/rh"
import { splitNames } from "@/domain/library"
import { recordLink } from "@/features/library/record-link"
import { pastThesesQuery } from "./past-theses.queries"

/** Theses from before Research Hub that carry the person's own CNIC or registration number. Nothing when there are none. */
export function PastThesesPanel() {
  const { data: theses } = useSuspenseQuery(pastThesesQuery)
  if (!theses.length) return null
  return (
    <Panel title="Your past theses" flush className="past">
      <p className="past__intro">
        Institute admins uploaded these records, and your CNIC or registration
        number is on them. Tell your institute admin if one is not yours.
      </p>
      <ul>
        {theses.map((t) => (
          <li key={t.id}>
            <Link {...recordLink(t)} className="past__title">
              {t.title}
            </Link>
            <p>
              {[
                t.asStudent ? "You are an author" : "You supervised this",
                t.students && `Authors: ${splitNames(t.students).join(", ")}`,
                t.asStudent && t.supervisor && `Supervised by ${t.supervisor}`,
                t.program,
                t.year,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <span className="rh-tag rh-tag--static">
              <Icon name="upload" />
              Uploaded by the {t.instituteCode} admin
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
