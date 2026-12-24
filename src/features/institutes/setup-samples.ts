import type { Setup } from "./setup.queries"

/** A live institute, the usual case, for a skeleton; with its name and code when already known. */
export function sampleSetup(
  instituteId: string,
  known?: { name: string; code: string }
): Setup {
  return {
    institute: {
      id: instituteId,
      name: known?.name ?? "Institute of Physical Medicine and Rehabilitation",
      code: known?.code ?? "IPMR",
      status: "constituent",
      city: "Peshawar",
      stage: "live",
      codeLocked: true,
      liveAt: new Date(2026, 11, 5),
    },
    checklist: { items: [], canGoLive: true },
    counts: {
      profileComplete: true,
      activePrograms: 3,
      supervisors: 12,
      archiveRecords: 0,
    },
  }
}
