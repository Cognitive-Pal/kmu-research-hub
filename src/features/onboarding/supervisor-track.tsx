import { JourneyTrack } from "@/components/rh"

export const SUPERVISOR_PITCH =
  "Students choose you. You decide who you supervise."

const STEPS = [
  { label: "Your account", meta: "Institute, designation, CNIC and mobile" },
  { label: "Your profile", meta: "What students see when they choose" },
]

/** A faculty member's way in, beside the form: register, then the profile. */
export function SupervisorTrack({
  current,
}: {
  current: "account" | "profile"
}) {
  const at = current === "account" ? 0 : 1
  return (
    <JourneyTrack
      steps={STEPS.map((s, i) => ({
        ...s,
        state: i < at ? "done" : i === at ? "current" : "upcoming",
      }))}
    />
  )
}
