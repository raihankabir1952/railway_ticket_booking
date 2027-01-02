
import type {
  Station,
  TrainSearchStation,
  CreateStationInput,
  UpdateStationInput,
} from "@/types/station";
import type { Paginated } from "@/types/pagination";
import { pageParams, toPaginated } from "@/lib/api/pagination";
import { authenticatedFetch } from "@/lib/api/auth-fetch";
import { getApiBaseUrl } from "@/lib/api/base-url";

const apiBaseUrl = getApiBaseUrl();

const stationsEndpoint = `${apiBaseUrl}/api/v1/stations`;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isStation(value: unknown): value is Station {
  return (
    isRecord(value) &&
    typeof value._id === "string" &&
    typeof value.name === "string" &&
    typeof value.code === "string" &&
    typeof value.division === "string" &&
    typeof value.isActive === "boolean" &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string"
  );
}

function isTrainSearchStation(
  value: unknown,
): value is TrainSearchStation {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    (value.code === undefined || typeof value.code === "string")
  );
}

function isStationResponse(
  value: unknown,
): value is { data: Station } {
  return isRecord(value) && isStation(value.data);
}

function isStationsResponse(
  value: unknown,
): value is { data: Station[] } {
  return (
    isRecord(value) &&
    Array.isArray(value.data) &&
    value.data.every(isStation)
  );
}

function isTrainSearchStationsResponse(
  value: unknown,
): value is { data: TrainSearchStation[] } {
  return (
    isRecord(value) &&
    Array.isArray(value.data) &&
    value.data.every(isTrainSearchStation)
  );
}

async function getErrorMessage(response: Response): Promise<string> {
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
  } catch {
    // Use the default HTTP error message.
  }

  return `The stations service returned HTTP ${response.status}.`;
}

// Public: Load active stations for train search
export async function getTrainSearchStations(
  signal?: AbortSignal,
): Promise<TrainSearchStation[]> {
  const response = await fetch(stationsEndpoint, {
    cache: "no-store",
    credentials: "include",
    signal,
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  const payload: unknown = await response.json();

  if (!isTrainSearchStationsResponse(payload)) {
    throw new Error("The stations service returned unexpected data.");
  }

  return payload.data;
}

// Admin: Load one page of stations
export async function getStations(
  options: { page?: number; limit?: number } = {},
  signal?: AbortSignal,
): Promise<Paginated<Station>> {
  const params = pageParams(options.page ?? 1, options.limit);
  const response = await authenticatedFetch(`${stationsEndpoint}/admin?${params.toString()}`, {
    cache: "no-store",
    credentials: "include",
    signal,
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  const payload: unknown = await response.json();
  const pagination = isRecord(payload) ? payload.pagination : undefined;

  if (!isStationsResponse(payload)) {
    throw new Error("The stations service returned unexpected data.");
  }

  return toPaginated(payload.data, pagination);
}

// Admin: Create station
export async function createStation(
  input: CreateStationInput,
): Promise<Station> {
  const response = await authenticatedFetch(stationsEndpoint, {
    method: "POST",
    cache: "no-store",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  const payload: unknown = await response.json();

  if (!isStationResponse(payload)) {
    throw new Error("The stations service returned unexpected data.");
  }

  return payload.data;
}

// Admin: Update station information
export async function updateStation(
  stationId: string,
  input: UpdateStationInput,
): Promise<Station> {
  const response = await authenticatedFetch(
    `${stationsEndpoint}/${encodeURIComponent(stationId)}`,
    {
      method: "PATCH",
      cache: "no-store",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    },
  );

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  const payload: unknown = await response.json();

  if (!isStationResponse(payload)) {
    throw new Error("The stations service returned unexpected data.");
  }

  return payload.data;
}

// Admin: Activate or deactivate station
export async function updateStationStatus(
  stationId: string,
  isActive: boolean,
): Promise<Station> {
  const response = await authenticatedFetch(
    `${stationsEndpoint}/${encodeURIComponent(stationId)}/status`,
    {
      method: "PATCH",
      cache: "no-store",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ isActive }),
    },
  );

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  const payload: unknown = await response.json();

  if (!isStationResponse(payload)) {
    throw new Error("The stations service returned unexpected data.");
  }

  return payload.data;
}
