import { JourneyTrack } from "@/components/rh"

export const SUPERVISOR_PITCH =
  "Students choose you. You decide who you supervise."

/** The supervisor's way in, beside the form: slip or invitation, then the profile. */
export function SupervisorTrack({
  via,
  current,
}: {
  via: "slip" | "invitation"
  current: "password" | "profile"
}) {
  const first =
    via === "slip"
      ? [
          {
            label: "Sign in with your slip",
            meta: "From your institute admin",
          },
          { label: "Choose your own password", meta: "The slip stops working" },
        ]
      : [{ label: "Set your password", meta: "Your account is ready" }]
  const steps = [
    ...first,
    { label: "Your profile", meta: "What students see when they choose" },
  ]
  const at = current === "profile" ? steps.length - 1 : steps.length - 2
  return (
    <JourneyTrack
      steps={steps.map((s, i) => ({
        ...s,
        state: i < at ? "done" : i === at ? "current" : "upcoming",
      }))}
    />
  )
}
