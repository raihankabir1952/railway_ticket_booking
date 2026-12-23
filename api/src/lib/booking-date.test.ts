import assert from "node:assert/strict";
import { test } from "node:test";
import {
    addCalendarDays,
    getBookingDateWindow,
    getDhakaToday,
    isCalendarDate,
    validateBookingJourneyDate,
} from "./booking-date.ts";

test("derives the booking window from the Asia/Dhaka calendar date across UTC midnight", () => {
    const beforeDhakaMidnight = new Date("2026-12-23T17:59:59.999Z");

    assert.equal(getDhakaToday(beforeDhakaMidnight), "2026-12-23");
    assert.deepEqual(getBookingDateWindow(beforeDhakaMidnight), {
        today: "2026-12-23",
        maxDate: "2026-12-29",
    });

    const atDhakaMidnight = new Date("2026-12-23T18:00:00.000Z");

    assert.equal(getDhakaToday(atDhakaMidnight), "2026-12-24");
    assert.deepEqual(getBookingDateWindow(atDhakaMidnight), {
        today: "2026-12-24",
        maxDate: "2026-12-30",
    });
});

test("validates today, today + 6, today + 7, yesterday, and invalid dates", () => {
    // 2026-12-23 16:00 in Asia/Dhaka.
    const referenceDate = new Date("2026-12-23T10:00:00.000Z");

    assert.deepEqual(
        validateBookingJourneyDate("2026-12-23", referenceDate),
        {
            status: "valid",
            today: "2026-12-23",
            maxDate: "2026-12-29",
        },
    );
    assert.deepEqual(
        validateBookingJourneyDate("2026-12-29", referenceDate),
        {
            status: "valid",
            today: "2026-12-23",
            maxDate: "2026-12-29",
        },
    );
    assert.deepEqual(
        validateBookingJourneyDate("2026-12-30", referenceDate),
        {
            status: "beyond-window",
            today: "2026-12-23",
            maxDate: "2026-12-29",
        },
    );
    assert.deepEqual(
        validateBookingJourneyDate("2026-12-22", referenceDate),
        {
            status: "past",
            today: "2026-12-23",
            maxDate: "2026-12-29",
        },
    );
    assert.deepEqual(
        validateBookingJourneyDate("2026-02-30", referenceDate),
        { status: "invalid-date" },
    );
    assert.deepEqual(
        validateBookingJourneyDate("23-12-2026", referenceDate),
        { status: "invalid-date" },
    );

    assert.equal(isCalendarDate("2026-02-28"), true);
    assert.equal(isCalendarDate("2026-02-29"), false);
});

test("rolls the booking window across month and year boundaries", () => {
    const monthReference = new Date("2026-01-28T10:00:00.000Z");

    assert.deepEqual(getBookingDateWindow(monthReference), {
        today: "2026-01-28",
        maxDate: "2026-02-03",
    });
    assert.equal(
        validateBookingJourneyDate("2026-02-03", monthReference).status,
        "valid",
    );
    assert.equal(
        validateBookingJourneyDate("2026-02-04", monthReference).status,
        "beyond-window",
    );

    const yearReference = new Date("2026-12-29T10:00:00.000Z");

    assert.deepEqual(getBookingDateWindow(yearReference), {
        today: "2026-12-29",
        maxDate: "2027-01-04",
    });
    assert.equal(
        validateBookingJourneyDate("2027-01-04", yearReference).status,
        "valid",
    );
    assert.equal(
        validateBookingJourneyDate("2027-01-05", yearReference).status,
        "beyond-window",
    );

    // 2027-01-01 00:30 in Asia/Dhaka, still 2026-12-31 in UTC.
    const newYearReference = new Date("2026-12-31T18:30:00.000Z");

    assert.deepEqual(getBookingDateWindow(newYearReference), {
        today: "2027-01-01",
        maxDate: "2027-01-07",
    });
    assert.equal(addCalendarDays("2026-12-31", 1), "2027-01-01");
});
