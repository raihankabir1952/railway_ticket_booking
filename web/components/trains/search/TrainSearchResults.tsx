"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, ArrowRight, LoaderCircle, MapPin, Search } from "lucide-react"
import { TrainApiError, searchTrains } from "@/lib/api/trains"
import { formatJourneyDate, getDhakaToday, isCalendarDate } from "@/lib/dates"
import type { TrainSearchResult } from "@/types/train"
import TrainResultCard from "./TrainResultCard"

interface TrainSearchResultsProps {
  from: string
  to: string
  date: string
}

function validateSearch(from: string, to: string, date: string): string {
  if (!from || !to || !date) {
    return "A departure station, destination station, and journey date are required."
  }
  if (from.trim().toLocaleLowerCase() === to.trim().toLocaleLowerCase()) {
    return "From and To stations must be different."
  }
  if (!isCalendarDate(date)) return "The journey date is not valid."
  if (date < getDhakaToday()) return "The journey date cannot be in the past."
  return ""
}

export default function TrainSearchResults({
  from,
  to,
  date,
}: TrainSearchResultsProps) {
  const router = useRouter()
  const validationMessage = validateSearch(from, to, date)
  const searchKey = `${from}\u0000${to}\u0000${date}`
  const [result, setResult] = useState<{
    key: string
    trains?: TrainSearchResult[]
    error?: string
    requiresLogin?: boolean
  }>()

  useEffect(() => {
    if (validationMessage) return

    const controller = new AbortController()

    searchTrains(from, to, date, controller.signal)
      .then((trains) => {
        setResult({ key: searchKey, trains })
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return
        const requiresLogin =
          error instanceof TrainApiError && error.status === 401
        setResult({
          key: searchKey,
          error:
            requiresLogin
              ? "Sign in to search for trains."
              : error instanceof Error
                ? error.message
                : "The train search could not be completed.",
          requiresLogin,
        })
      })

    return () => controller.abort()
  }, [date, from, searchKey, to, validationMessage])

  const isLoading =
    !validationMessage &&
    result?.key !== searchKey
  const matchingResult = result?.key === searchKey ? result : undefined
  const searchPath = `/trains/search?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&date=${encodeURIComponent(date)}`
  const loginHref = `/login?returnTo=${encodeURIComponent(searchPath)}`

  return (
    <main className="min-h-[calc(100vh-76px)] bg-[#F4F7FA] px-4 py-8 text-[#142B45] sm:px-6 sm:py-10 lg:px-8">
      <div className="mx-auto w-full max-w-6xl">
        <header className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Link
              href="/"
              className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-[#52677A] hover:text-[#142B45] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#35C77A]"
            >
              <ArrowLeft aria-hidden="true" size={16} />
              Home
            </Link>
            <h1 className="text-3xl font-semibold tracking-tight text-[#142B45] sm:text-4xl">
              Search results
            </h1>
          </div>
          <Link
            href="/#search-form"
            className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-lg border border-[#C7D7E1] bg-white px-4 text-sm font-semibold text-[#142B45] transition-colors hover:bg-[#F8FAFB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A] sm:self-auto"
          >
            <Search aria-hidden="true" size={16} />
            Change search
          </Link>
        </header>

        <section
          aria-label="Selected journey"
          className="mb-7 overflow-hidden rounded-2xl bg-[#142B45] text-white shadow-[0_12px_30px_rgba(20,43,69,0.14)]"
        >
          <div className="grid gap-5 px-5 py-5 sm:grid-cols-[1fr_auto_1fr_auto] sm:items-center sm:px-7">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white/60">FROM</p>
              <p className="mt-1 truncate text-xl font-semibold">{from || "—"}</p>
            </div>
            <span className="hidden text-[#35C77A] sm:block">
              <ArrowRight aria-hidden="true" size={20} />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white/60">TO</p>
              <p className="mt-1 truncate text-xl font-semibold">{to || "—"}</p>
            </div>
            <div className="flex items-center gap-2 border-t border-white/15 pt-4 text-sm text-white/85 sm:border-t-0 sm:border-l sm:py-1 sm:pl-5 sm:pt-0">
              <MapPin
                aria-hidden="true"
                size={16}
                className="shrink-0 text-[#35C77A]"
              />
              <span>{formatJourneyDate(date)}</span>
            </div>
          </div>
        </section>

        <p className="mb-6 max-w-3xl text-sm leading-6 text-[#52677A]">
          Results show route matches and published journey times. The selected
          date is carried through your search, but date-specific schedules and
          live seat availability are not provided yet.
        </p>

        {validationMessage ? (
          <section
            role="alert"
            className="rounded-2xl border border-amber-200 bg-white p-6"
          >
            <h2 className="text-lg font-semibold text-[#142B45]">
              Check your search
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#52677A]">
              {validationMessage}
            </p>
            <Link
              href="/#search-form"
              className="mt-5 inline-flex min-h-10 items-center justify-center rounded-lg bg-[#142B45] px-4 text-sm font-semibold text-white hover:bg-[#1D3B5B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A]"
            >
              Change search
            </Link>
          </section>
        ) : isLoading ? (
          <div
            role="status"
            className="flex min-h-56 items-center justify-center gap-3 rounded-2xl border border-[#DCE5EC] bg-white text-sm font-medium text-[#52677A]"
          >
            <LoaderCircle
              aria-hidden="true"
              size={20}
              className="animate-spin text-[#35C77A] motion-reduce:animate-none"
            />
            Finding trains for this route…
          </div>
        ) : matchingResult?.error ? (
          <section
            role="alert"
            className="rounded-2xl border border-rose-200 bg-white p-6"
          >
            <h2 className="text-lg font-semibold text-[#142B45]">
              Trains could not be loaded
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#52677A]">
              {matchingResult.error}
            </p>
            {matchingResult.requiresLogin ? (
              <button
                type="button"
                onClick={() => router.push(loginHref)}
                className="mt-5 inline-flex min-h-10 items-center justify-center rounded-lg bg-[#142B45] px-4 text-sm font-semibold text-white hover:bg-[#1D3B5B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A]"
              >
                Sign in to continue
              </button>
            ) : (
              <Link
                href="/#search-form"
                className="mt-5 inline-flex min-h-10 items-center justify-center rounded-lg bg-[#142B45] px-4 text-sm font-semibold text-white hover:bg-[#1D3B5B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A]"
              >
                Change search
              </Link>
            )}
          </section>
        ) : matchingResult?.trains?.length ? (
          <section aria-label="Matching trains" className="space-y-4">
            <p className="text-sm font-medium text-[#52677A]">
              {matchingResult.trains.length}{" "}
              {matchingResult.trains.length === 1 ? "train" : "trains"} found
            </p>
            {matchingResult.trains.map((train) => (
              <TrainResultCard
                key={train.id}
                train={train}
                from={from}
                to={to}
                date={date}
              />
            ))}
          </section>
        ) : (
          <section
            role="status"
            className="rounded-2xl border border-[#DCE5EC] bg-white px-6 py-10 text-center"
          >
            <span className="mx-auto grid size-12 place-items-center rounded-full bg-[#E8F7EF] text-[#208B53]">
              <MapPin aria-hidden="true" size={21} />
            </span>
            <h2 className="mt-4 text-xl font-semibold text-[#142B45]">
              No trains found for this route
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#667789]">
              Try a different pair of stations. A train only appears when both
              stations are listed in the correct travel order.
            </p>
            <Link
              href="/#search-form"
              className="mt-5 inline-flex min-h-10 items-center justify-center rounded-lg bg-[#142B45] px-4 text-sm font-semibold text-white hover:bg-[#1D3B5B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A]"
            >
              Change search
            </Link>
          </section>
        )}
      </div>
    </main>
  )
}
