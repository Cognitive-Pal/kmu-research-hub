import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import { Button, Icon } from "@/components/rh"
import { AuthLayout } from "@/components/app/auth-layout"
import {
  REGISTER_PITCH,
  RegistrationTrack,
} from "@/features/registration/registration-steps"

export const Route = createFileRoute("/register/done")({
  validateSearch: z.object({ limited: z.boolean().optional().catch(false) }),
  head: () => ({ meta: [{ title: "Your account is ready · Research Hub" }] }),
  component: RegisterDone,
})

function Can({ items }: { items: Array<[string, boolean]> }) {
  return (
    <ul className="can">
      {items.map(([label, yes]) => (
        <li key={label}>
          <Icon name={yes ? "check" : "lock"} className={yes ? "yes" : "no"} />
          <span className={yes ? undefined : "no"}>{label}</span>
        </li>
      ))}
    </ul>
  )
}

function RegisterDone() {
  const { limited } = Route.useSearch()
  return (
    <AuthLayout pitch={REGISTER_PITCH} side={<RegistrationTrack current={3} />}>
      {limited ? (
        <>
          <span className="bigic bigic--wait">
            <Icon name="clock" />
          </span>
          <h1 className="auth-h">
            Your institute has not joined Research Hub yet
          </h1>
          <p className="auth-sub">
            Your account is ready. We will email you when your institute joins.
          </p>
          <Can
            items={[
              ["Search the research library", true],
              ["Test title similarity against past research", true],
              ["Send a title to a supervisor", false],
            ]}
          />
        </>
      ) : (
        <>
          <span className="bigic bigic--ok">
            <Icon name="check" />
          </span>
          <h1 className="auth-h">Your account is ready</h1>
          <p className="auth-sub">
            When you send your research, your supervisor confirms you are their
            student.
          </p>
          <Can
            items={[
              ["Search the library for your topic", true],
              ["Test title similarity against past research", true],
              ["Send your research idea to a supervisor", true],
            ]}
          />
        </>
      )}
      <div className="auth-actions">
        <span />
        <Button
          variant="primary"
          iconRight="arrow-right"
          link={{ to: "/home" }}
        >
          Go to my home
        </Button>
      </div>
    </AuthLayout>
  )
}
