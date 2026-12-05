import { useMutation } from "@tanstack/react-query"
import { pdfDownloadFn } from "./library.functions"

/** Asks for a 5-minute link and opens it, so the browser downloads the thesis. */
export function usePdfDownload() {
  return useMutation({
    mutationFn: (researchId: string) => pdfDownloadFn({ data: { researchId } }),
    onSuccess: ({ url }) => window.location.assign(url),
  })
}
