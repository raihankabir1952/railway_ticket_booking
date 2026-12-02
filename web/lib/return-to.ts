const internalOrigin = "https://railway.local"

export function getSafeReturnTo(value: string | null): string | null {
  if (!value) return null

  try {
    const url = new URL(value, internalOrigin)
    if (url.origin !== internalOrigin) return null
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return null
  }
}

export function getReturnToFromCurrentLocation(): string | null {
  if (typeof window === "undefined") return null
  return getSafeReturnTo(
    new URLSearchParams(window.location.search).get("returnTo"),
  )
}
