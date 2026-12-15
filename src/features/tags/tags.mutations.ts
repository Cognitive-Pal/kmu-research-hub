import { useQueryClient } from "@tanstack/react-query"
import { useCallback } from "react"
import { refreshSession } from "@/features/auth/auth.queries"
import { saveDirectoryProfileFn } from "./tags.functions"
import { tagKeys } from "./tags.queries"
import type { DirectoryProfileInput } from "@/domain/tags"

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
