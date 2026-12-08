import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router"
import { useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Button, Field, Notice, TextInput } from "@/components/rh"
import { AuthLayout } from "@/components/app/auth-layout"
import { PasswordInput } from "@/components/app/password-input"
import { PasswordRules } from "@/components/app/password-rules"
import { hasRole } from "@/domain/authz"
import { homePathFor } from "@/domain/home"
import { useSignOut } from "@/features/auth/auth.mutations"
import { takeOneTimePassword } from "@/features/auth/one-time-password"
import { firstSignInFn } from "@/features/onboarding/onboarding.functions"
import {
  SUPERVISOR_PITCH,
  SupervisorTrack,
} from "@/features/onboarding/supervisor-track"
import { requireSignedIn } from "@/lib/guards"
import { newPasswordIssue } from "@/domain/passwords"
import { isAppError } from "@/lib/app-error"

/** Signed in with a slip's one-time password: the only page open until a real password is chosen. */
export const Route = createFileRoute("/first-sign-in")({
  beforeLoad: async ({ context, location }) => {
    const session = await requireSignedIn(context, location)
    if (!session.mustChangePassword)
      throw redirect({ href: homePathFor(session) })
    return { session }
  },
  head: () => ({
    meta: [{ title: "Choose your own password · Research Hub" }],
  }),
  component: FirstSignIn,
})

function FirstSignIn() {
  const { session } = Route.useRouteContext()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const signOut = useSignOut()
  const [remembered] = useState(takeOneTimePassword)
  const [oneTime, setOneTime] = useState(remembered ?? "")
  const [password, setPassword] = useState("")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<string | null>(
    session.slipExpired
      ? "This sign-in slip has expired. Ask your institute admin for a new one."
      : null
  )
  const [busy, setBusy] = useState(false)
  const supervisor = hasRole(session, "supervisor")
  const pw = password.toLowerCase()

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setNotice(null)
    const missing: Record<string, string> = {}
    if (!oneTime)
      missing.currentPassword = "Enter the one-time password from your slip."
    const issue = newPasswordIssue(password, {
      email: session.email,
      name: session.name,
      oneTimePassword: oneTime,
    })
    if (issue) missing.newPassword = issue
    setErrors(missing)
    if (Object.keys(missing).length) return
    setBusy(true)
    try {
      const r = await firstSignInFn({
        data: { currentPassword: oneTime, newPassword: password },
      })
      await qc.refetchQueries({ queryKey: ["session"] })
      await navigate({ href: r.to })
    } catch (err) {
      if (!isAppError(err)) return setNotice("Something went wrong. Try again.")
      setErrors(err.issues)
      // The one-time password field is hidden when it was remembered, so say it up top too.
      if (!err.issues.newPassword) setNotice(err.message)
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
        supervisor ? <SupervisorTrack via="slip" current="password" /> : null
      }
    >
      <h1 className="auth-h">Choose your own password</h1>
      <p className="auth-sub">
        You signed in with the one-time password from your slip. Choose a
        password only you know.
      </p>
      {notice && <Notice tone="blocked">{notice}</Notice>}
      {signOut.failed && (
        <Notice tone="blocked">
          Could not sign out. Check your connection and try again.
        </Notice>
      )}
      <form onSubmit={onSubmit} className="auth-form" noValidate>
        <Field label="Sign-in name" htmlFor="email">
          <TextInput
            id="email"
            readOnly
            value={session.email}
            autoComplete="username"
          />
        </Field>
        {remembered ? null : (
          <Field
            label="One-time password"
            htmlFor="oneTime"
            hint="As printed on your sign-in slip."
            error={errors.currentPassword}
          >
            <TextInput
              id="oneTime"
              mono
              value={oneTime}
              onChange={(e) => setOneTime(e.target.value.toUpperCase())}
              autoComplete="current-password"
            />
          </Field>
        )}
        <Field
          label="New password"
          htmlFor="newPassword"
          error={errors.newPassword}
        >
          <PasswordInput
            id="newPassword"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            invalid={!!errors.newPassword}
            aria-describedby={
              errors.newPassword ? "newPassword-err" : undefined
            }
          />
        </Field>
        <PasswordRules
          rules={[
            { label: "8 or more characters", ok: password.length >= 8 },
            {
              label: "Not your email or name",
              ok:
                pw.length > 0 &&
                pw !== session.email.toLowerCase() &&
                pw !== session.name.toLowerCase(),
            },
            {
              label: "Not the one-time password",
              ok: password.length > 0 && password !== oneTime,
            },
          ]}
        />
        <div className="auth-actions">
          <Button
            variant="quiet"
            onClick={signOut.run}
            loading={signOut.pending}
          >
            {signOut.pending ? "Signing out…" : "Sign out"}
          </Button>
          <Button
            variant="primary"
            type="submit"
            iconRight="arrow-right"
            loading={busy}
            disabled={session.slipExpired}
          >
            Save and continue
          </Button>
        </div>
      </form>
    </AuthLayout>
  )
}
