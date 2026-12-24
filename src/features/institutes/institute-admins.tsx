import { Button, Notice, Panel, Person, SkelText } from "@/components/rh"
import type { RequestDetails } from "./institutes.queries"

/** Who runs the institute, and whether the admin has signed in yet. Without one, KMU can add one. */
export function InstituteAdmins({
  admins,
  onAdd,
}: {
  admins: RequestDetails["admins"]
  onAdd: () => void
}) {
  return (
    <Panel title="Institute admin">
      {admins.length ? (
        <ul className="admins">
          {admins.map((a) => (
            <li key={a.email}>
              <Person name={a.name} sub={a.email} />
              <p className="muted-s">
                <SkelText>
                  {a.joined ? "Signed in" : "Not signed in yet"}
                </SkelText>
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <Notice tone="review" title="No admin set up">
          Nobody can set up this institute&rsquo;s programs or check its faculty
          until KMU adds its focal person.
          <div className="notice-actions">
            <Button size="sm" variant="primary" icon="plus" onClick={onAdd}>
              Add an admin
            </Button>
          </div>
        </Notice>
      )}
    </Panel>
  )
}
