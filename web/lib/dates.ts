export const BOOKING_WINDOW_DAYS = 7

export interface BookingDateWindow {
  today: string
  maxDate: string
}

export function getDhakaToday(referenceDate: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(referenceDate)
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

export function addCalendarDays(value: string, days: number): string {
  if (!isCalendarDate(value) || !Number.isInteger(days)) {
    throw new RangeError("Invalid calendar date or day offset.")
  }

  const [year, month, day] = value.split("-").map(Number)
  const shifted = new Date(Date.UTC(year, month - 1, day + days))

  const shiftedYear = String(shifted.getUTCFullYear()).padStart(4, "0")
  const shiftedMonth = String(shifted.getUTCMonth() + 1).padStart(2, "0")
  const shiftedDay = String(shifted.getUTCDate()).padStart(2, "0")

  return `${shiftedYear}-${shiftedMonth}-${shiftedDay}`
}

export function getDhakaBookingWindow(
  referenceDate: Date = new Date(),
): BookingDateWindow {
  const today = getDhakaToday(referenceDate)

  return {
    today,
    maxDate: addCalendarDays(today, BOOKING_WINDOW_DAYS - 1),
  }
}

export function getBookingDateError(
  value: string,
  referenceDate: Date = new Date(),
): string {
  if (!value) return "Choose a journey date."
  if (!isCalendarDate(value)) return "Enter a valid journey date."

  const { today, maxDate } = getDhakaBookingWindow(referenceDate)

  if (value < today) return "Journey date cannot be in the past."

  if (value > maxDate) {
    return `Journey date must be within the 7-day booking window (${today} through ${maxDate}).`
  }

  return ""
}

export function formatJourneyDate(value: string): string {
  if (!isCalendarDate(value)) return "Date not available"
  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "long",
    timeZone: "Asia/Dhaka",
  }).format(new Date(`${value}T00:00:00+06:00`))
}
