import { useMutation, useQueryClient } from "@tanstack/react-query"
import {
  resendAfterRevisionFn,
  saveDraftFn,
  sendToSupervisorFn,
  withdrawRequestFn,
} from "./research.functions"
import { researchKeys } from "./research.queries"

/** Every change to a research refreshes the student's research queries. */
function useResearchChange<TInput, TResult>(
  fn: (opts: { data: TInput }) => Promise<TResult>
) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: TInput) => fn({ data }),
    onSuccess: () => qc.invalidateQueries({ queryKey: researchKeys.all }),
  })
}

export const useSaveDraft = () => useResearchChange(saveDraftFn)
export const useSendToSupervisor = () => useResearchChange(sendToSupervisorFn)
export const useWithdrawRequest = () => useResearchChange(withdrawRequestFn)
export const useResendAfterRevision = () =>
  useResearchChange(resendAfterRevisionFn)
