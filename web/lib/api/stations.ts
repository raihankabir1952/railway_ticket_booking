import type { Station, TrainSearchStation } from "@/types/station"

const apiBaseUrl = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
).replace(/\/+$/, "")
const stationsEndpoint = `${apiBaseUrl}/api/v1/stations`
const trainSearchStationsEndpoint = `${apiBaseUrl}/api/v1/trains/search/stations`

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function getStationId(value: unknown): string | null {
  if (typeof value === "string") return value
  if (isRecord(value) && typeof value.$oid === "string") return value.$oid
  return null
}

function parseStation(value: unknown): Station | null {
  if (!isRecord(value)) return null

  const id = getStationId(value._id)
  if (
    !id ||
    typeof value.name !== "string" ||
    typeof value.code !== "string" ||
    typeof value.division !== "string" ||
    typeof value.isActive !== "boolean"
  ) {
    return null
  }

  return {
    id,
    name: value.name,
    code: value.code,
    division: value.division,
    isActive: value.isActive,
  }
}

export async function getStations(signal?: AbortSignal): Promise<Station[]> {
  const response = await fetch(stationsEndpoint, {
    cache: "no-store",
    credentials: "include",
    signal,
  })

  if (!response.ok) {
    throw new Error(`The stations service returned HTTP ${response.status}.`)
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new Error("The stations service returned invalid JSON.")
  }

  if (!isRecord(payload) || !Array.isArray(payload.data)) {
    throw new Error("The stations service returned data in an unexpected format.")
  }

  const stations = payload.data.map(parseStation)
  if (stations.some((station) => station === null)) {
    throw new Error("The stations service returned an invalid station.")
  }

  return stations.filter((station): station is Station => station !== null)
}

export async function getTrainSearchStations(
  signal?: AbortSignal,
): Promise<TrainSearchStation[]> {
  const response = await fetch(trainSearchStationsEndpoint, {
    cache: "no-store",
    credentials: "include",
    signal,
  })

  if (!response.ok) {
    throw new Error(
      `The train search stations service returned HTTP ${response.status}.`,
    )
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new Error("The train search stations service returned invalid JSON.")
  }

  if (!isRecord(payload) || !Array.isArray(payload.data)) {
    throw new Error(
      "The train search stations service returned data in an unexpected format.",
    )
  }

  const stations: unknown[] = payload.data
  const isTrainSearchStation = (
    station: unknown,
  ): station is TrainSearchStation =>
    isRecord(station) &&
    typeof station.name === "string" &&
    (station.code === undefined || typeof station.code === "string")

  if (!stations.every(isTrainSearchStation)) {
    throw new Error(
      "The train search stations service returned an invalid station.",
    )
  }

  return stations
}
