import { queryOptions } from "@tanstack/react-query"
import { myAcademicDetailsFn, studentHomeFn } from "./registration.functions"

export const registrationKeys = {
  myDetails: ["registration", "my-details"] as const,
  home: ["student", "home"] as const,
}

export const myAcademicDetailsQuery = queryOptions({
  queryKey: registrationKeys.myDetails,
  queryFn: () => myAcademicDetailsFn(),
})

export const studentHomeQuery = queryOptions({
  queryKey: registrationKeys.home,
  queryFn: () => studentHomeFn(),
})
export type StudentHome = Awaited<ReturnType<typeof studentHomeFn>>
export type AcademicDetails = Awaited<ReturnType<typeof myAcademicDetailsFn>>
