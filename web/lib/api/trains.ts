interface CreateTrainInput {
  name: string
  number: string
  origin: string
  destination: string
  departureTime: string
  arrivalTime: string
  capacity: number
  fare: {
    amountMinor: number
    currency: "BDT"
  }
}

const apiBaseUrl = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
).replace(/\/+$/, "")
const trainsEndpoint = `${apiBaseUrl}/api/v1/trains`

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

export async function createTrain(input: CreateTrainInput): Promise<void> {
  const response = await fetch(trainsEndpoint, {
    method: "POST",
    cache: "no-store",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  })

  if (!response.ok) {
    let payload: unknown

    try {
      payload = await response.json()
    } catch {
      payload = undefined
    }

    const error =
      isRecord(payload) && isRecord(payload.error) ? payload.error : undefined
    const message =
      error && typeof error.message === "string"
        ? error.message
        : `The trains service returned HTTP ${response.status}.`

    throw new Error(message)
  }
}
