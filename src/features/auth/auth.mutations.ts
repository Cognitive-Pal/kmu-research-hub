import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { signOutFn } from "./auth.functions"
import type { SignOutState } from "@/components/rh"

/** Sign out, forget every cached query and go to the sign-in page. The shell shows the pending state. */
export function useSignOut(): SignOutState {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const m = useMutation({
    mutationFn: () => signOutFn(),
    onSuccess: async () => {
      qc.clear()
      await navigate({ to: "/sign-in" })
    },
  })
  return {
    run: () => m.mutate(),
    // Stay pending through the navigation, so the page does not flash back.
    pending: m.isPending || m.isSuccess,
    failed: m.isError,
  }
}
