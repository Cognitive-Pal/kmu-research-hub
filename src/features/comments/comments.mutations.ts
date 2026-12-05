import { useMutation, useQueryClient } from "@tanstack/react-query"
import { addCommentFn } from "./comments.functions"
import { commentKeys } from "./comments.queries"
import type { CommentInput } from "@/domain/comments"

export function useAddComment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: CommentInput) => addCommentFn({ data }),
    onSuccess: (_r, v) =>
      qc.invalidateQueries({ queryKey: commentKeys.timeline(v.researchId) }),
  })
}
