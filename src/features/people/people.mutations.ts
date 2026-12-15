import { useMutation } from "@tanstack/react-query"
import { sendMessageFn } from "./people.functions"
import type { ContactInput } from "@/domain/directory"

export const useSendMessage = () =>
  useMutation({
    mutationFn: (data: ContactInput) => sendMessageFn({ data }),
  })
