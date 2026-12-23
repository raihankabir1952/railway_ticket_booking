import assert from "node:assert/strict";
import { test } from "node:test";

import type { BookingTicket } from "./ticket.service.ts";
import {
  formatDhakaDateTime,
  formatFare,
  formatJourneyDate,
  formatTime,
} from "./ticket.format.ts";
import { renderTicketPdf, TICKET_NOTES } from "./ticket.pdf.ts";

/**
 * PDFKit writes text operators as hex-encoded strings. Decode the content
 * streams so tests can assert the rendered text without a PDF parser.
 */
function extractPdfTokens(pdf: Buffer): string[] {
  const raw = pdf.toString("latin1");

  return [...raw.matchAll(/<([0-9A-Fa-f]+)>/g)].map((match) =>
    Buffer.from(match[1], "hex").toString("latin1"),
  );
}

function extractPdfText(pdf: Buffer): string {
  return extractPdfTokens(pdf).join("");
}

function makeTicket(overrides: Partial<BookingTicket> = {}): BookingTicket {
  return {
    bookingId: "691f1c2a4f8e5b00123456aa",
    bookingReference: "691f1c2a4f8e5b00123456aa",
    bookingStatus: "CONFIRMED",
    trainNumber: "701",
    trainName: "Subarna Express",
    fromStation: "Dhaka",
    toStation: "Chattogram",
    journeyDate: "2026-12-22",
    departureTime: "07:15",
    arrivalTime: "13:30",
    quantity: 2,
    coachLabel: null,
    passengerName: "Ayesha Rahman",
    passengerEmail: "ayesha@example.com",
    totalFareMinor: 25000,
    currency: "BDT",
    paymentStatus: "SUCCEEDED",
    transactionReference: "RAIL123456789",
    ...overrides,
  };
}

test("formats the generation time in Bangladesh local time", () => {
  assert.equal(
    formatDhakaDateTime(new Date("2026-12-22T17:25:00.000Z")),
    "22 Dec 2026, 11:25 PM",
  );
  assert.equal(
    formatDhakaDateTime(new Date("2026-12-22T03:05:00.000Z")),
    "22 Dec 2026, 09:05 AM",
  );
  // 19:30 UTC is already the next day in Dhaka (UTC+6).
  assert.equal(
    formatDhakaDateTime(new Date("2026-12-22T19:30:00.000Z")),
    "23 Dec 2026, 01:30 AM",
  );
  assert.equal(formatDhakaDateTime(new Date("invalid")), "Not available");
});

test("formats BDT fares from minor units", () => {
  assert.equal(formatFare(25000, "BDT"), "BDT 250.00");
  assert.equal(formatFare(123456789, "BDT"), "BDT 1,234,567.89");
  assert.equal(formatFare(5, "bdt"), "BDT 0.05");
  assert.equal(formatFare(0, "BDT"), "BDT 0.00");
});

test("formats journey dates and schedule times", () => {
  assert.equal(formatJourneyDate("2026-12-22"), "22 Dec 2026");
  assert.equal(formatJourneyDate("2026-02-30"), "Not available");
  assert.equal(formatJourneyDate(""), "Not available");

  assert.equal(formatTime("07:00"), "7:00 AM");
  assert.equal(formatTime("00:05"), "12:05 AM");
  assert.equal(formatTime("13:45"), "1:45 PM");
  assert.equal(formatTime("12:00"), "12:00 PM");
  assert.equal(formatTime(null), "Not available");
  assert.equal(formatTime("25:00"), "Not available");
});

test("renders the e-ticket PDF with all required sections", async () => {
  const pdf = await renderTicketPdf(makeTicket(), {
    generatedAt: new Date("2026-12-22T17:25:00.000Z"),
    compress: false,
  });

  assert.equal(pdf.subarray(0, 5).toString("latin1"), "%PDF-");

  const content = extractPdfText(pdf);

  const expectedTexts = [
    "Railway Express",
    "E-TICKET",
    "CONFIRMED",
    "TRAIN NUMBER",
    "701",
    "Subarna Express",
    "FROM",
    "TO",
    "Dhaka",
    "Chattogram",
    "JOURNEY DETAILS",
    "JOURNEY DATE",
    "22 Dec 2026",
    "DEPARTURE TIME",
    "7:15 AM",
    "ARRIVAL TIME",
    "1:30 PM",
    "TICKET QUANTITY",
    "2 Tickets",
    "PASSENGER DETAILS",
    "PASSENGER NAME",
    "Ayesha Rahman",
    "PASSENGER EMAIL",
    "ayesha@example.com",
    "PAYMENT DETAILS",
    "TOTAL FARE",
    "BDT 250.00",
    "PAYMENT STATUS",
    "SUCCEEDED",
    "TRANSACTION REFERENCE",
    "RAIL123456789",
    "IMPORTANT NOTES & DISCLAIMER",
    ...TICKET_NOTES.flatMap((note) => [note.title, note.body]),
    "Thank you for travelling with Bangladesh Railway!",
    "Please keep this ticket for your journey.",
    "Download Date & Time:",
    "22 Dec 2026, 11:25 PM",
  ];

  for (const expected of expectedTexts) {
    assert.ok(
      content.includes(expected),
      `Expected PDF to include "${expected}"`,
    );
  }
});

test("renders the actual selected coach label when present", async () => {
  const coachPdf = await renderTicketPdf(makeTicket({ coachLabel: "D" }), {
    generatedAt: new Date("2026-12-22T17:25:00.000Z"),
    compress: false,
  });

  const content = extractPdfText(coachPdf);

  assert.ok(content.includes("COACH"));
  assert.ok(content.includes("COACHD"));
  assert.ok(content.includes("Subarna Express"));
  assert.ok(content.includes("Dhaka"));
  assert.ok(content.includes("Chattogram"));
  assert.ok(content.includes("22 Dec 2026"));
  assert.ok(content.includes("7:15 AM"));
  assert.ok(content.includes("1:30 PM"));
  assert.ok(content.includes("2 Tickets"));
  assert.ok(content.includes("Ayesha Rahman"));
  assert.ok(content.includes("ayesha@example.com"));
  assert.ok(content.includes("BDT 250.00"));
  assert.ok(content.includes("SUCCEEDED"));
  assert.ok(content.includes("RAIL123456789"));
  assert.ok(content.includes("22 Dec 2026, 11:25 PM"));
});

test("omits the coach field and still generates legacy tickets", async () => {
  const legacyPdf = await renderTicketPdf(makeTicket(), {
    generatedAt: new Date("2026-12-22T17:25:00.000Z"),
    compress: false,
  });

  assert.equal(legacyPdf.subarray(0, 5).toString("latin1"), "%PDF-");

  const content = extractPdfText(legacyPdf);

  assert.equal(content.includes("COACH"), false);
  assert.equal(content.includes("Coach"), false);
  assert.ok(content.includes("Subarna Express"));
  assert.ok(content.includes("22 Dec 2026"));
  assert.ok(content.includes("Ayesha Rahman"));
  assert.ok(content.includes("BDT 250.00"));
  assert.ok(content.includes("SUCCEEDED"));
  assert.ok(content.includes("22 Dec 2026, 11:25 PM"));
});

test("omits the transaction reference row when the payment has none", async () => {
  const pdf = await renderTicketPdf(
    makeTicket({ transactionReference: null }),
    {
      generatedAt: new Date("2026-12-22T17:25:00.000Z"),
      compress: false,
    },
  );

  const content = extractPdfText(pdf);

  assert.ok(!content.includes("TRANSACTION REFERENCE"));
  assert.ok(content.includes("TOTAL FARE"));
  assert.ok(content.includes("PAYMENT STATUS"));
});
