
"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowRight,
  CalendarDays,
  LoaderCircle,
  MapPin,
  Search,
  TrainFront,
} from "lucide-react"

import { TrainApiError, searchTrains } from "@/lib/api/trains"
import {
  formatJourneyDate,
  getDhakaToday,
  isCalendarDate,
} from "@/lib/dates"
import { Pagination } from "@/components/ui/pagination"
import type { PaginationMeta } from "@/types/pagination"
import type { TrainSearchResult } from "@/types/train"
import TrainResultCard from "./TrainResultCard"

interface TrainSearchResultsProps {
  from: string
  to: string
  date: string
  dashboardMode?: boolean
}

function validateSearch(from: string, to: string, date: string): string {
  if (!from || !to || !date) {
    return "A departure station, destination station, and journey date are required."
  }

  if (from.trim().toLowerCase() === to.trim().toLowerCase()) {
    return "From and To stations must be different."
  }

  if (!isCalendarDate(date)) {
    return "The journey date is not valid."
  }

  if (date < getDhakaToday()) {
    return "The journey date cannot be in the past."
  }

  return ""
}

export default function TrainSearchResults({
  from,
  to,
  date,
  dashboardMode = false,
}: TrainSearchResultsProps) {
  const router = useRouter()

  const validationMessage = validateSearch(from, to, date)
  const searchKey = `${from}\u0000${to}\u0000${date}`

  const [page, setPage] = useState(1)

  const [result, setResult] = useState<{
    key: string
    trains?: TrainSearchResult[]
    pagination?: PaginationMeta
    error?: string
    requiresLogin?: boolean
  }>()

  // A new search always starts on the first page. This runs during render so
  // the effect below never requests the previous page for a new search.
  const [lastSearchKey, setLastSearchKey] = useState(searchKey)

  if (lastSearchKey !== searchKey) {
    setLastSearchKey(searchKey)
    if (page !== 1) setPage(1)
  }

  // Identifies the response matching the current search *and* page, so a
  // stale page is never rendered as if it were fresh.
  const resultKey = `${searchKey}::${page}`

  useEffect(() => {
    if (validationMessage) return

    const controller = new AbortController()

    searchTrains(from, to, date, { page }, controller.signal)
      .then(({ items, pagination }) => {
        // The requested page no longer exists; step back instead of showing
        // an empty page.
        if (items.length === 0 && page > 1) {
          setPage(page - 1)
          return
        }

        setResult({ key: resultKey, trains: items, pagination })
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return

        const requiresLogin =
          error instanceof TrainApiError && error.status === 401

        setResult({
          key: resultKey,
          error: requiresLogin
            ? "Sign in to search for trains."
            : error instanceof Error
              ? error.message
              : "The train search could not be completed.",
          requiresLogin,
        })
      })

    return () => controller.abort()
  }, [date, from, page, resultKey, searchKey, to, validationMessage])

  const isLoading =
    !validationMessage && result?.key !== resultKey

  const matchingResult =
    result?.key === resultKey ? result : undefined

  const searchPath = dashboardMode
    ? "/dashboard/passenger/search-trains"
    : "/#search-form"

  const loginReturnPath =
    `/trains/search?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&date=${encodeURIComponent(date)}`

  const loginHref =
    `/login?returnTo=${encodeURIComponent(loginReturnPath)}`

  return (
    <section className="bg-[#F4F7FA] px-4 pb-10 pt-2 text-[#142B45] sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-6xl">

        {/* Results heading */}
        <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#278B59]">
              <TrainFront size={17} />
              <span>RailWay Journey Search</span>
            </div>

            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Available Trains
            </h2>

            <p className="mt-1 text-sm text-[#718096]">
              Choose a train for your journey.
            </p>
          </div>

          <Link
            href={searchPath}
            className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-xl border border-[#D6E0E8] bg-white px-4 text-sm font-semibold text-[#142B45] shadow-sm transition hover:border-[#35C77A] hover:bg-[#F8FCF9] sm:self-auto"
          >
            <Search size={16} />
            Change Search
          </Link>
        </header>

        {/* Journey summary */}
        <section className="mb-7 overflow-hidden rounded-2xl border border-[#243D57] bg-[#142B45] shadow-[0_10px_28px_rgba(20,43,69,0.12)]">
          <div className="grid gap-5 p-5 sm:grid-cols-[1fr_auto_1fr_auto] sm:items-center sm:p-6">

            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/55">
                Departure
              </p>
              <p className="mt-1 truncate text-xl font-bold text-white sm:text-2xl">
                {from || "—"}
              </p>
            </div>

            <div className="hidden size-10 items-center justify-center rounded-full bg-white/10 text-[#35C77A] sm:flex">
              <ArrowRight size={20} />
            </div>

            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/55">
                Destination
              </p>
              <p className="mt-1 truncate text-xl font-bold text-white sm:text-2xl">
                {to || "—"}
              </p>
            </div>

            <div className="flex items-center gap-2 border-t border-white/15 pt-4 text-sm text-white/85 sm:border-l sm:border-t-0 sm:py-2 sm:pl-5 sm:pt-2">
              <CalendarDays
                size={18}
                className="shrink-0 text-[#35C77A]"
              />
              <span>{formatJourneyDate(date)}</span>
            </div>
          </div>
        </section>

        <p className="mb-6 max-w-3xl text-sm leading-6 text-[#718096]">
          These trains match your selected route. Open a train's details to
          check live seat availability and continue with booking.
        </p>

        {/* Validation error */}
        {validationMessage ? (
          <section
            role="alert"
            className="rounded-2xl border border-amber-200 bg-white p-6 shadow-sm"
          >
            <h3 className="text-lg font-bold text-[#142B45]">
              Check your search
            </h3>

            <p className="mt-2 text-sm text-[#667789]">
              {validationMessage}
            </p>

            <Link
              href={searchPath}
              className="mt-5 inline-flex min-h-10 items-center rounded-xl bg-[#142B45] px-5 text-sm font-semibold text-white transition hover:bg-[#203D5A]"
            >
              Change Search
            </Link>
          </section>

        ) : isLoading ? (
          /* Loading state */
          <div
            role="status"
            className="flex min-h-60 flex-col items-center justify-center rounded-2xl border border-[#DCE5EC] bg-white shadow-sm"
          >
            <LoaderCircle
              size={34}
              className="animate-spin text-[#35C77A]"
            />

            <p className="mt-4 font-semibold text-[#142B45]">
              Finding available trains...
            </p>

            <p className="mt-1 text-sm text-[#82909D]">
              Please wait a moment.
            </p>
          </div>

        ) : matchingResult?.error ? (
          /* API error */
          <section
            role="alert"
            className="rounded-2xl border border-rose-200 bg-white p-6 shadow-sm"
          >
            <h3 className="text-lg font-bold text-[#142B45]">
              Trains could not be loaded
            </h3>

            <p className="mt-2 text-sm text-[#667789]">
              {matchingResult.error}
            </p>

            {matchingResult.requiresLogin ? (
              <button
                type="button"
                onClick={() => router.push(loginHref)}
                className="mt-5 inline-flex min-h-10 items-center rounded-xl bg-[#142B45] px-5 text-sm font-semibold text-white transition hover:bg-[#203D5A]"
              >
                Sign In to Continue
              </button>
            ) : (
              <Link
                href={searchPath}
                className="mt-5 inline-flex min-h-10 items-center rounded-xl bg-[#142B45] px-5 text-sm font-semibold text-white transition hover:bg-[#203D5A]"
              >
                Try Again
              </Link>
            )}
          </section>

        ) : matchingResult?.trains?.length ? (
          /* Train results */
          <section aria-label="Matching trains">

            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-[#142B45]">
                  Matching Trains
                </h3>
                <p className="mt-1 text-sm text-[#82909D]">
                  Select your preferred train.
                </p>
              </div>

              <span className="inline-flex items-center gap-2 rounded-full border border-[#BFE8D0] bg-[#EAF8F0] px-4 py-2 text-sm font-bold text-[#208B53]">
                <TrainFront size={16} />
                {matchingResult.pagination?.total ??
                  matchingResult.trains.length}{" "}
                {(matchingResult.pagination?.total ??
                  matchingResult.trains.length) === 1
                  ? "Train"
                  : "Trains"}{" "}
                Found
              </span>
            </div>

            <div className="space-y-5">
              {matchingResult.trains.map((train) => (
                <TrainResultCard
                  key={train.id}
                  train={train}
                  from={from}
                  to={to}
                  date={date}
                />
              ))}
            </div>

            {matchingResult.pagination &&
              matchingResult.pagination.totalPages > 1 && (
                <div className="mt-6">
                  <Pagination
                    page={page}
                    totalPages={matchingResult.pagination.totalPages}
                    onPageChange={(nextPage) => {
                      if (nextPage !== page) setPage(nextPage)
                    }}
                  />
                </div>
              )}
          </section>

        ) : (
          /* Empty state */
          <section
            role="status"
            className="rounded-2xl border border-[#DCE5EC] bg-white px-6 py-12 text-center shadow-sm"
          >
            <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-[#EAF8F0] text-[#208B53]">
              <MapPin size={28} />
            </span>

            <h3 className="mt-5 text-xl font-bold text-[#142B45]">
              No Trains Found
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#718096]">
              We couldn't find any trains for this route. Try another
              departure or destination station.
            </p>

            <Link
              href={searchPath}
              className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#142B45] px-6 text-sm font-bold text-white transition hover:bg-[#203D5A]"
            >
              <Search size={16} />
              Search Again
            </Link>
          </section>
        )}
      </div>
    </section>
  )
}
