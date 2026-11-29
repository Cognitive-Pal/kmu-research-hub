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

export const karachiYear = (d: Date) => Number(year.format(d))
export const formatListDate = (d: Date) => list.format(d)
export const formatRecordDate = (d: Date) => record.format(d)

const dayMonth = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  day: "numeric",
  month: "short",
})

/** "today" or a short date like "25 Nov", in Karachi time. For lists. */
export const dayLabel = (d: Date, now: Date) =>
  list.format(d) === list.format(now) ? "today" : dayMonth.format(d)
