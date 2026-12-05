import { useMutation, useQueryClient } from "@tanstack/react-query"
import { researchKeys } from "@/features/research/research.queries"
import {
  approveCrossInstituteFn,
  checkCoAuthorsFn,
  inviteCoAuthorsFn,
  removeMemberFn,
  respondToInvitationFn,
} from "./team.functions"
import { teamKeys } from "./team.queries"

/** A team change can move the research page, the home card and the invitations too. */
function useTeamChange<TInput, TResult>(
  fn: (opts: { data: TInput }) => Promise<TResult>
) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: TInput) => fn({ data }),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: teamKeys.all }),
        qc.invalidateQueries({ queryKey: researchKeys.all }),
      ]),
  })
}

/** Only reads: explains each pasted number. */
export const useCheckCoAuthors = () =>
  useMutation({
    mutationFn: (data: Parameters<typeof checkCoAuthorsFn>[0]["data"]) =>
      checkCoAuthorsFn({ data }),
  })
export const useInviteCoAuthors = () => useTeamChange(inviteCoAuthorsFn)
export const useRespondToInvitation = () => useTeamChange(respondToInvitationFn)
export const useRemoveMember = () => useTeamChange(removeMemberFn)
export const useApproveCrossInstitute = () =>
  useTeamChange(approveCrossInstituteFn)
