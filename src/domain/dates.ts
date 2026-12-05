const TZ = "Asia/Karachi"
const year = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, year: "numeric" })
const list = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  day: "numeric",
  month: "short",
  year: "numeric",
})
const record = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  day: "numeric",
  month: "long",
  year: "numeric",
})

const dateTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
})

export const karachiYear = (d: Date) => Number(year.format(d))
export const formatListDate = (d: Date) => list.format(d)
export const formatRecordDate = (d: Date) => record.format(d)
/** "5 Dec 2026, 14:03" in Karachi time. For logs. */
export const formatDateTime = (d: Date) => dateTime.format(d)

const dayMonth = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  day: "numeric",
  month: "short",
})

/** "today" or a short date like "25 Nov", in Karachi time. For lists. */
export const dayLabel = (d: Date, now: Date) =>
  list.format(d) === list.format(now) ? "today" : dayMonth.format(d)

const DAY_MS = 86_400_000

/** Whole days between two moments. */
export const daysBetween = (from: Date, to: Date) =>
  Math.floor((to.getTime() - from.getTime()) / DAY_MS)

/** "today", "yesterday" or "5 days ago". For how long something has waited. */
export function ageLabel(from: Date, now: Date): string {
  const days = daysBetween(from, now)
  if (days < 1) return "today"
  if (days === 1) return "yesterday"
  return `${days} days ago`
}
