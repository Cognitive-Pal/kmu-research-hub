import { useMutation, useQueryClient } from "@tanstack/react-query"
import {
  addInstituteFn,
  editInstituteFn,
  reactivateInstituteFn,
  resubmitInstituteRequestFn,
  reviewRequestFn,
  submitInstituteRequestFn,
  suspendInstituteFn,
} from "./institutes.functions"
import { institutesKeys } from "./institutes.queries"

/** Every KMU change to an institute refreshes the lists and the request pages. */
function useInstituteChange<TInput, TResult>(
  fn: (opts: { data: TInput }) => Promise<TResult>
) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: TInput) => fn({ data }),
    onSuccess: () => qc.invalidateQueries({ queryKey: institutesKeys.all }),
  })
}

export const useAddInstitute = () => useInstituteChange(addInstituteFn)
export const useEditInstitute = () => useInstituteChange(editInstituteFn)
export const useReviewRequest = () => useInstituteChange(reviewRequestFn)
export const useSuspendInstitute = () => useInstituteChange(suspendInstituteFn)
export const useReactivateInstitute = () =>
  useInstituteChange(reactivateInstituteFn)

export const useSubmitInstituteRequest = () =>
  useMutation({
    mutationFn: (
      data: Parameters<typeof submitInstituteRequestFn>[0]["data"]
    ) => submitInstituteRequestFn({ data }),
  })
export const useResubmitInstituteRequest = () =>
  useMutation({
    mutationFn: (
      data: Parameters<typeof resubmitInstituteRequestFn>[0]["data"]
    ) => resubmitInstituteRequestFn({ data }),
  })
