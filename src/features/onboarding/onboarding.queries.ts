import { queryOptions } from "@tanstack/react-query"
import { invitationInfoFn, supervisorProfileFn } from "./onboarding.functions"

export const onboardingKeys = {
  invitation: (token: string) => ["invitation", token] as const,
  supervisorProfile: ["supervisor", "profile"] as const,
}

export const invitationQuery = (token: string) =>
  queryOptions({
    queryKey: onboardingKeys.invitation(token),
    queryFn: () => invitationInfoFn({ data: { token } }),
  })

export const supervisorProfileQuery = queryOptions({
  queryKey: onboardingKeys.supervisorProfile,
  queryFn: () => supervisorProfileFn(),
})

export type SupervisorProfile = Awaited<ReturnType<typeof supervisorProfileFn>>
export type Invitation = NonNullable<
  Awaited<ReturnType<typeof invitationInfoFn>>
>
