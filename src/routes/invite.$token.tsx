import { Link, createFileRoute, useNavigate } from "@tanstack/react-router"
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { useState } from "react"
import {
  Button,
  Field,
  Icon,
  SkelFill,
  SkelText,
  TextInput,
} from "@/components/rh"
import { AuthLayout } from "@/components/app/auth-layout"
import { PendingPage } from "@/components/app/route-states"
import { PasswordInput } from "@/components/app/password-input"
import { PasswordRules } from "@/components/app/password-rules"
import { acceptInvitationFn } from "@/features/onboarding/onboarding.functions"
import { invitationQuery } from "@/features/onboarding/onboarding.queries"
import {
  SUPERVISOR_PITCH,
  SupervisorTrack,
} from "@/features/onboarding/supervisor-track"
import { newPasswordIssue } from "@/domain/passwords"
import { isAppError } from "@/lib/app-error"

export const Route = createFileRoute("/invite/$token")({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(invitationQuery(params.token)),
  head: () => ({ meta: [{ title: "Set your password · Research Hub" }] }),
  component: Invite,
  pendingComponent: InvitePending,
})

/** The password form with the invited person's name and email drawn as placeholders. */
function InvitePending() {
  return (
    <AuthLayout pitch="Every idea checked. Every thesis kept.">
      <PendingPage>
        <h1 className="auth-h">
          <SkelText>Welcome, Dr. Amina Yousafzai</SkelText>
        </h1>
        <p className="auth-sub">
          Choose a password to finish setting up your account.
        </p>
        <div className="auth-form rh-skel-controls">
          <Field
            label="Email"
            hint={
              <SkelText>
                From the IPMR faculty list. Ask the admin to change it.
              </SkelText>
            }
          >
            <TextInput readOnly />
          </Field>
          <Field label="New password">
            <PasswordInput readOnly />
          </Field>
          <PasswordRules
            rules={[
              { label: "8 or more characters", ok: false },
              { label: "Not your email or name", ok: false },
            ]}
          />
          <div className="auth-actions">
            <span />
            <SkelFill>
              <Button variant="primary" iconRight="arrow-right">
                Set password and continue
              </Button>
            </SkelFill>
          </div>
        </div>
      </PendingPage>
    </AuthLayout>
  )
}

const GONE =
  "This link has expired or was already used. Ask your institute admin for a new one."

function Invite() {
  const { token } = Route.useParams()
  const { data: invite } = useSuspenseQuery(invitationQuery(token))
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (!invite)
    return (
      <AuthLayout pitch="Every idea checked. Every thesis kept.">
        <div className="bigic bigic--wait">
          <Icon name="clock" />
        </div>
        <h1 className="auth-h">This link no longer works</h1>
        <p className="auth-sub">{GONE}</p>
        <p className="auth-small">
          Already set your password? <Link to="/sign-in">Sign in</Link>
        </p>
      </AuthLayout>
    )

  const supervisor = invite.purpose === "supervisor"
  const pw = password.toLowerCase()

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const issue = newPasswordIssue(password, invite!)
    setError(issue)
    if (issue) return
    setBusy(true)
    try {
      const r = await acceptInvitationFn({
        data: { token, newPassword: password },
      })
      await qc.refetchQueries({ queryKey: ["session"] })
      await navigate({ href: r.to })
    } catch (err) {
      setError(
        isAppError(err) ? err.message : "Something went wrong. Try again."
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      pitch={
        supervisor ? SUPERVISOR_PITCH : "Every idea checked. Every thesis kept."
      }
      side={
        supervisor ? (
          <SupervisorTrack via="invitation" current="password" />
        ) : null
      }
    >
      <h1 className="auth-h">Welcome, {invite.name}</h1>
      <p className="auth-sub">
        Choose a password to finish setting up your account.
      </p>
      <form onSubmit={onSubmit} className="auth-form" noValidate>
        <Field
          label="Email"
          htmlFor="email"
          hint={
            invite.instituteCode
              ? `From the ${invite.instituteCode} faculty list. Ask the admin to change it.`
              : "Ask the person who invited you to change it."
          }
        >
          <TextInput
            id="email"
            readOnly
            value={invite.email}
            autoComplete="username"
          />
        </Field>
        <Field label="New password" htmlFor="newPassword" error={error}>
          <PasswordInput
            id="newPassword"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              setError(null)
            }}
            autoComplete="new-password"
            invalid={!!error}
            aria-describedby={error ? "newPassword-err" : undefined}
          />
        </Field>
        <PasswordRules
          rules={[
            { label: "8 or more characters", ok: password.length >= 8 },
            {
              label: "Not your email or name",
              ok:
                pw.length > 0 &&
                pw !== invite.email.toLowerCase() &&
                pw !== invite.name.toLowerCase(),
            },
          ]}
        />
        <div className="auth-actions">
          <span />
          <Button
            variant="primary"
            type="submit"
            iconRight="arrow-right"
            loading={busy}
          >
            Set password and continue
          </Button>
        </div>
      </form>
    </AuthLayout>
  )
}
