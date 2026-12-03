import { useMutation, useQueryClient } from "@tanstack/react-query"
import { supervisorsKeys } from "@/features/supervisors/supervisors.queries"
import { goLiveFn, saveProgramsFn, updateProfileFn } from "./setup.functions"
import { setupKeys } from "./setup.queries"

/** Setup changes refresh the checklist and the institute heading. */
function useSetupChange<TInput>(fn: (opts: { data: TInput }) => Promise<void>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: TInput) => fn({ data }),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: setupKeys.all }),
        qc.invalidateQueries({ queryKey: ["admin-institute"] }),
        qc.invalidateQueries({ queryKey: supervisorsKeys.all }),
      ]),
  })
}

export const useUpdateProfile = () => useSetupChange(updateProfileFn)
export const useSavePrograms = () => useSetupChange(saveProgramsFn)
export const useGoLive = () => useSetupChange(goLiveFn)
