import { useMutation, useQueryClient } from "@tanstack/react-query"
import { commentKeys } from "@/features/comments/comments.queries"
import {
  addKmuCoSupervisorFn,
  decideOutsideCoSupervisorFn,
  removeCoSupervisorFn,
  requestOutsideCoSupervisorFn,
} from "./cosupervisor.functions"
import { coSupervisorKeys } from "./cosupervisor.queries"

/** A co-supervisor change shows in the panel, the admin's list and the history. */
function useCoSupervisorChange<TInput, TResult>(
  fn: (opts: { data: TInput }) => Promise<TResult>
) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: TInput) => fn({ data }),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: coSupervisorKeys.all }),
        qc.invalidateQueries({ queryKey: commentKeys.all }),
      ]),
  })
}

export const useAddKmuCoSupervisor = () =>
  useCoSupervisorChange(addKmuCoSupervisorFn)
export const useRequestOutsideCoSupervisor = () =>
  useCoSupervisorChange(requestOutsideCoSupervisorFn)
export const useRemoveCoSupervisor = () =>
  useCoSupervisorChange(removeCoSupervisorFn)
export const useDecideOutsideCoSupervisor = () =>
  useCoSupervisorChange(decideOutsideCoSupervisorFn)
