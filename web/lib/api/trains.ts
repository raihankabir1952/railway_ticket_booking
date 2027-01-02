import type {
  PublicTrainDetails,
  PublicTrainSummary,
  Train,
  TrainCoach,
  TrainDetails,
  TrainRoutePoint,
  TrainSearchResult,
  TrainWriteInput,
} from "@/types/train"
import type { Paginated } from "@/types/pagination"
import { pageParams, toPaginated } from "@/lib/api/pagination"
import { authenticatedFetch } from "@/lib/api/auth-fetch"
import { getApiBaseUrl } from "@/lib/api/base-url"

const apiBaseUrl = getApiBaseUrl()

const trainsEndpoint = `${apiBaseUrl}/api/v1/trains`

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function isTrainCoach(value: unknown): value is TrainCoach {
  return (
    isRecord(value) &&
    typeof value.label === "string" &&
    typeof value.seatCapacity === "number"
  )
}

function hasValidCoaches(value: Record<string, unknown>): boolean {
  return (
    value.coaches === undefined ||
    (Array.isArray(value.coaches) && value.coaches.every(isTrainCoach))
  )
}

function isTrain(value: unknown): value is Train {

  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.number === "string" &&
    typeof value.origin === "string" &&
    typeof value.destination === "string" &&
    typeof value.departureTime === "string" &&
    typeof value.arrivalTime === "string" &&
    isRecord(value.fare) &&
    typeof value.fare.amountMinor === "number" &&
    value.fare.currency === "BDT" &&
    hasValidCoaches(value) &&
    typeof value.capacity === "number" &&
    typeof value.status === "string" &&
    (value.status === "ACTIVE" || value.status === "INACTIVE") &&
    typeof value.remainingSeats === "number" &&
    typeof value.operatorId === "string" &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string"

  )
}

function isMyTrainsResponse(value: unknown): value is { data: Train[] } {
  return (
    isRecord(value) &&
    Array.isArray(value.data) &&
    value.data.every(isTrain)
  )
}

function isTrainDetails(value: unknown): value is TrainDetails {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.number === "string" &&
    typeof value.origin === "string" &&
    typeof value.destination === "string" &&
    typeof value.departureTime === "string" &&
    typeof value.arrivalTime === "string" &&
    isRecord(value.fare) &&
    typeof value.fare.amountMinor === "number" &&
    value.fare.currency === "BDT" &&
    hasValidCoaches(value) &&
    typeof value.capacity === "number" &&
    (value.timezone === undefined || typeof value.timezone === "string") &&
    (value.confirmedCount === undefined ||
      value.confirmedCount === null ||
      typeof value.confirmedCount === "number") &&
    (value.remainingSeats === undefined ||
      value.remainingSeats === null ||
      typeof value.remainingSeats === "number") &&
    (value.createdAt === undefined || typeof value.createdAt === "string") &&
    (value.updatedAt === undefined || typeof value.updatedAt === "string")
  )
}

function isTrainDetailsResponse(
  value: unknown,
): value is { data: TrainDetails } {
  return isRecord(value) && isTrainDetails(value.data)
}

function isTrainRoutePoint(value: unknown): value is TrainRoutePoint {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    (value.arrivalTime === null || typeof value.arrivalTime === "string") &&
    (value.departureTime === null ||
      typeof value.departureTime === "string") &&
    typeof value.fareFromPreviousMinor === "number"
  )
}

function isTrainSearchResult(value: unknown): value is TrainSearchResult {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.number === "string" &&
    typeof value.origin === "string" &&
    typeof value.destination === "string" &&
    (value.route === undefined ||
      (Array.isArray(value.route) && value.route.every(isTrainRoutePoint))) &&
    typeof value.boardingStation === "string" &&
    typeof value.destinationStation === "string" &&
    (value.departureTime === null ||
      typeof value.departureTime === "string") &&
    (value.arrivalTime === null || typeof value.arrivalTime === "string") &&
    (value.journeyDurationMinutes === null ||
      typeof value.journeyDurationMinutes === "number") &&
    isRecord(value.fare) &&
    typeof value.fare.amountMinor === "number" &&
    value.fare.currency === "BDT"
  )
}

function isPublicTrainDetails(
  value: unknown,
): value is PublicTrainDetails {
  return (
    isTrainDetails(value) &&
    isRecord(value) &&
    value.status === "ACTIVE" &&
    Array.isArray(value.route) &&
    value.route.every(isTrainRoutePoint)
  )
}

function isPublicTrainDetailsResponse(
  value: unknown,
): value is { data: PublicTrainDetails } {
  return isRecord(value) && isPublicTrainDetails(value.data)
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

export type MyTrainsFilter =
  | "ALL"
  | "ACTIVE"
  | "INACTIVE"
  | "OPERATING"
  | "OFF"

export interface MyTrainsSummary {
  total: number
  active: number
  inactive: number
  operatingToday: number
  offToday: number
}

export interface MyTrainsOptions {
  page?: number
  limit?: number
  search?: string
  filter?: MyTrainsFilter
  day?: string
}

export interface MyTrainsPage extends Paginated<Train> {
  summary?: MyTrainsSummary
}

function isMyTrainsSummary(value: unknown): value is MyTrainsSummary {
  return (
    isRecord(value) &&
    typeof value.total === "number" &&
    typeof value.active === "number" &&
    typeof value.inactive === "number" &&
    typeof value.operatingToday === "number" &&
    typeof value.offToday === "number"
  )
}

export async function getMyTrains(
  options: MyTrainsOptions = {},
  signal?: AbortSignal,
): Promise<MyTrainsPage> {
  const params = pageParams(options.page ?? 1, options.limit)

  if (options.search?.trim()) {
    params.set("search", options.search.trim())
  }

  if (options.filter) {
    params.set("filter", options.filter)
  }

  if (options.day) {
    params.set("day", options.day)
  }

  const response = await authenticatedFetch(`${trainsEndpoint}/my-trains?${params.toString()}`, {
    cache: "no-store",
    credentials: "include",
    signal,
  })

  if (!response.ok) {
    throw new Error(await getErrorMessage(response, "trains"))
  }

  let payload: unknown

  try {
    payload = await response.json()
  } catch {
    throw new Error("The trains service returned invalid JSON.")
  }

  const pagination = isRecord(payload) ? payload.pagination : undefined

  const summary =
    isRecord(payload) && isMyTrainsSummary(payload.summary)
      ? payload.summary
      : undefined

  if (!isMyTrainsResponse(payload)) {
    throw new Error("The trains service returned data in an unexpected format.")
  }

  return {
    ...toPaginated(payload.data, pagination),
    ...(summary ? { summary } : {}),
  }
}

export class TrainApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = "TrainApiError"
  }
}

export interface PublicTrainsOptions {
  page?: number
  limit?: number
  origin?: string
  destination?: string
}

function isPublicTrainSummary(value: unknown): value is PublicTrainSummary {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.number === "string" &&
    typeof value.origin === "string" &&
    typeof value.destination === "string" &&
    typeof value.departureTime === "string" &&
    typeof value.arrivalTime === "string" &&
    isRecord(value.fare) &&
    typeof value.fare.amountMinor === "number" &&
    value.fare.currency === "BDT" &&
    hasValidCoaches(value) &&
    typeof value.capacity === "number" &&
    typeof value.remainingSeats === "number" &&
    value.status === "ACTIVE" &&
    value.advisory === true &&
    (value.offDays === undefined ||
      (Array.isArray(value.offDays) &&
        value.offDays.every((day) => typeof day === "string")))
  )
}

// Public: browse active trains with advisory seat counts. No session needed.
export async function getPublicTrains(
  options: PublicTrainsOptions = {},
  signal?: AbortSignal,
): Promise<Paginated<PublicTrainSummary>> {
  const params = pageParams(options.page ?? 1, options.limit)

  if (options.origin?.trim()) {
    params.set("origin", options.origin.trim())
  }

  if (options.destination?.trim()) {
    params.set("destination", options.destination.trim())
  }

  const response = await fetch(
    `${trainsEndpoint}?${params.toString()}`,
    {
      cache: "no-store",
      credentials: "include",
      signal,
    },
  )

  if (!response.ok) {
    throw new Error(await getErrorMessage(response, "trains"))
  }

  let payload: unknown

  try {
    payload = await response.json()
  } catch {
    throw new Error("The trains service returned invalid JSON.")
  }

  const pagination = isRecord(payload) ? payload.pagination : undefined

  if (
    !isRecord(payload) ||
    !Array.isArray(payload.data) ||
    !payload.data.every(isPublicTrainSummary)
  ) {
    throw new Error("The trains service returned data in an unexpected format.")
  }

  return toPaginated(payload.data, pagination)
}

export async function searchTrains(
  from: string,
  to: string,
  date: string,
  options: { page?: number; limit?: number } = {},
  signal?: AbortSignal,
): Promise<Paginated<TrainSearchResult>> {
  const params = new URLSearchParams({ from, to, date })
  const paginationParams = pageParams(options.page ?? 1, options.limit)

  paginationParams.forEach((value, key) => params.set(key, value))

  const response = await authenticatedFetch(
    `${trainsEndpoint}/search?${params.toString()}`,
    {
      cache: "no-store",
      credentials: "include",
      signal,
    },
  )

  if (!response.ok) {
    throw new TrainApiError(
      await getErrorMessage(response, "train search"),
      response.status,
    )
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new Error("The train search service returned invalid JSON.")
  }

  const pagination = isRecord(payload) ? payload.pagination : undefined

  if (
    !isRecord(payload) ||
    !Array.isArray(payload.data) ||
    !payload.data.every(isTrainSearchResult)
  ) {
    throw new Error("The train search service returned unexpected data.")
  }

  return toPaginated(payload.data, pagination)
}

export async function getPublicTrainDetails(
  trainId: string,
  signal?: AbortSignal,
): Promise<PublicTrainDetails> {
  const response = await fetch(
    `${trainsEndpoint}/${encodeURIComponent(trainId)}`,
    {
      cache: "no-store",
      credentials: "include",
      signal,
    },
  )

  if (!response.ok) {
    throw new TrainApiError(
      await getErrorMessage(response, "trains"),
      response.status,
    )
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new Error("The trains service returned invalid JSON.")
  }

  if (!isPublicTrainDetailsResponse(payload)) {
    throw new Error("The trains service returned data in an unexpected format.")
  }

  return payload.data
}

export async function getMyTrainDetails(
  trainId: string,
  signal?: AbortSignal,
): Promise<TrainDetails> {
  const response = await authenticatedFetch(
    `${trainsEndpoint}/my-trains/${encodeURIComponent(trainId)}`,
    {
      cache: "no-store",
      credentials: "include",
      signal,
    },
  )

  if (!response.ok) {
    throw new TrainApiError(
      await getErrorMessage(response, "trains"),
      response.status,
    )
  }

  let payload: unknown

  try {
    payload = await response.json()
  } catch {
    throw new Error("The trains service returned invalid JSON.")
  }

  if (!isTrainDetailsResponse(payload)) {
    throw new Error("The trains service returned data in an unexpected format.")
  }

  return payload.data
}

export async function createTrain(input: TrainWriteInput): Promise<void> {
  const response = await authenticatedFetch(trainsEndpoint, {
    method: "POST",
    cache: "no-store",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  })

  if (!response.ok) {
    throw new Error(await getErrorMessage(response, "trains"))
  }
}

export async function updateTrain(
  trainId: string,
  input: TrainWriteInput,
): Promise<void> {
  const response = await authenticatedFetch(
    `${trainsEndpoint}/${encodeURIComponent(trainId)}`,
    {
      method: "PATCH",
      cache: "no-store",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    },
  )

  if (!response.ok) {
    throw new Error(await getErrorMessage(response, "trains"))
  }
}

export async function deleteTrain(trainId: string): Promise<void> {
  const response = await authenticatedFetch(
    `${trainsEndpoint}/${encodeURIComponent(trainId)}`,
    {
      method: "DELETE",
      cache: "no-store",
      credentials: "include",
    },
  )

  if (!response.ok) {
    throw new Error(await getErrorMessage(response, "trains"))
  }
}
