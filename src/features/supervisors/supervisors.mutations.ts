import { useMutation, useQueryClient } from "@tanstack/react-query"
import {
  deactivateStaffFn,
  markFacultySeenFn,
  reactivateStaffFn,
} from "./supervisors.functions"
import { supervisorsKeys } from "./supervisors.queries"

/** Every change to a supervisor refreshes the list. */
function useSupervisorChange<TInput, TResult>(
  fn: (opts: { data: TInput }) => Promise<TResult>
) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: TInput) => fn({ data }),
    onSuccess: () => qc.invalidateQueries({ queryKey: supervisorsKeys.all }),
  })
}

export const useMarkFacultySeen = () => useSupervisorChange(markFacultySeenFn)
export const useDeactivateStaff = () => useSupervisorChange(deactivateStaffFn)
export const useReactivateStaff = () => useSupervisorChange(reactivateStaffFn)
