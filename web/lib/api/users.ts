import type { Profile, ProfileUpdateInput, User, UserRole } from "@/types/user"
import type { Paginated } from "@/types/pagination"
import { pageParams, toPaginated } from "@/lib/api/pagination"
import { authenticatedFetch } from "@/lib/api/auth-fetch"
import { getApiBaseUrl } from "@/lib/api/base-url"

const apiBaseUrl = getApiBaseUrl()

const usersEndpoint = `${apiBaseUrl}/api/v1/users`

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function readErrorMessage(payload: unknown): string | undefined {
  if (!isRecord(payload)) return undefined
  if (typeof payload.message === "string") return payload.message
  if (typeof payload.error === "string") return payload.error
  if (isRecord(payload.error) && typeof payload.error.message === "string") {
    return payload.error.message
  }
  return undefined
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
  const response = await authenticatedFetch(`${usersEndpoint}?${params.toString()}`, {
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
  const response = await authenticatedFetch(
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
      readErrorMessage(payload) ??
      `The users service returned HTTP ${response.status}.`

    throw new Error(message)
  }
}

function isProfile(value: unknown): value is Profile {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    typeof value.email === "string" &&
    typeof value.phoneNumber === "string" &&
    typeof value.city === "string" &&
    typeof value.address === "string" &&
    isUserRole(value.role) &&
    (value.createdAt === null || typeof value.createdAt === "string")
  )
}

/**
 * Updates the authenticated user's own profile. The server derives the
 * target account from the session cookie; email and role are never sent.
 */
export async function updateOwnProfile(
  input: ProfileUpdateInput,
): Promise<Profile> {
  const response = await authenticatedFetch(`${usersEndpoint}/me`, {
    method: "PATCH",
    cache: "no-store",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  })

  let payload: unknown

  try {
    payload = await response.json()
  } catch {
    payload = undefined
  }

  if (!response.ok) {
    const message =
      readErrorMessage(payload) ??
      `The users service returned HTTP ${response.status}.`

    throw new Error(message)
  }

  if (!isRecord(payload) || !isProfile(payload.data)) {
    throw new Error(
      "The users service returned data in an unexpected format.",
    )
  }

  return payload.data
}