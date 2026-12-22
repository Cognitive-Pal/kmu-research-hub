import { queryOptions } from "@tanstack/react-query"
import { facultyOptionsFn } from "./faculty.functions"

export const facultyOptionsQuery = queryOptions({
  queryKey: ["registration", "faculty-options"] as const,
  queryFn: () => facultyOptionsFn(),
  staleTime: 5 * 60_000,
})
