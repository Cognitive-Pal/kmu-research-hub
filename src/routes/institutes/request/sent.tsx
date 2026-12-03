import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import { Icon } from "@/components/rh"
import { PublicPage } from "@/features/institutes/request-page"

export const Route = createFileRoute("/institutes/request/sent")({
  validateSearch: z.object({
    ref: z.string().max(40).catch(""),
    name: z.string().max(120).optional().catch(undefined),
    email: z.string().max(254).optional().catch(undefined),
  }),
  head: () => ({ meta: [{ title: "Request sent · Research Hub" }] }),
  component: RequestSent,
})

function RequestSent() {
  const { ref, name, email } = Route.useSearch()
  return (
    <PublicPage>
      <div className="pub-center">
        <div>
          <span className="bigic bigic--ok">
            <Icon name="check" />
          </span>
          <h1 className="auth-h">Request sent to KMU</h1>
          <p className="auth-sub">
            {ref ? (
              <>
                Your reference is <span className="ref">{ref}</span>.{" "}
              </>
            ) : null}
            We sent a copy to the focal person.
          </p>
          <ul className="next">
            <li>
              <span className="n on">1</span>
              <div>
                <b>KMU reviews the request</b>
                <span>
                  Usually within 5 working days. KMU may call the head of
                  institute.
                </span>
              </div>
            </li>
            <li>
              <span className="n">2</span>
              <div>
                <b>{name ?? "The focal person"} gets an invitation</b>
                <span>
                  {email ? `To ${email}, ` : ""}to set up the institute.
                </span>
              </div>
            </li>
            <li>
              <span className="n">3</span>
              <div>
                <b>Your institute goes live</b>
                <span>After programs and faculty are in.</span>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </PublicPage>
  )
}
