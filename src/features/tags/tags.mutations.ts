import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useCallback } from "react"
import { refreshSession } from "@/features/auth/auth.queries"
import {
  addTagFn,
  renameTagFn,
  retireTagFn,
  saveDirectoryProfileFn,
} from "./tags.functions"
import { tagKeys } from "./tags.queries"
import type { DirectoryProfileInput, TagKind } from "@/domain/tags"

/**
 * Saves interests, skills and the directory switch. The session is refetched before this
 * resolves, so the route guard that asks for missing tags lets the person through.
 */
export function useSaveDirectoryProfile() {
  const qc = useQueryClient()
  return useCallback(
    async (input: DirectoryProfileInput) => {
      await saveDirectoryProfileFn({ data: input })
      await Promise.all([
        refreshSession(qc),
        qc.invalidateQueries({ queryKey: tagKeys.mine }),
      ])
    },
    [qc]
  )
}

/** Every catalogue change refreshes the admin list and the pickers' cached suggestions. */
function useTagMutation<TInput>(run: (input: TInput) => Promise<unknown>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: run,
    onSuccess: () => qc.invalidateQueries({ queryKey: tagKeys.all }),
  })
}

export const useAddTag = () =>
  useTagMutation((data: { kind: TagKind; name: string }) => addTagFn({ data }))

export const useRenameTag = () =>
  useTagMutation((data: { id: string; name: string }) => renameTagFn({ data }))

export const useRetireTag = () =>
  useTagMutation((data: { id: string; retired: boolean }) =>
    retireTagFn({ data })
  )
