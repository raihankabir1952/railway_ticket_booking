const DHAKA_TIME_ZONE = "Asia/Dhaka";

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/**
 * Formats an instant in Bangladesh local time.
 * Example: "22 Dec 2026, 11:25 PM".
 */
export function formatDhakaDateTime(date: Date): string {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return "Not available";
  }

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: DHAKA_TIME_ZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(date);

  const readPart = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${readPart("day")} ${readPart("month")} ${readPart("year")}, ${readPart("hour")}:${readPart("minute")} ${readPart("dayPeriod").toUpperCase()}`;
}

/**
 * Formats a stored calendar date ("YYYY-MM-DD") without applying any
 * timezone shift. Example: "22 Dec 2026".
 */
export function formatJourneyDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return "Not available";
  }

  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return "Not available";
  }

  return `${String(day).padStart(2, "0")} ${MONTH_NAMES[month - 1]} ${year}`;
}

/** Formats a stored "HH:MM" 24-hour time. Example: "7:00 AM". */
export function formatTime(value: string | null | undefined): string {
  if (!value || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    return "Not available";
  }

  const [hours, minutes] = value.split(":").map(Number);
  const period = hours >= 12 ? "PM" : "AM";
  const displayHour = hours % 12 || 12;

  return `${displayHour}:${String(minutes).padStart(2, "0")} ${period}`;
}

/**
 * Formats an amount stored in minor units using the currency stored on
 * the payment record. Example: formatFare(25000, "BDT") -> "BDT 250.00".
 */
export function formatFare(amountMinor: number, currency: string): string {
  if (!Number.isSafeInteger(amountMinor)) {
    return "Not available";
  }

  const normalizedCurrency = currency.trim().toUpperCase() || "BDT";
  const formattedAmount = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amountMinor / 100);

  return `${normalizedCurrency} ${formattedAmount}`;
}
