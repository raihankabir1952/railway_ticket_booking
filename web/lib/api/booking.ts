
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
