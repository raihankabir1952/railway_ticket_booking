import type { User, UserRole } from "@/types/user"
import type { Paginated } from "@/types/pagination"
import { pageParams, toPaginated } from "@/lib/api/pagination"

const apiBaseUrl = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
).replace(/\/+$/, "")
const usersEndpoint = `${apiBaseUrl}/api/v1/users`

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function isUserRole(value: unknown): value is UserRole {
  return value === "PASSENGER" || value === "OPERATOR" || value === "ADMIN"
}

function isUser(value: unknown): value is User {
  return (
    isRecord(value) &&
    typeof value._id === "string" &&
    typeof value.name === "string" &&
    typeof value.email === "string" &&
    typeof value.emailVerified === "boolean" &&
    typeof value.phoneNumber === "string" &&
    isUserRole(value.role) &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string"
  )
}

function isUsersResponse(value: unknown): value is { data: User[] } {
  return isRecord(value) && Array.isArray(value.data) && value.data.every(isUser)
}

export async function getUsers(
  options: { page?: number; limit?: number } = {},
  signal?: AbortSignal,
): Promise<Paginated<User>> {
  const params = pageParams(options.page ?? 1, options.limit)
  const response = await fetch(`${usersEndpoint}?${params.toString()}`, {
    cache: "no-store",
    credentials: "include",
    signal,
  })

  if (!response.ok) {
    throw new Error(`The users service returned HTTP ${response.status}.`)
  }

  let payload: unknown

  try {
    payload = await response.json()
  } catch {
    throw new Error("The users service returned invalid JSON.")
  }

  const pagination = isRecord(payload) ? payload.pagination : undefined

  if (!isUsersResponse(payload)) {
    throw new Error("The users service returned data in an unexpected format.")
  }

  return toPaginated(payload.data, pagination)
}

export async function updateUserRole(
  userId: string,
  role: UserRole,
): Promise<void> {
  const response = await fetch(
    `${usersEndpoint}/${encodeURIComponent(userId)}/role`,
    {
      method: "PATCH",
      cache: "no-store",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ role }),
    },
  )

  if (!response.ok) {
    let payload: unknown

    try {
      payload = await response.json()
    } catch {
      payload = undefined
    }

    const message =
      isRecord(payload) && typeof payload.error === "string"
        ? payload.error
        : `The users service returned HTTP ${response.status}.`

    throw new Error(message)
  }
}