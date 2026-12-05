import { useMutation, useQueryClient } from "@tanstack/react-query"
import {
  acceptRequestFn,
  approveTitleFn,
  askRevisionFn,
  confirmStudentFn,
  declineRequestFn,
  rejectTitleFn,
} from "./supervision.functions"
import { supervisionKeys } from "./supervision.queries"

/** Every decision refreshes the supervisor's lists, details and places. */
function useDecision<TInput, TResult>(
  fn: (opts: { data: TInput }) => Promise<TResult>
) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: TInput) => fn({ data }),
    onSuccess: () => qc.invalidateQueries({ queryKey: supervisionKeys.all }),
  })
}

export const useConfirmStudent = () => useDecision(confirmStudentFn)
export const useAcceptRequest = () => useDecision(acceptRequestFn)
export const useDeclineRequest = () => useDecision(declineRequestFn)
export const useApproveTitle = () => useDecision(approveTitleFn)
export const useAskRevision = () => useDecision(askRevisionFn)
export const useRejectTitle = () => useDecision(rejectTitleFn)
