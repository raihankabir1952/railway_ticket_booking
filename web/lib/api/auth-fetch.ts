import { getApiBaseUrl } from "@/lib/api/base-url"

const apiBaseUrl = getApiBaseUrl()

const tokenEndpoint = `${apiBaseUrl}/api/auth/token`
const TOKEN_EXPIRY_SKEW_MS = 30_000

let cachedToken: string | null = null
let cachedTokenExpiresAtMs = 0
let tokenGeneration = 0
let pendingTokenRequest: Promise<string | null> | null = null
let pendingTokenGeneration = -1

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function readJwtExpiry(token: string): number | null {
  const segments = token.split(".")

  if (segments.length !== 3) {
    return null
  }

  try {
    const base64 = segments[1].replace(/-/g, "+").replace(/_/g, "/")
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      "=",
    )
    const payload: unknown = JSON.parse(atob(padded))

    if (
      isRecord(payload) &&
      typeof payload.exp === "number" &&
      Number.isFinite(payload.exp)
    ) {
      return payload.exp * 1000
    }
  } catch {
    // Treat malformed tokens as unusable.
  }

  return null
}

function isTokenUsable(token: string, expiresAtMs: number): boolean {
  return (
    expiresAtMs > Date.now() + TOKEN_EXPIRY_SKEW_MS &&
    readJwtExpiry(token) !== null
  )
}

function invalidateCachedToken(): void {
  cachedToken = null
  cachedTokenExpiresAtMs = 0
}

/**
 * Clears the in-memory JWT cache. Call after logout or a successful
 * login/registration so a different account cannot reuse a cached token.
 * Never persists tokens in browser storage.
 */
export function clearAuthToken(): void {
  tokenGeneration += 1
  invalidateCachedToken()
  pendingTokenRequest = null
  pendingTokenGeneration = -1
}

async function fetchTokenFromServer(
  generation: number,
): Promise<string | null> {
  if (typeof window === "undefined") {
    return null
  }

  try {
    const response = await fetch(tokenEndpoint, {
      method: "GET",
      cache: "no-store",
      credentials: "include",
    })

    if (!response.ok) {
      return null
    }

    const payload: unknown = await response.json()

    if (!isRecord(payload) || typeof payload.token !== "string") {
      return null
    }

    const token = payload.token
    const expiresAtMs = readJwtExpiry(token)

    if (
      expiresAtMs === null ||
      expiresAtMs <= Date.now() + TOKEN_EXPIRY_SKEW_MS ||
      generation !== tokenGeneration
    ) {
      return null
    }

    cachedToken = token
    cachedTokenExpiresAtMs = expiresAtMs
    return token
  } catch {
    return null
  }
}

/**
 * Returns the current JWT, retrieving a fresh one from the Better Auth token
 * endpoint when the cache is empty or the token is near expiry.
 */
export async function getAuthToken(
  options: { forceRefresh?: boolean } = {},
): Promise<string | null> {
  if (
    !options.forceRefresh &&
    cachedToken &&
    isTokenUsable(cachedToken, cachedTokenExpiresAtMs)
  ) {
    return cachedToken
  }

  if (
    pendingTokenRequest &&
    pendingTokenGeneration === tokenGeneration
  ) {
    return pendingTokenRequest
  }

  invalidateCachedToken()

  const generation = tokenGeneration
  const request = fetchTokenFromServer(generation)
  pendingTokenRequest = request
  pendingTokenGeneration = generation

  request.then(() => {
    if (pendingTokenRequest === request) {
      pendingTokenRequest = null
      pendingTokenGeneration = -1
    }
  })

  return request
}

function withAuthorization(
  init: RequestInit,
  token: string | null,
): RequestInit {
  if (!token) {
    return init
  }

  const headers = new Headers(init.headers)
  headers.set("Authorization", `Bearer ${token}`)
  return { ...init, headers }
}

/**
 * Performs an authenticated API request. Attaches the JWT Bearer token when
 * one is available and retries once with a freshly fetched token after a 401.
 */
export async function authenticatedFetch(
  input: string | URL,
  init: RequestInit = {},
): Promise<Response> {
  const token = await getAuthToken()
  const response = await fetch(input, withAuthorization(init, token))

  if (response.status !== 401 || !token) {
    return response
  }

  invalidateCachedToken()
  const refreshedToken = await getAuthToken({ forceRefresh: true })

  if (!refreshedToken) {
    invalidateCachedToken()
    return response
  }

  const retryResponse = await fetch(
    input,
    withAuthorization(init, refreshedToken),
  )

  if (retryResponse.status === 401) {
    invalidateCachedToken()
  }

  return retryResponse
}
