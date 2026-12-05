import { useMutation, useQueryClient } from "@tanstack/react-query"
import { retryJobFn } from "./ops.functions"
import { opsKeys } from "./ops.queries"

export function useRetryJob() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (jobId: string) => retryJobFn({ data: { jobId } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: opsKeys.failedJobs }),
  })
}
