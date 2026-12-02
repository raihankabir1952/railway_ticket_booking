export function getDhakaToday(): string {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date())
  const part = (type: "year" | "month" | "day") =>
    parts.find((item) => item.type === type)?.value ?? ""

  return `${part("year")}-${part("month")}-${part("day")}`
}

export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split("-").map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

export function formatJourneyDate(value: string): string {
  if (!isCalendarDate(value)) return "Date not available"
  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "long",
    timeZone: "Asia/Dhaka",
  }).format(new Date(`${value}T00:00:00+06:00`))
}
