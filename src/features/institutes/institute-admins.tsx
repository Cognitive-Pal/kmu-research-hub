import { Panel, Person, PersonSkeleton } from "@/components/rh"
import type { RequestDetails } from "./institutes.queries"

/** Who runs the institute, and whether the invited admin has signed in yet. */
export function InstituteAdmins({
  admins,
}: {
  admins: RequestDetails["admins"]
}) {
  return (
    <Panel title="Institute admin">
      {admins.length ? (
        <ul className="admins">
          {admins.map((a) => (
            <li key={a.email}>
              <Person name={a.name} sub={a.email} />
              <p className="muted-s">
                {a.joined ? "Signed in" : "Invited, not signed in yet"}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted-s">No admin yet.</p>
      )}
    </Panel>
  )
}

export function InstituteAdminsPending() {
  return (
    <Panel title="Institute admin">
      <PersonSkeleton name="Asma Naz" sub="research@ipmr.edu.pk" />
    </Panel>
  )
}
