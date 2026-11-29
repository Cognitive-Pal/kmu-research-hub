import { JourneyTrack, Steps } from "@/components/rh"

export const REGISTER_PITCH =
  "Check your research idea against every thesis KMU has on record."

const STEPS: Array<[string, string]> = [
  ["Account", "Name, email and password"],
  ["Academic details", "Institute, program and your numbers"],
  ["Check and confirm", "One look before the account is ready"],
]

/** Where the student is in registration: a track beside the form on a computer. */
export function RegistrationTrack({ current }: { current: number }) {
  return (
    <JourneyTrack
      steps={STEPS.map(([label, meta], i) => ({
        label,
        meta,
        state: i < current ? "done" : i === current ? "current" : "upcoming",
      }))}
    />
  )
}

/** The same steps as a compact bar above the form on a phone. */
export function RegistrationSteps({ current }: { current: number }) {
  return (
    <Steps
      className="auth-steps"
      items={STEPS.map(([label]) => label)}
      current={current}
      labels="current"
    />
  )
}
