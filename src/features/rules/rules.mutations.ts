import { useMutation, useQueryClient } from "@tanstack/react-query"
import { updateRulesFn } from "./rules.functions"
import { rulesKeys } from "./rules.queries"
import type { UpdateRulesInput } from "@/domain/rules"

export function useUpdateRules() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: UpdateRulesInput) => updateRulesFn({ data }),
    onSuccess: () => qc.invalidateQueries({ queryKey: rulesKeys.page }),
  })
}
