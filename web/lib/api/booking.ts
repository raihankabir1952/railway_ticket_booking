
const apiBaseUrl = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

interface CreateBookingInput {
  trainId: string;
  fromStation: string;
  toStation: string;
  journeyDate: string;
  quantity: number;
}

interface AvailabilityResponse {
  status: "success";
  capacity: number;
  bookedSeats: number;
  availableSeats: number;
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
    const payload = await response.json();

    return (
      payload.message ||
      payload.error?.message ||
      `Request failed with status ${response.status}.`
    );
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
  const response = await fetch(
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
  const response = await fetch(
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
  const response = await fetch(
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
  const response = await fetch(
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
  const response = await fetch(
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

export async function getOperatorBookings(
  signal?: AbortSignal,
): Promise<OperatorBooking[]> {
  const response = await fetch(
    `${apiBaseUrl}/api/v1/bookings/operator`,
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
    data: OperatorBooking[];
  } = await response.json();

  return payload.data;
}

export interface PassengerBooking {
  id: string;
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

export async function getMyBookings(
  signal?: AbortSignal,
): Promise<PassengerBooking[]> {
  const response = await fetch(
    `${apiBaseUrl}/api/v1/bookings/my-bookings`,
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
    data: PassengerBooking[];
  } = await response.json();

  return payload.data;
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
  amountMinor: number;
  currency: "BDT";
  provider: "SSLCOMMERZ";
  status:
    | "PENDING"
    | "SUCCEEDED"
    | "FAILED"
    | "CANCELLED"
    | "EXPIRED";
  paymentDate: string;
}

export async function getMyPayments(
  signal?: AbortSignal,
): Promise<PassengerPayment[]> {
  const response = await fetch(
    `${apiBaseUrl}/api/v1/payments/my-payments`,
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
    data: PassengerPayment[];
  } = await response.json();

  return payload.data;
}


