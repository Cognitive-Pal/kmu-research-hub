import { Link, createFileRoute, useNavigate } from "@tanstack/react-router"
import { useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { z } from "zod"
import { Button, Field, Notice, Tabs, TextInput } from "@/components/rh"
import { AuthLayout } from "@/components/app/auth-layout"
import { PasswordInput } from "@/components/app/password-input"
import { signInFn } from "@/features/auth/auth.functions"
import { rememberOneTimePassword } from "@/features/auth/one-time-password"
import { signInFields } from "@/domain/auth"
import { SIGN_IN_LABEL, SIGN_IN_ROLES, tabForPath } from "@/domain/home"
import { isAppError } from "@/lib/app-error"
import { issuesByPath } from "@/lib/zod-issues"
import type { SignInRole } from "@/domain/home"

export const Route = createFileRoute("/sign-in")({
  validateSearch: z.object({
    next: z.string().optional().catch(undefined),
    as: z.enum(SIGN_IN_ROLES).optional().catch(undefined),
  }),
  head: () => ({ meta: [{ title: "Sign in · Research Hub" }] }),
  component: SignIn,
})

const TABS = SIGN_IN_ROLES.map((id) => ({ id, label: SIGN_IN_LABEL[id] }))

const SUB: Record<SignInRole, string> = {
  student: "Use the email you registered with.",
  supervisor:
    "For faculty, and co-supervisors from outside KMU. Use the email you registered or were invited with.",
  institute_admin:
    "For each institute's focal person. Use the email and password KMU gave you.",
  kmu_admin: "For KMU's research office.",
}

/** How a person without an account gets one, for each way in. */
function NewAccount({ as }: { as: SignInRole }) {
  if (as === "student")
    return (
      <>
        New student? <Link to="/register">Create an account</Link>.
      </>
    )
  if (as === "supervisor")
    return (
      <>
        New faculty member?{" "}
        <Link to="/register/faculty">Register as faculty</Link>. Co-supervisors
        from outside KMU sign in from their invitation email.
      </>
    )
  if (as === "institute_admin")
    return (
      <>
        KMU gives each institute admin their sign-in. Institute not on Research
        Hub yet? <Link to="/institutes/request">Ask KMU to add it</Link>.
      </>
    )
  return <>Another KMU admin adds you.</>
}

function SignIn() {
  const search = Route.useSearch()
  const { next } = search
  const as = search.as ?? tabForPath(next) ?? "student"
  const navigate = useNavigate()
  const qc = useQueryClient()
  // Field problems under their field; a refused sign-in or a limit in the notice.
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setNotice(null)
    const parsed = signInFields.safeParse({
      email: String(f.get("email") ?? ""),
      password: String(f.get("password") ?? ""),
      as,
    })
    if (!parsed.success) return setErrors(issuesByPath(parsed.error))
    setErrors({})
    setBusy(true)
    try {
      const r = await signInFn({ data: { ...parsed.data, next } })
      if (r.to === "/first-sign-in")
        rememberOneTimePassword(parsed.data.password)
      await qc.refetchQueries({ queryKey: ["session"] })
      await navigate({ href: r.to })
    } catch (err) {
      if (isAppError(err) && Object.keys(err.issues).length)
        setErrors(err.issues)
      else
        setNotice(
          isAppError(err)
            ? err.message
            : "We could not reach Research Hub. Check your connection, then try again."
        )
    } finally {
      setBusy(false)
    }
  }
  const clear = (k: string) => () => setErrors(({ [k]: _, ...rest }) => rest)
  function choose(id: string) {
    setNotice(null)
    setErrors({})
    void navigate({
      to: "/sign-in",
      search: { next, as: id as SignInRole },
      replace: true,
    })
  }

  return (
    <AuthLayout pitch="Every idea checked. Every thesis kept.">
      <h1 className="auth-h">Sign in</h1>
      <Tabs
        items={TABS}
        active={as}
        onChange={choose}
        className="auth-roles"
        label="Sign in as"
      />
      <p className="auth-sub auth-sub--tab">{SUB[as]}</p>
      {notice && <Notice tone="blocked">{notice}</Notice>}
      <form onSubmit={onSubmit} className="auth-form" noValidate>
        <Field label="Email" htmlFor="email" error={errors.email}>
          <TextInput
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            required
            invalid={!!errors.email}
            aria-describedby={errors.email ? "email-err" : undefined}
            onChange={clear("email")}
          />
        </Field>
        <Field error={errors.password} htmlFor="password">
          <div className="rh-field__top">
            <label className="rh-field__label" htmlFor="password">
              Password
            </label>
            <Link to="/forgot-password" className="auth-link">
              Forgot password?
            </Link>
          </div>
          <PasswordInput
            id="password"
            name="password"
            autoComplete="current-password"
            required
            invalid={!!errors.password}
            aria-describedby={errors.password ? "password-err" : undefined}
            onChange={clear("password")}
          />
        </Field>
        <Button variant="primary" size="lg" block type="submit" loading={busy}>
          Sign in
        </Button>
      </form>
      <div className="auth-or">or</div>
      <p className="auth-small">
        <NewAccount as={as} />
      </p>
      <Notice tone="info" icon="library">
        You can search the library without signing in.
      </Notice>
    </AuthLayout>
  )
}
