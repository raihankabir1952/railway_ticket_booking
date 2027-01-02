import type {
  CoachCapacityUpdate,
  DateCoachInventory,
  DateInventorySummary,
  InventoryTrainSummary,
  TrainCoachInventory,
} from "@/types/coach-inventory"
import { authenticatedFetch } from "@/lib/api/auth-fetch"
import { getApiBaseUrl } from "@/lib/api/base-url"

const apiBaseUrl = getApiBaseUrl()

const trainsEndpoint = `${apiBaseUrl}/api/v1/trains`

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value)
}

function isDateCoachInventory(value: unknown): value is DateCoachInventory {
  return (
    isRecord(value) &&
    typeof value.label === "string" &&
    isFiniteNumber(value.defaultCapacity) &&
    isFiniteNumber(value.capacity) &&
    typeof value.isOverride === "boolean"
  )
}

function isDateInventorySummary(value: unknown): value is DateInventorySummary {
  return (
    isRecord(value) &&
    typeof value.journeyDate === "string" &&
    Array.isArray(value.coaches) &&
    value.coaches.every(isDateCoachInventory) &&
    isFiniteNumber(value.defaultTotalCapacity) &&
    isFiniteNumber(value.totalCapacity) &&
    isFiniteNumber(value.confirmedSeats) &&
    isFiniteNumber(value.reservedSeats) &&
    isFiniteNumber(value.occupiedSeats) &&
    isFiniteNumber(value.availableSeats)
  )
}

function isInventoryTrainSummary(
  value: unknown,
): value is InventoryTrainSummary {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.number === "string" &&
    isFiniteNumber(value.capacity) &&
    Array.isArray(value.coaches) &&
    value.coaches.every(
      (coach) =>
        isRecord(coach) &&
        typeof coach.label === "string" &&
        isFiniteNumber(coach.seatCapacity),
    )
  )
}

function isTrainCoachInventory(value: unknown): value is TrainCoachInventory {
  return (
    isRecord(value) &&
    isInventoryTrainSummary(value.train) &&
    typeof value.legacy === "boolean" &&
    Array.isArray(value.days) &&
    value.days.every(isDateInventorySummary)
  )
}

async function getErrorMessage(
  response: Response,
  serviceName: string,
): Promise<string> {
  let payload: unknown

  try {
    payload = await response.json()
  } catch {
    payload = undefined
  }

  if (isRecord(payload)) {
    if (typeof payload.message === "string") {
      return payload.message
    }
    if (isRecord(payload.error) && typeof payload.error.message === "string") {
      return payload.error.message
    }
  }

  return `The ${serviceName} service returned HTTP ${response.status}.`
}

export class CoachInventoryApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = "CoachInventoryApiError"
  }
}

export async function getTrainCoachInventory(
  trainId: string,
  from: string,
  to: string,
  signal?: AbortSignal,
): Promise<TrainCoachInventory> {
  const params = new URLSearchParams({ from, to })
  const response = await authenticatedFetch(
    `${trainsEndpoint}/my-trains/${encodeURIComponent(trainId)}/inventory?${params.toString()}`,
    {
      cache: "no-store",
      credentials: "include",
      signal,
    },
  )

  if (!response.ok) {
    throw new CoachInventoryApiError(
      await getErrorMessage(response, "coach inventory"),
      response.status,
    )
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new Error("The coach inventory service returned invalid JSON.")
  }

  if (
    !isRecord(payload) ||
    !isRecord(payload.data) ||
    !isTrainCoachInventory(payload.data)
  ) {
    throw new Error(
      "The coach inventory service returned data in an unexpected format.",
    )
  }

  return payload.data
}

export async function updateDateCoachInventory(
  trainId: string,
  journeyDate: string,
  coaches: CoachCapacityUpdate[],
): Promise<DateInventorySummary> {
  const response = await authenticatedFetch(
    `${trainsEndpoint}/my-trains/${encodeURIComponent(trainId)}/inventory/${encodeURIComponent(journeyDate)}`,
    {
      method: "PUT",
      cache: "no-store",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ coaches }),
    },
  )

  if (!response.ok) {
    throw new CoachInventoryApiError(
      await getErrorMessage(response, "coach inventory"),
      response.status,
    )
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new Error("The coach inventory service returned invalid JSON.")
  }

  if (
    !isRecord(payload) ||
    !isDateInventorySummary(payload.data)
  ) {
    throw new Error(
      "The coach inventory service returned data in an unexpected format.",
    )
  }

  return payload.data
}
