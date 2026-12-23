const DHAKA_TIME_ZONE = "Asia/Dhaka";
const CALENDAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const BOOKING_WINDOW_DAYS = 7;
export const BOOKING_ADVANCE_DAYS = BOOKING_WINDOW_DAYS - 1;

export interface BookingDateWindow {
    today: string;
    maxDate: string;
}

export type BookingJourneyDateValidation =
    | ({ status: "valid" } & BookingDateWindow)
    | { status: "invalid-date" }
    | ({ status: "past" } & BookingDateWindow)
    | ({ status: "beyond-window" } & BookingDateWindow);

export function isCalendarDate(value: string): boolean {
    if (
        typeof value !== "string" ||
        !CALENDAR_DATE_PATTERN.test(value)
    ) {
        return false;
    }

    const [year, month, day] = value.split("-").map(Number);
    const parsed = new Date(Date.UTC(year, month - 1, day));

    return (
        parsed.getUTCFullYear() === year &&
        parsed.getUTCMonth() === month - 1 &&
        parsed.getUTCDate() === day
    );
}

export function getDhakaToday(referenceDate: Date = new Date()): string {
    const parts = new Intl.DateTimeFormat("en", {
        timeZone: DHAKA_TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(referenceDate);

    const part = (type: "year" | "month" | "day") =>
        parts.find((item) => item.type === type)?.value ?? "";

    return `${part("year")}-${part("month")}-${part("day")}`;
}

export function addCalendarDays(date: string, days: number): string {
    if (!isCalendarDate(date) || !Number.isInteger(days)) {
        throw new RangeError("Invalid calendar date or day offset.");
    }

    const [year, month, day] = date.split("-").map(Number);
    const shifted = new Date(Date.UTC(year, month - 1, day + days));

    const shiftedYear = String(shifted.getUTCFullYear()).padStart(4, "0");
    const shiftedMonth = String(shifted.getUTCMonth() + 1).padStart(2, "0");
    const shiftedDay = String(shifted.getUTCDate()).padStart(2, "0");

    return `${shiftedYear}-${shiftedMonth}-${shiftedDay}`;
}

export function getBookingDateWindow(
    referenceDate: Date = new Date(),
): BookingDateWindow {
    const today = getDhakaToday(referenceDate);

    return {
        today,
        maxDate: addCalendarDays(today, BOOKING_ADVANCE_DAYS),
    };
}

export function validateBookingJourneyDate(
    journeyDate: string,
    referenceDate: Date = new Date(),
): BookingJourneyDateValidation {
    if (!isCalendarDate(journeyDate)) {
        return { status: "invalid-date" };
    }

    const bookingWindow = getBookingDateWindow(referenceDate);

    if (journeyDate < bookingWindow.today) {
        return { status: "past", ...bookingWindow };
    }

    if (journeyDate > bookingWindow.maxDate) {
        return { status: "beyond-window", ...bookingWindow };
    }

    return { status: "valid", ...bookingWindow };
}
