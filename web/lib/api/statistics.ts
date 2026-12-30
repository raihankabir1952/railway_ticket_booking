
const apiBaseUrl =
  typeof window !== "undefined"
    ? process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
    : (
        process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
      ).replace(/\/+$/, "");

const statisticsEndpoint = `${apiBaseUrl}/api/v1/statistics`;

async function getErrorMessage(response: Response): Promise<string> {
  try {
    const payload = await response.json();

    if (
      typeof payload === "object" &&
      payload !== null &&
      typeof payload.message === "string"
    ) {
      return payload.message;
    }
  } catch {
    // Keep default error message.
  }

  return `The statistics service returned HTTP ${response.status}.`;
}

export interface Statistics {
  totalTrains: number;
  totalRoutes: number;
  totalPassengers: number;
}

export async function getStatistics(
  signal?: AbortSignal,
): Promise<Statistics> {
  const response = await fetch(statisticsEndpoint, {
    cache: "no-store",
    credentials: "omit",
    signal,
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  const payload = await response.json();

  return {
    totalTrains: Number(payload.data.totalTrains) || 0,
    totalRoutes: Number(payload.data.totalRoutes) || 0,
    totalPassengers: Number(payload.data.totalPassengers) || 0,
  };
}

export default { getStatistics };
