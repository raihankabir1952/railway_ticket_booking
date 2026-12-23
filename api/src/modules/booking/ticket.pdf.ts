import PDFDocument from "pdfkit";

import type { BookingTicket } from "./ticket.service.ts";
import {
  formatDhakaDateTime,
  formatFare,
  formatJourneyDate,
  formatTime,
} from "./ticket.format.ts";

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;

const COLORS = {
  navy: "#142B45",
  accent: "#35C77A",
  accentText: "#208B53",
  background: "#F4F7FA",
  white: "#FFFFFF",
  body: "#475569",
  muted: "#64748B",
  border: "#DCE5EC",
  headerMuted: "#A9BED2",
  headerLine: "#2C4560",
  headerBadgeFill: "#1D3A55",
} as const;

const CARD = {
  x: 32,
  y: 28,
  width: PAGE_WIDTH - 64,
  height: PAGE_HEIGHT - 56,
};

const CONTENT_X = 54;
const CONTENT_RIGHT = PAGE_WIDTH - CONTENT_X;
const CONTENT_WIDTH = CONTENT_RIGHT - CONTENT_X;

export const TICKET_NOTES = [
  {
    title: "Valid Ticket",
    body: "This e-ticket is valid only for the booking and journey details mentioned above.",
  },
  {
    title: "Passenger Verification",
    body: "Passengers may be required to show valid identification during ticket verification.",
  },
  {
    title: "Arrival Time",
    body: "Passengers are advised to arrive at the departure station at least 30 minutes before departure.",
  },
  {
    title: "Ticket Status",
    body: "This ticket is valid only while the booking remains confirmed and the payment is successful.",
  },
] as const;

function fitFontSize(
  doc: PDFKit.PDFDocument,
  text: string,
  font: string,
  maxSize: number,
  minSize: number,
  maxWidth: number,
): number {
  doc.font(font);
  let size = maxSize;

  while (size > minSize) {
    doc.fontSize(size);
    if (doc.widthOfString(text) <= maxWidth) break;
    size -= 0.5;
  }

  doc.fontSize(size);
  return size;
}

function drawRightText(
  doc: PDFKit.PDFDocument,
  text: string,
  rightX: number,
  y: number,
): void {
  const width = doc.widthOfString(text);
  doc.text(text, rightX - width, y, { lineBreak: false });
}

function drawPill(
  doc: PDFKit.PDFDocument,
  text: string,
  rightX: number,
  y: number,
  options: {
    width: number;
    height: number;
    fill: string;
    textColor: string;
    stroke?: string;
  },
): void {
  const x = rightX - options.width;

  doc.save();
  doc.roundedRect(x, y, options.width, options.height, options.height / 2);
  doc.fillColor(options.fill).fill();

  if (options.stroke) {
    doc.lineWidth(0.8)
      .strokeColor(options.stroke)
      .roundedRect(x, y, options.width, options.height, options.height / 2)
      .stroke();
  }

  doc
    .font("Helvetica-Bold")
    .fontSize(7.5)
    .fillColor(options.textColor)
    .text(text, x, y + (options.height - 9) / 2, {
      width: options.width,
      align: "center",
      lineBreak: false,
    });

  doc.restore();
}

function drawSectionHeading(
  doc: PDFKit.PDFDocument,
  label: string,
  y: number,
): void {
  doc
    .font("Helvetica-Bold")
    .fontSize(8.5)
    .fillColor(COLORS.navy)
    .text(label.toUpperCase(), CONTENT_X, y, {
      characterSpacing: 0.8,
      lineBreak: false,
    });
}

function drawHeader(doc: PDFKit.PDFDocument, ticket: BookingTicket): void {
  const x = CONTENT_X;
  const y = 46;
  const width = CONTENT_WIDTH;
  const height = 132;
  const padding = 20;
  const rightX = x + width - padding;

  doc.roundedRect(x, y, width, height, 12).fill(COLORS.navy);

  // Brand mark and name
  doc.roundedRect(x + padding, y + 15, 22, 22, 6).fill(COLORS.accent);
  doc
    .font("Helvetica-Bold")
    .fontSize(13)
    .fillColor(COLORS.navy)
    .text("R", x + padding, y + 20, {
      width: 22,
      align: "center",
      lineBreak: false,
    });

  doc
    .font("Helvetica-Bold")
    .fontSize(11.5)
    .fillColor(COLORS.white)
    .text("Railway Express", x + padding + 30, y + 19, { lineBreak: false });

  // Badges
  const badgeY = y + 16;
  const badgeHeight = 20;
  const confirmedWidth = 82;
  const eticketWidth = 62;
  const badgeGap = 8;

  drawPill(doc, "CONFIRMED", rightX, badgeY, {
    width: confirmedWidth,
    height: badgeHeight,
    fill: COLORS.headerBadgeFill,
    textColor: COLORS.accent,
    stroke: COLORS.accent,
  });

  drawPill(doc, "E-TICKET", rightX - confirmedWidth - badgeGap, badgeY, {
    width: eticketWidth,
    height: badgeHeight,
    fill: COLORS.accent,
    textColor: COLORS.navy,
  });

  // Divider between brand row and train identity
  doc
    .save()
    .lineWidth(0.7)
    .strokeColor(COLORS.headerLine)
    .moveTo(x + padding, y + 50)
    .lineTo(rightX, y + 50)
    .stroke()
    .restore();

  // Reserve space for the coach card so long train identities never overlap it.
  const coachWidth = 106;
  const coachGap = 14;
  const hasCoach = Boolean(ticket.coachLabel);
  const trainTextWidth =
    width - padding * 2 - (hasCoach ? coachWidth + coachGap : 0);

  // Main focus: train number then train name
  doc
    .font("Helvetica-Bold")
    .fontSize(7.5)
    .fillColor(COLORS.headerMuted)
    .text("TRAIN NUMBER", x + padding, y + 58, {
      characterSpacing: 0.8,
      lineBreak: false,
    });

  const trainNumber = ticket.trainNumber || "N/A";
  fitFontSize(
    doc,
    trainNumber,
    "Helvetica-Bold",
    32,
    20,
    trainTextWidth,
  );
  doc
    .fillColor(COLORS.white)
    .text(trainNumber, x + padding, y + 69, { lineBreak: false });

  const trainName = ticket.trainName || "Unknown Train";
  fitFontSize(
    doc,
    trainName,
    "Helvetica-Bold",
    15,
    10,
    trainTextWidth,
  );
  doc
    .fillColor(COLORS.accent)
    .text(trainName, x + padding, y + 106, { lineBreak: false });

  if (hasCoach && ticket.coachLabel) {
    const coachX = rightX - coachWidth;
    const coachY = y + 58;
    const coachHeight = 56;
    const coachPadding = 10;

    doc
      .roundedRect(coachX, coachY, coachWidth, coachHeight, 9)
      .fill(COLORS.accent);

    doc
      .font("Helvetica-Bold")
      .fontSize(7.5)
      .fillColor(COLORS.navy)
      .text("COACH", coachX, coachY + 10, {
        width: coachWidth,
        align: "center",
        characterSpacing: 0.8,
        lineBreak: false,
      });

    fitFontSize(
      doc,
      ticket.coachLabel,
      "Helvetica-Bold",
      22,
      12,
      coachWidth - coachPadding * 2,
    );
    doc
      .fillColor(COLORS.navy)
      .text(ticket.coachLabel, coachX, coachY + 25, {
        width: coachWidth,
        align: "center",
        lineBreak: false,
      });
  }
}

function drawJourneyDestination(
  doc: PDFKit.PDFDocument,
  ticket: BookingTicket,
): void {
  const y = 194;
  const height = 74;
  const padding = 20;
  const columnWidth = 186;

  doc
    .roundedRect(CONTENT_X, y, CONTENT_WIDTH, height, 10)
    .fill(COLORS.background);

  const fromX = CONTENT_X + padding;
  const toRightX = CONTENT_RIGHT - padding;

  doc
    .font("Helvetica-Bold")
    .fontSize(7.5)
    .fillColor(COLORS.muted)
    .text("FROM", fromX, y + 14, {
      characterSpacing: 0.7,
      lineBreak: false,
    });

  doc
    .font("Helvetica-Bold")
    .fontSize(7.5)
    .fillColor(COLORS.muted)
    .text("TO", toRightX - columnWidth, y + 14, {
      width: columnWidth,
      align: "right",
      characterSpacing: 0.7,
      lineBreak: false,
    });

  const fromStation = ticket.fromStation || "Not available";
  fitFontSize(doc, fromStation, "Helvetica-Bold", 17, 11, columnWidth);
  doc
    .fillColor(COLORS.navy)
    .text(fromStation, fromX, y + 30, { lineBreak: false });

  const toStation = ticket.toStation || "Not available";
  fitFontSize(doc, toStation, "Helvetica-Bold", 17, 11, columnWidth);
  doc.fillColor(COLORS.navy);
  drawRightText(doc, toStation, toRightX, y + 30);

  // Direction arrow between origin and destination
  const arrowStartX = CONTENT_X + padding + columnWidth + 12;
  const arrowEndX = toRightX - columnWidth - 12;
  const arrowY = y + 44;

  if (arrowEndX > arrowStartX + 10) {
    doc
      .save()
      .lineWidth(2)
      .strokeColor(COLORS.accent)
      .moveTo(arrowStartX, arrowY)
      .lineTo(arrowEndX - 6, arrowY)
      .stroke()
      .fillColor(COLORS.accent)
      .moveTo(arrowEndX, arrowY)
      .lineTo(arrowEndX - 8, arrowY - 5)
      .lineTo(arrowEndX - 8, arrowY + 5)
      .closePath()
      .fill()
      .restore();
  }
}

interface DetailTile {
  label: string;
  value: string;
}

function drawDetailTiles(
  doc: PDFKit.PDFDocument,
  tiles: readonly DetailTile[],
  y: number,
  height: number,
  gap: number,
  valueColor: string = COLORS.navy,
  valueFontSize: number = 11.5,
): void {
  const tileWidth = (CONTENT_WIDTH - gap * (tiles.length - 1)) / tiles.length;

  tiles.forEach((tile, index) => {
    const x = CONTENT_X + index * (tileWidth + gap);

    doc.roundedRect(x, y, tileWidth, height, 8).fill(COLORS.background);

    const upperLabel = tile.label.toUpperCase();
    const labelFontSize = fitFontSize(
      doc,
      upperLabel,
      "Helvetica-Bold",
      7,
      5.5,
      tileWidth - 20,
    );
    doc
      .font("Helvetica-Bold")
      .fontSize(labelFontSize)
      .fillColor(COLORS.muted)
      .text(upperLabel, x + 10, y + 10, {
        width: tileWidth - 20,
        characterSpacing: 0.5,
        lineBreak: false,
      });

    fitFontSize(
      doc,
      tile.value,
      "Helvetica-Bold",
      valueFontSize,
      7.5,
      tileWidth - 20,
    );
    doc
      .fillColor(valueColor)
      .text(tile.value, x + 10, y + 24, {
        width: tileWidth - 20,
        lineBreak: false,
      });
  });
}

function drawJourneyDetails(
  doc: PDFKit.PDFDocument,
  ticket: BookingTicket,
): void {
  drawSectionHeading(doc, "Journey Details", 284);

  const quantityLabel = `${ticket.quantity} ${
    ticket.quantity === 1 ? "Ticket" : "Tickets"
  }`;

  const tiles: DetailTile[] = [
    { label: "Journey Date", value: formatJourneyDate(ticket.journeyDate) },
    { label: "Departure Time", value: formatTime(ticket.departureTime) },
    { label: "Arrival Time", value: formatTime(ticket.arrivalTime) },
    { label: "Ticket Quantity", value: quantityLabel },
  ];

  drawDetailTiles(doc, tiles, 297, 54, 10);
}

function drawPassengerDetails(
  doc: PDFKit.PDFDocument,
  ticket: BookingTicket,
): void {
  drawSectionHeading(doc, "Passenger Details", 367);

  const y = 380;
  const height = 46;
  const padding = 20;
  const emailX = 270;
  const emailWidth = CONTENT_RIGHT - padding - emailX;
  const nameX = CONTENT_X + padding;
  const nameWidth = emailX - 10 - nameX;

  doc
    .roundedRect(CONTENT_X, y, CONTENT_WIDTH, height, 8)
    .fill(COLORS.background);

  doc
    .font("Helvetica-Bold")
    .fontSize(7)
    .fillColor(COLORS.muted)
    .text("PASSENGER NAME", nameX, y + 9, {
      characterSpacing: 0.5,
      lineBreak: false,
    });

  fitFontSize(doc, ticket.passengerName, "Helvetica-Bold", 11.5, 8, nameWidth);
  doc
    .fillColor(COLORS.navy)
    .text(ticket.passengerName, nameX, y + 23, {
      width: nameWidth,
      lineBreak: false,
    });

  doc
    .font("Helvetica-Bold")
    .fontSize(7)
    .fillColor(COLORS.muted)
    .text("PASSENGER EMAIL", emailX, y + 9, {
      characterSpacing: 0.5,
      lineBreak: false,
    });

  fitFontSize(
    doc,
    ticket.passengerEmail,
    "Helvetica-Bold",
    11.5,
    8,
    emailWidth,
  );
  doc
    .fillColor(COLORS.navy)
    .text(ticket.passengerEmail, emailX, y + 23, {
      width: emailWidth,
      lineBreak: false,
    });
}

function drawPaymentDetails(
  doc: PDFKit.PDFDocument,
  ticket: BookingTicket,
): void {
  drawSectionHeading(doc, "Payment Details", 442);

  const tiles: DetailTile[] = [
    {
      label: "Total Fare",
      value: formatFare(ticket.totalFareMinor, ticket.currency),
    },
    { label: "Payment Status", value: ticket.paymentStatus },
  ];

  if (ticket.transactionReference) {
    tiles.push({
      label: "Transaction Reference",
      value: ticket.transactionReference,
    });
  }

  drawDetailTiles(doc, tiles, 455, 54, 10);
}

function drawImportantNotes(
  doc: PDFKit.PDFDocument,
  notesTop: number,
): number {
  drawSectionHeading(doc, "Important Notes & Disclaimer", notesTop);

  const panelY = notesTop + 14;
  const panelPaddingTop = 14;
  const panelPaddingBottom = 14;
  const textX = CONTENT_X + 30;
  const textWidth = CONTENT_X + CONTENT_WIDTH - 16 - textX;
  const itemGap = 6;

  // Measure with the wider bold face so the panel always fits the wrapped
  // mixed bold/regular paragraphs.
  doc.font("Helvetica-Bold").fontSize(8.5);
  const itemHeights = TICKET_NOTES.map(
    (note) =>
      doc.heightOfString(`${note.title}: ${note.body}`, {
        width: textWidth,
      }) + 1,
  );
  const panelHeight =
    panelPaddingTop +
    itemHeights.reduce((total, height) => total + height, 0) +
    itemGap * (TICKET_NOTES.length - 1) +
    panelPaddingBottom;

  doc
    .roundedRect(CONTENT_X, panelY, CONTENT_WIDTH, panelHeight, 10)
    .fill(COLORS.background);

  let y = panelY + panelPaddingTop;

  TICKET_NOTES.forEach((note, index) => {
    doc.circle(CONTENT_X + 20, y + 5, 2.2).fill(COLORS.accent);

    doc
      .font("Helvetica-Bold")
      .fontSize(8.5)
      .fillColor(COLORS.navy)
      .text(`${note.title}: `, textX, y, {
        continued: true,
        width: textWidth,
      });

    doc
      .font("Helvetica")
      .fillColor(COLORS.body)
      .text(note.body, { width: textWidth });

    y += itemHeights[index] + itemGap;
  });

  return panelY + panelHeight;
}

function drawFooter(
  doc: PDFKit.PDFDocument,
  generatedAt: Date,
): void {
  const dividerY = 728;
  const padding = 20;

  doc
    .save()
    .lineWidth(0.8)
    .strokeColor(COLORS.border)
    .moveTo(CONTENT_X, dividerY)
    .lineTo(CONTENT_RIGHT, dividerY)
    .stroke()
    .restore();

  doc
    .font("Helvetica-Bold")
    .fontSize(11.5)
    .fillColor(COLORS.navy)
    .text("Thank you for travelling with Bangladesh Railway!", CONTENT_X, dividerY + 15, {
      lineBreak: false,
    });

  doc
    .font("Helvetica")
    .fontSize(8.5)
    .fillColor(COLORS.muted)
    .text("Please keep this ticket for your journey.", CONTENT_X, dividerY + 33, {
      lineBreak: false,
    });

  const downloadedLabel = "Download Date & Time: ";
  const downloadedValue = formatDhakaDateTime(generatedAt);
  const labelWidth = doc
    .font("Helvetica-Bold")
    .fontSize(8.5)
    .widthOfString(downloadedLabel);
  const valueWidth = doc
    .font("Helvetica")
    .fontSize(8.5)
    .widthOfString(downloadedValue);
  const totalWidth = labelWidth + valueWidth;
  const rightX = CONTENT_RIGHT - padding;
  const stampX = rightX - totalWidth;
  const stampY = 782;

  doc
    .font("Helvetica-Bold")
    .fillColor(COLORS.navy)
    .text(downloadedLabel, stampX, stampY, { lineBreak: false });
  doc
    .font("Helvetica")
    .fillColor(COLORS.body)
    .text(downloadedValue, stampX + labelWidth, stampY, { lineBreak: false });
}

function drawTicket(
  doc: PDFKit.PDFDocument,
  ticket: BookingTicket,
  generatedAt: Date,
): void {
  // Page and card background
  doc.rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT).fill(COLORS.background);

  doc.roundedRect(CARD.x, CARD.y, CARD.width, CARD.height, 16).fill(COLORS.white);
  doc
    .save()
    .lineWidth(0.8)
    .strokeColor(COLORS.border)
    .roundedRect(CARD.x, CARD.y, CARD.width, CARD.height, 16)
    .stroke()
    .restore();

  drawHeader(doc, ticket);
  drawJourneyDestination(doc, ticket);
  drawJourneyDetails(doc, ticket);
  drawPassengerDetails(doc, ticket);
  drawPaymentDetails(doc, ticket);
  drawImportantNotes(doc, 524);
  drawFooter(doc, generatedAt);
}

export interface RenderTicketOptions {
  generatedAt?: Date;
  compress?: boolean;
}

export function renderTicketPdf(
  ticket: BookingTicket,
  options: RenderTicketOptions = {},
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const generatedAt = options.generatedAt ?? new Date();
    const doc = new PDFDocument({
      size: "A4",
      margin: 0,
      compress: options.compress ?? true,
      info: {
        Title: `Railway Express E-Ticket - ${ticket.trainNumber} ${ticket.trainName}`,
        Author: "Railway Express",
        Subject: "Train E-Ticket",
      },
    });

    const chunks: Buffer[] = [];

    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    try {
      drawTicket(doc, ticket, generatedAt);
      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}
