import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { useState } from "react"
import {
  Button,
  Field,
  Notice,
  Select,
  SkelText,
  TextInput,
} from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import { profileInput } from "@/domain/institutes"
import { useUpdateProfile } from "@/features/institutes/setup.mutations"
import { sampleSetup } from "@/features/institutes/setup-samples"
import { setupQuery } from "@/features/institutes/setup.queries"
import { issuesByPath } from "@/lib/zod-issues"
import { formError } from "@/lib/form-error"
import { useFormErrors } from "@/lib/form-errors"
import type { Setup } from "@/features/institutes/setup.queries"

export const Route = createFileRoute("/_app/admin/profile")({
  staticData: { crumbs: ["Settings", "Institute profile"] },
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(setupQuery(context.instituteId)),
  head: () => ({ meta: [{ title: "Institute profile · Research Hub" }] }),
  component: Profile,
  pendingComponent: ProfilePending,
})

function Head() {
  return (
    <div className="rh-pagehead">
      <div className="rh-pagehead__txt">
        <h1>Institute profile</h1>
        <p>How the institute appears to students and in the library.</p>
      </div>
    </div>
  )
}

function ProfilePending() {
  const { instituteId } = Route.useRouteContext()
  return (
    <PendingPage>
      <Head />
      <ProfileForm setup={sampleSetup(instituteId)} />
    </PendingPage>
  )
}

function Profile() {
  const { instituteId } = Route.useRouteContext()
  const { data } = useSuspenseQuery(setupQuery(instituteId))
  return (
    <>
      <Head />
      <ProfileForm key={instituteId} setup={data} />
    </>
  )
}

function ProfileForm({ setup }: { setup: Setup }) {
  const inst = setup.institute
  const [form, setForm] = useState({
    name: inst.name,
    code: inst.code,
    city: inst.city,
    status: inst.status,
  })
  const [errors, setErrors, failWith] = useFormErrors()
  const [notice, setNotice] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const update = useUpdateProfile()
  const codeEditable = !inst.codeLocked && inst.stage === "setting_up"

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setNotice(null)
    setSaved(false)
    const r = profileInput.safeParse({
      instituteId: inst.id,
      ...form,
      code: codeEditable ? form.code : undefined,
    })
    if (!r.success) return failWith(issuesByPath(r.error))
    setErrors({})
    try {
      await update.mutateAsync(r.data)
      setSaved(true)
    } catch (err) {
      const { issues, notice } = formError(err)
      failWith(issues)
      setNotice(notice)
    }
  }

  return (
    <form className="dialog-form form-narrow" onSubmit={submit} noValidate>
      {notice && <Notice tone="blocked">{notice}</Notice>}
      {saved && <Notice tone="success">Profile saved.</Notice>}
      <Field label="Institute name" htmlFor="name" error={errors.name}>
        <TextInput
          id="name"
          value={form.name}
          invalid={!!errors.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
      </Field>
      <div className="g2">
        <Field
          label="Short code"
          htmlFor="code"
          readOnly={!codeEditable}
          error={errors.code}
          hint={
            <SkelText>
              {inst.codeLocked
                ? "Used in Research IDs, so it cannot change."
                : codeEditable
                  ? "Starts every Research ID. Locks once the first ID uses it."
                  : "Ask KMU to change the code after go-live."}
            </SkelText>
          }
        >
          <TextInput
            id="code"
            mono
            value={form.code}
            disabled={!codeEditable}
            icon={codeEditable ? undefined : "lock"}
            invalid={!!errors.code}
            onChange={(e) =>
              setForm({ ...form, code: e.target.value.toUpperCase() })
            }
          />
        </Field>
        <Field label="City" htmlFor="city" error={errors.city}>
          <TextInput
            id="city"
            value={form.city}
            invalid={!!errors.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
          />
        </Field>
      </div>
      <Field label="Status" htmlFor="status">
        <Select
          id="status"
          value={form.status}
          onValueChange={(v) =>
            setForm({
              ...form,
              status: v as typeof form.status,
            })
          }
          options={[
            { value: "constituent", label: "Constituent" },
            { value: "affiliated", label: "Affiliated" },
          ]}
        />
      </Field>
      <div>
        <Button variant="primary" type="submit" loading={update.isPending}>
          {setup.counts.profileComplete ? "Save" : "Confirm profile"}
        </Button>
      </div>
    </form>
  )
}
