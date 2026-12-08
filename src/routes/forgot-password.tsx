import { Link, createFileRoute } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import { useRef, useState } from "react"
import { Button, Field, Icon, Notice, TextInput } from "@/components/rh"
import { AuthLayout } from "@/components/app/auth-layout"
import { Turnstile } from "@/components/app/turnstile"
import { forgotPasswordFn } from "@/features/auth/auth.functions"
import {
  loadTurnstileKey,
  turnstileSiteKeyQuery,
} from "@/features/auth/auth.queries"
import { emailFields } from "@/domain/auth"
import { isAppError } from "@/lib/app-error"
import type { TurnstileHandle } from "@/components/app/turnstile"

export const Route = createFileRoute("/forgot-password")({
  loader: ({ context }) => loadTurnstileKey(context.queryClient),
  head: () => ({ meta: [{ title: "Reset password · Research Hub" }] }),
  component: ForgotPassword,
})

function ForgotPassword() {
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const { data: siteKey } = useQuery(turnstileSiteKeyQuery)
  const [token, setToken] = useState<string | null>(null)
  const turnstile = useRef<TurnstileHandle>(null)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setNotice(null)
    const parsed = emailFields.safeParse({
      email: String(new FormData(e.currentTarget).get("email") ?? ""),
    })
    if (!parsed.success)
      return setError(parsed.error.issues[0]?.message ?? null)
    const { email } = parsed.data
    setError(null)
    if (!token)
      return setNotice("Wait for the check to finish, then try again.")
    setBusy(true)
    try {
      await forgotPasswordFn({ data: { email, turnstileToken: token } })
      setSentTo(email)
    } catch (err) {
      if (isAppError(err) && err.issues.email) setError(err.issues.email)
      else
        setNotice(
          isAppError(err) ? err.message : "Something went wrong. Try again."
        )
      turnstile.current?.reset()
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout pitch="Every idea checked. Every thesis kept.">
      {sentTo ? (
        <>
          <span className="bigic bigic--mail">
            <Icon name="mail" />
          </span>
          <h1 className="auth-h">Check your email</h1>
          <p className="auth-sub">
            If <span className="mailbox">{sentTo}</span> has an account, a reset
            link is on its way. It works for 1 hour.
          </p>
          <Button variant="link" link={{ to: "/sign-in" }}>
            Back to sign in
          </Button>
        </>
      ) : (
        <>
          <h1 className="auth-h">Forgot your password?</h1>
          <p className="auth-sub">
            Enter your email and we will send you a link to choose a new one.
          </p>
          {notice && <Notice tone="blocked">{notice}</Notice>}
          <form onSubmit={onSubmit} className="auth-form" noValidate>
            <Field label="Email" htmlFor="email" error={error}>
              <TextInput
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                invalid={!!error}
                aria-describedby={error ? "email-err" : undefined}
                onChange={() => setError(null)}
              />
            </Field>
            <Turnstile ref={turnstile} siteKey={siteKey} onToken={setToken} />
            <Button
              variant="primary"
              size="lg"
              block
              type="submit"
              loading={busy}
            >
              Send reset link
            </Button>
          </form>
          <p className="auth-small">
            <Link to="/sign-in">Back to sign in</Link>
          </p>
        </>
      )}
    </AuthLayout>
  )
}
