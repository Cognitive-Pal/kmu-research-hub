import { queryOptions } from "@tanstack/react-query"
import {
  myAcademicDetailsFn,
  registrationOptionsFn,
  studentHomeFn,
} from "./registration.functions"

export const registrationKeys = {
  options: ["registration", "options"] as const,
  myDetails: ["registration", "my-details"] as const,
  home: ["student", "home"] as const,
}

export const registrationOptionsQuery = queryOptions({
  queryKey: registrationKeys.options,
  queryFn: () => registrationOptionsFn(),
  staleTime: 5 * 60_000,
})

export const myAcademicDetailsQuery = queryOptions({
  queryKey: registrationKeys.myDetails,
  queryFn: () => myAcademicDetailsFn(),
})

export const studentHomeQuery = queryOptions({
  queryKey: registrationKeys.home,
  queryFn: () => studentHomeFn(),
})

export type RegistrationOptions = Awaited<
  ReturnType<typeof registrationOptionsFn>
>
