
import type {
  StationRequest,
  CreateStationRequestInput,
} from "@/types/station-request";
import type { Paginated } from "@/types/pagination";
import { pageParams, toPaginated } from "@/lib/api/pagination";
import { authenticatedFetch } from "@/lib/api/auth-fetch";
import { getApiBaseUrl } from "@/lib/api/base-url";

const apiBaseUrl = getApiBaseUrl();

const endpoint = `${apiBaseUrl}/api/v1/station-requests`;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isStationRequest(value: unknown): value is StationRequest {
  return (
    isRecord(value) &&
    typeof value._id === "string" &&
    typeof value.name === "string" &&
    typeof value.code === "string" &&
    typeof value.division === "string" &&
    typeof value.requestedBy === "string" &&
    ["PENDING", "APPROVED", "REJECTED"].includes(
      value.status as string,
    ) &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string"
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

  return `Station request service returned HTTP ${response.status}.`;
}

// Operator: Submit a station request
export async function createStationRequest(
  input: CreateStationRequestInput,
): Promise<StationRequest> {
  const response = await authenticatedFetch(endpoint, {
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

  if (!isRecord(payload) || !isStationRequest(payload.data)) {
    throw new Error("Station request service returned unexpected data.");
  }

  return payload.data;
}

// Admin: Load one page of station requests
export async function getStationRequests(
  options: { page?: number; limit?: number } = {},
  signal?: AbortSignal,
): Promise<Paginated<StationRequest>> {
  const params = pageParams(options.page ?? 1, options.limit);
  const response = await authenticatedFetch(`${endpoint}/admin?${params.toString()}`, {
    cache: "no-store",
    credentials: "include",
    signal,
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  const payload: unknown = await response.json();
  const pagination = isRecord(payload) ? payload.pagination : undefined;

  if (
    !isRecord(payload) ||
    !Array.isArray(payload.data) ||
    !payload.data.every(isStationRequest)
  ) {
    throw new Error("Station request service returned unexpected data.");
  }

  return toPaginated(payload.data, pagination);
}

// Admin: Approve a station request
export async function approveStationRequest(
  requestId: string,
): Promise<StationRequest> {
  const response = await authenticatedFetch(
    `${endpoint}/${encodeURIComponent(requestId)}/approve`,
    {
      method: "PATCH",
      cache: "no-store",
      credentials: "include",
    },
  );

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  const payload: unknown = await response.json();

  if (!isRecord(payload) || !isStationRequest(payload.data)) {
    throw new Error("Station request service returned unexpected data.");
  }

  return payload.data;
}

// Admin: Reject a station request
export async function rejectStationRequest(
  requestId: string,
): Promise<StationRequest> {
  const response = await authenticatedFetch(
    `${endpoint}/${encodeURIComponent(requestId)}/reject`,
    {
      method: "PATCH",
      cache: "no-store",
      credentials: "include",
    },
  );

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  const payload: unknown = await response.json();

  if (!isRecord(payload) || !isStationRequest(payload.data)) {
    throw new Error("Station request service returned unexpected data.");
  }

  return payload.data;
}
