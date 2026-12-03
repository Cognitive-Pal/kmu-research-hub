import { queryOptions } from "@tanstack/react-query"
import { getSetupFn, listProgramsFn } from "./setup.functions"

export const setupKeys = {
  all: ["setup"] as const,
  setup: (instituteId: string) => ["setup", instituteId] as const,
  programs: (instituteId: string) =>
    ["setup", instituteId, "programs"] as const,
}

export const setupQuery = (instituteId: string) =>
  queryOptions({
    queryKey: setupKeys.setup(instituteId),
    queryFn: () => getSetupFn({ data: { instituteId } }),
  })

export const programsQuery = (instituteId: string) =>
  queryOptions({
    queryKey: setupKeys.programs(instituteId),
    queryFn: () => listProgramsFn({ data: { instituteId } }),
  })

export type Setup = Awaited<ReturnType<typeof getSetupFn>>
export type ProgramRow = Awaited<ReturnType<typeof listProgramsFn>>[number]
