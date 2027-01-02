
import type { Paginated } from "@/types/pagination";
import { DEFAULT_PAGE_LIMIT, toPaginated } from "@/lib/api/pagination";
import { authenticatedFetch } from "@/lib/api/auth-fetch";
import { getApiBaseUrl } from "@/lib/api/base-url";

const apiBaseUrl = getApiBaseUrl();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function buildListParams(
  options: Record<string, string | number | undefined>,
): URLSearchParams {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(options)) {
    if (value !== undefined && value !== "") {
      params.set(key, String(value));
    }
  }

  return params;
}

interface CreateBookingInput {
  trainId: string;
  fromStation: string;
  toStation: string;
  journeyDate: string;
  quantity: number;
  coachKey?: string;
}

export interface CoachAvailability {
  key: string;
  label: string;
  capacity: number;
  bookedSeats: number;
  availableSeats: number;
}

export interface AvailabilityResponse {
  status: "success";
  capacity: number;
  bookedSeats: number;
  availableSeats: number;
  coaches: CoachAvailability[];
  journeyDate: string;
  fromStation: string;
  toStation: string;
}

interface ApiResponse {
  message?: string;
  data?: {
    _id?: string;
    paymentId?: string;
    gatewayPageURL?: string;
  };
}

async function getApiError(response: Response): Promise<string> {
  try {
    const payload: unknown = await response.json();

    if (isRecord(payload)) {
      if (typeof payload.message === "string") {
        return payload.message;
      }
      if (typeof payload.error === "string") {
        return payload.error;
      }
      if (isRecord(payload.error) && typeof payload.error.message === "string") {
        return payload.error.message;
      }
    }

    return `Request failed with status ${response.status}.`;
  } catch {
    return `Request failed with status ${response.status}.`;
  }
}

export async function getAvailability(
  input: {
    trainId: string;
    fromStation: string;
    toStation: string;
    journeyDate: string;
  },
  signal?: AbortSignal,
): Promise<AvailabilityResponse> {
  const params = new URLSearchParams({
    trainId: input.trainId,
    fromStation: input.fromStation,
    toStation: input.toStation,
    journeyDate: input.journeyDate,
  });

  const response = await fetch(
    `${apiBaseUrl}/api/v1/availability?${params.toString()}`,
    {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      signal,
    },
  );

  if (!response.ok) {
    throw new Error(await getApiError(response));
  }

  const payload: AvailabilityResponse = await response.json();

  if (payload.status !== "success") {
    throw new Error("Invalid availability response.");
  }

  return payload;
}

export async function createBooking(
  input: CreateBookingInput,
): Promise<string> {
  const response = await authenticatedFetch(
    `${apiBaseUrl}/api/v1/bookings`,
    {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    },
  );

  if (!response.ok) {
    throw new Error(await getApiError(response));
  }

  const payload: ApiResponse = await response.json();

  if (!payload.data?._id) {
    throw new Error("Booking was created but booking ID was not returned.");
  }

  return payload.data._id;
}

export async function initiatePayment(
  bookingId: string,
): Promise<string> {
  const response = await authenticatedFetch(
    `${apiBaseUrl}/api/v1/payments/initiate`,
    {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ bookingId }),
    },
  );

  if (!response.ok) {
    throw new Error(await getApiError(response));
  }

  const payload: ApiResponse = await response.json();

  if (!payload.data?.gatewayPageURL) {
    throw new Error("Payment gateway URL was not returned.");
  }

  return payload.data.gatewayPageURL;
}
interface OperatorBookingCountResponse {
  message: string;
  data: {
    totalBookings: number;
  };
}

export async function getOperatorBookingCount(
  signal?: AbortSignal,
): Promise<number> {
  const response = await authenticatedFetch(
    `${apiBaseUrl}/api/v1/bookings/operator/count`,
    {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      signal,
    },
  );

  if (!response.ok) {
    throw new Error(await getApiError(response));
  }

  const payload: OperatorBookingCountResponse = await response.json();

  return payload.data.totalBookings;
}

export interface OperatorBookingSummary {
  totalBookings: number;
  confirmedBookings: number;
  pendingPayments: number;
  totalRevenueMinor: number;
}

export async function getOperatorBookingSummary(
  signal?: AbortSignal,
): Promise<OperatorBookingSummary> {
  const response = await authenticatedFetch(
    `${apiBaseUrl}/api/v1/payments/operator/booking-summary`,
    {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      signal,
    },
  );

  if (!response.ok) {
    throw new Error(await getApiError(response));
  }

  const payload: {
    message: string;
    data: OperatorBookingSummary;
  } = await response.json();

  return payload.data;
}

export interface OperatorMonthlySummary {
  month: string;
  totalBookings: number;
  totalRevenueMinor: number;
}

export interface OperatorTopRevenueTrain {
  trainId: string;
  trainName: string;
  trainNumber: string;
  totalBookings: number;
  ticketsSold: number;
  totalRevenueMinor: number;
}

export interface OperatorDashboardAnalytics {
  summary: OperatorBookingSummary;
  monthlySummary: OperatorMonthlySummary[];
  topRevenueTrains: OperatorTopRevenueTrain[];
}

export async function getOperatorDashboardAnalytics(
  signal?: AbortSignal,
): Promise<OperatorDashboardAnalytics> {
  const response = await authenticatedFetch(
    `${apiBaseUrl}/api/v1/payments/operator/dashboard-analytics`,
    {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      signal,
    },
  );

  if (!response.ok) {
    throw new Error(await getApiError(response));
  }

  const payload: {
    message: string;
    data: OperatorDashboardAnalytics;
  } = await response.json();

  return payload.data;
}


export interface OperatorBooking {
  id: string;
  passengerId: string;
  passengerName: string;
  trainName: string;
  trainNumber: string;
  fromStation: string;
  toStation: string;
  journeyDate: string;
  quantity: number;
  totalFareMinor: number;
  bookingStatus:
  | "PENDING_PAYMENT"
  | "CONFIRMED"
  | "PAID_UNCONFIRMED"
  | "CANCELLED"
  | "EXPIRED";
  paymentStatus:
  | "PENDING"
  | "SUCCEEDED"
  | "FAILED"
  | "CANCELLED"
  | "EXPIRED"
  | "NOT_INITIATED";
  createdAt: string;
}

export interface OperatorBookingsOptions {
  page: number;
  limit: number;
  search?: string;
  status?: string;
}

export interface AdminBookingHistory {
  id: string;
  passengerId: string;
  passengerName: string;
  passengerEmail: string;
  trainName: string;
  trainNumber: string;
  departureStation: string;
  arrivalStation: string;
  journeyDate: string;
  departureTime: string | null;
  arrivalTime: string | null;
  coach: string | null;
  seatNumbers: string[];
  ticketPriceMinor: number;
  totalAmountMinor: number;
  bookingCreatedAt: string;
  paymentStatus:
    | "PENDING"
    | "SUCCEEDED"
    | "FAILED"
    | "CANCELLED"
    | "EXPIRED"
    | "NOT_INITIATED";
  bookingStatus:
    | "PENDING_PAYMENT"
    | "CONFIRMED"
    | "PAID_UNCONFIRMED"
    | "CANCELLED"
    | "EXPIRED";
}

export interface AdminBookingHistoryOptions {
  page: number;
  limit: number;
  search?: string;
  journeyDate?: string;
  train?: string;
  paymentStatus?: string;
  status?: string;
}

export async function getAdminBookingHistory(
  options: AdminBookingHistoryOptions,
  signal?: AbortSignal,
): Promise<Paginated<AdminBookingHistory>> {
  const params = buildListParams({
    page: options.page,
    limit: options.limit,
    search: options.search?.trim() || undefined,
    journeyDate: options.journeyDate || undefined,
    train: options.train?.trim() || undefined,
    paymentStatus: options.paymentStatus || undefined,
    status: options.status || undefined,
  });
  const response = await authenticatedFetch(
    `${apiBaseUrl}/api/v1/bookings/admin/history?${params.toString()}`,
    {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      signal,
    },
  );

  if (!response.ok) {
    throw new Error(await getApiError(response));
  }

  const payload: unknown = await response.json();
  const pagination = isRecord(payload) ? payload.pagination : undefined;

  if (!isRecord(payload) || !Array.isArray(payload.data)) {
    throw new Error(
      "The admin booking history service returned data in an unexpected format.",
    );
  }

  return toPaginated(
    payload.data as AdminBookingHistory[],
    pagination,
  );
}

export async function getOperatorBookings(
  options: OperatorBookingsOptions,
  signal?: AbortSignal,
): Promise<Paginated<OperatorBooking>> {
  const params = buildListParams({
    page: options.page,
    limit: options.limit,
    search: options.search?.trim() || undefined,
    status: options.status || undefined,
  });

  const response = await authenticatedFetch(
    `${apiBaseUrl}/api/v1/bookings/operator?${params.toString()}`,
    {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      signal,
    },
  );

  if (!response.ok) {
    throw new Error(await getApiError(response));
  }

  const payload: unknown = await response.json();
  const pagination = isRecord(payload) ? payload.pagination : undefined;

  if (!isRecord(payload) || !Array.isArray(payload.data)) {
    throw new Error("The bookings service returned data in an unexpected format.");
  }

  return toPaginated(payload.data as OperatorBooking[], pagination);
}

export interface PassengerBooking {
  id: string;
  trainName: string;
  trainNumber: string;
  fromStation: string;
  toStation: string;
  journeyDate: string;
  quantity: number;
  coachKey: string | null;
  coachLabel: string | null;
  totalFareMinor: number;
  bookingStatus:
    | "PENDING_PAYMENT"
    | "CONFIRMED"
    | "PAID_UNCONFIRMED"
    | "CANCELLED"
    | "EXPIRED";
  paymentStatus:
    | "PENDING"
    | "SUCCEEDED"
    | "FAILED"
    | "CANCELLED"
    | "EXPIRED"
    | "NOT_INITIATED";
  notice: string | null;
  createdAt: string;
}

export interface MyBookingsOptions {
  page?: number;
  limit?: number;
  status?: string;
  paymentStatus?: "PAID" | "UNPAID";
}

export async function getMyBookings(
  options: MyBookingsOptions = {},
  signal?: AbortSignal,
): Promise<Paginated<PassengerBooking>> {
  const params = buildListParams({
    page: options.page ?? 1,
    limit: options.limit ?? DEFAULT_PAGE_LIMIT,
    status: options.status || undefined,
    paymentStatus: options.paymentStatus || undefined,
  });

  const response = await authenticatedFetch(
    `${apiBaseUrl}/api/v1/bookings/my-bookings?${params.toString()}`,
    {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      signal,
    },
  );

  if (!response.ok) {
    throw new Error(await getApiError(response));
  }

  const payload: unknown = await response.json();
  const pagination = isRecord(payload) ? payload.pagination : undefined;

  if (!isRecord(payload) || !Array.isArray(payload.data)) {
    throw new Error("The bookings service returned data in an unexpected format.");
  }

  return toPaginated(payload.data as PassengerBooking[], pagination);
}


export interface PassengerPayment {
  id: string;
  transactionId: string;
  trainName: string;
  trainNumber: string;
  fromStation: string;
  toStation: string;
  journeyDate: string;
  quantity: number;
  coachLabel: string | null;
  amountMinor: number;
  currency: "BDT";
  provider: "SSLCOMMERZ";
  status:
    | "PENDING"
    | "SUCCEEDED"
    | "FAILED"
    | "CANCELLED"
    | "EXPIRED";
  bookingStatus:
    | "PENDING_PAYMENT"
    | "CONFIRMED"
    | "PAID_UNCONFIRMED"
    | "CANCELLED"
    | "EXPIRED"
    | null;
  notice: string | null;
  paymentDate: string;
}

export interface MyPaymentsSummary {
  successfulCount: number;
  successfulAmountMinor: number;
}

export interface PassengerPaymentHistory extends Paginated<PassengerPayment> {
  summary: MyPaymentsSummary;
}

export interface MyPaymentsOptions {
  page?: number;
  limit?: number;
}

function readPaymentSummary(
  summary: unknown,
  data: PassengerPayment[],
): MyPaymentsSummary {
  if (
    isRecord(summary) &&
    typeof summary.successfulCount === "number" &&
    typeof summary.successfulAmountMinor === "number"
  ) {
    return {
      successfulCount: summary.successfulCount,
      successfulAmountMinor: summary.successfulAmountMinor,
    };
  }

  // Older API versions only returned the rows; fall back to the visible page.
  return data.reduce<MyPaymentsSummary>(
    (totals, payment) => {
      if (payment.status === "SUCCEEDED") {
        totals.successfulCount += 1;
        totals.successfulAmountMinor += payment.amountMinor;
      }

      return totals;
    },
    { successfulCount: 0, successfulAmountMinor: 0 },
  );
}

export async function getMyPayments(
  options: MyPaymentsOptions = {},
  signal?: AbortSignal,
): Promise<PassengerPaymentHistory> {
  const params = buildListParams({
    page: options.page ?? 1,
    limit: options.limit ?? DEFAULT_PAGE_LIMIT,
  });

  const response = await authenticatedFetch(
    `${apiBaseUrl}/api/v1/payments/my-payments?${params.toString()}`,
    {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      signal,
    },
  );

  if (!response.ok) {
    throw new Error(await getApiError(response));
  }

  const payload: unknown = await response.json();

  if (!isRecord(payload) || !Array.isArray(payload.data)) {
    throw new Error(
      "The payments service returned data in an unexpected format.",
    );
  }

  const data = payload.data as PassengerPayment[];

  return {
    ...toPaginated(data, payload.pagination),
    summary: readPaymentSummary(payload.summary, data),
  };
}

export interface TicketDownload {
  blob: Blob;
  filename: string;
}

export async function downloadBookingTicket(
  bookingId: string,
  signal?: AbortSignal,
): Promise<TicketDownload> {
  const response = await authenticatedFetch(
    `${apiBaseUrl}/api/v1/bookings/${encodeURIComponent(bookingId)}/ticket`,
    {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      signal,
    },
  );

  if (!response.ok) {
    throw new Error(await getApiError(response));
  }

  const blob = await response.blob();
  const disposition = response.headers.get("Content-Disposition") ?? "";
  const filenameMatch = /filename="?([^";]+)"?/i.exec(disposition);
  const filename =
    filenameMatch?.[1]?.trim() ||
    `Railway-Express-Ticket-${bookingId}.pdf`;

  return { blob, filename };
}

export function saveTicketDownload({ blob, filename }: TicketDownload): void {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = objectUrl;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
}


