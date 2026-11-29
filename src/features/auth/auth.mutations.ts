import { useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { signOutFn } from "./auth.functions"

export function useSignOut() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  return async () => {
    await signOutFn()
    qc.clear()
    await navigate({ to: "/sign-in" })
  }
}
