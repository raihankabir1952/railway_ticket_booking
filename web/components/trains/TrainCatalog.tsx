"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  ChevronDown,
  Filter,
  Info,
  Search,
  TrainFront,
  X,
} from "lucide-react"

import { getPublicTrains } from "@/lib/api/trains"
import { getTrainSearchStations } from "@/lib/api/stations"
import { Pagination } from "@/components/ui/pagination"
import type { PaginationMeta } from "@/types/pagination"
import type { TrainSearchStation } from "@/types/station"
import type { PublicTrainSummary } from "@/types/train"
import TrainCatalogCard from "./TrainCatalogCard"

interface CatalogResult {
  key: string
  trains?: PublicTrainSummary[]
  pagination?: PaginationMeta
  error?: string
}

const selectClassName =
  "h-12 w-full appearance-none rounded-xl border border-[#D6E0E8] bg-[#F7FAFC] pl-4 pr-10 text-sm font-semibold text-[#142B45] outline-none transition focus:border-[#35C77A] focus:bg-white focus:ring-4 focus:ring-[#35C77A]/10 disabled:cursor-not-allowed disabled:opacity-60"

const heroFacts = [
  "Active trains only",
  "Full-route fares in BDT",
  "Weekly off-day schedule",
  "Advisory seat counts",
]

function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    const networkMessages = [
      "Failed to fetch",
      "Load failed",
      "NetworkError when attempting to fetch resource.",
    ]

    if (networkMessages.includes(error.message)) {
      return "The train list could not be loaded. Please check your connection and try again."
    }

    return error.message
  }

  return "The train list could not be loaded. Please try again."
}

export default function TrainCatalog() {
  const [stations, setStations] = useState<TrainSearchStation[]>([])
  const [stationsUnavailable, setStationsUnavailable] = useState(false)

  const [origin, setOrigin] = useState("")
  const [destination, setDestination] = useState("")
  const [page, setPage] = useState(1)
  const [reloadKey, setReloadKey] = useState(0)

  const queryKey = `${origin}\u0000${destination}`

  // A new filter always starts on the first page. This runs during render so
  // the effect below never requests the previous page for new filters.
  const [lastQueryKey, setLastQueryKey] = useState(queryKey)

  if (lastQueryKey !== queryKey) {
    setLastQueryKey(queryKey)
    if (page !== 1) setPage(1)
  }

  // Identifies the response matching the current filters, page and retry, so
  // stale results are never shown as fresh.
  const resultKey = `${queryKey}::${page}::${reloadKey}`

  const [result, setResult] = useState<CatalogResult>()

  // Station options come from the public station list used by the search form.
  useEffect(() => {
    const controller = new AbortController()

    getTrainSearchStations(controller.signal)
      .then((data) => {
        setStations(data)
        setStationsUnavailable(false)
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return

        setStationsUnavailable(true)
      })

    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    getPublicTrains(
      {
        page,
        origin: origin || undefined,
        destination: destination || undefined,
      },
      controller.signal,
    )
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

        setResult({
          key: resultKey,
          error: errorMessage(error),
        })
      })

    return () => controller.abort()
  }, [destination, origin, page, resultKey])

  const isLoading = result?.key !== resultKey
  const matchingResult = result?.key === resultKey ? result : undefined

  const hasFilters = origin !== "" || destination !== ""

  const totalCount =
    matchingResult?.pagination?.total ?? matchingResult?.trains?.length ?? 0

  function clearFilters() {
    setOrigin("")
    setDestination("")
  }

  return (
    <main className="relative isolate min-h-screen overflow-hidden bg-[#F4F7FA] text-[#142B45]">
      {/* Soft page texture, sitting above the base background and under the
          content. The navy hero below paints over the top portion. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.45]"
        style={{
          backgroundImage:
            "radial-gradient(rgba(20, 43, 69, 0.16) 1px, transparent 1px)",
          backgroundSize: "26px 26px",
        }}
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-40 top-[420px] size-[420px] rounded-full bg-[#35C77A]/10 blur-[130px]"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 top-[680px] size-[460px] rounded-full bg-[#142B45]/10 blur-[130px]"
      />

      {/* Hero band */}
      <section
        aria-labelledby="trains-heading"
        className="relative isolate overflow-hidden bg-[#0F2337]"
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(135deg,#0C1D30_0%,#142B45_48%,#1C3E60_100%)]"
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              "radial-gradient(#FFFFFF 1px, transparent 1px)",
            backgroundSize: "28px 28px",
          }}
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 right-[-10%] size-[440px] rounded-full bg-[#35C77A]/20 blur-[130px]"
        />

        <TrainFront
          aria-hidden="true"
          size={340}
          strokeWidth={0.8}
          className="pointer-events-none absolute -right-10 top-10 hidden text-white/[0.05] lg:block"
        />

        <div className="relative z-10 mx-auto w-full max-w-6xl px-4 pt-12 pb-24 sm:px-6 sm:pt-16 sm:pb-28 lg:px-8">
          <div className="flex flex-col gap-9 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#35C77A]/30 bg-[#35C77A]/10 px-4 py-1.5 text-[11px] font-bold tracking-[0.16em] text-[#72E8A6] uppercase">
                <span className="size-1.5 rounded-full bg-[#35C77A] shadow-[0_0_10px_#35C77A]" />
                RailWay Train Catalog
              </span>

              <h1
                id="trains-heading"
                className="mt-4 text-3xl leading-tight font-bold tracking-tight text-white sm:text-4xl lg:text-[2.75rem]"
              >
                Available Trains
              </h1>

              <p className="mt-3 max-w-xl text-sm leading-6 text-[#C3D2E1] sm:text-base sm:leading-7">
                Browse the trains that are currently running. Full-route fares
                and weekly schedules are shown below; open a train to check live
                seat availability for your journey.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3">
                <Link
                  href="/#search-form"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#35C77A] px-5 text-sm font-bold text-[#0B1929] shadow-[0_10px_24px_-12px_rgba(53,199,122,0.9)] transition-colors hover:bg-[#4AD88C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A]"
                >
                  <Search aria-hidden="true" size={16} />
                  Search by route
                </Link>

                <span className="text-xs font-medium text-[#93A9BD]">
                  No account needed to browse
                </span>
              </div>
            </div>

            {/* Small context panel, desktop only */}
            <div className="hidden w-full max-w-xs shrink-0 rounded-2xl border border-white/15 bg-white/[0.06] p-5 backdrop-blur-sm lg:block">
              <p className="flex items-center gap-2 text-[11px] font-bold tracking-[0.14em] text-[#9DB1C4] uppercase">
                <TrainFront aria-hidden="true" size={14} className="text-[#35C77A]" />
                What you will find
              </p>

              <ul className="mt-4 space-y-2.5">
                {heroFacts.map((fact) => (
                  <li
                    key={fact}
                    className="flex items-center gap-2.5 text-sm text-[#DCE7F1]"
                  >
                    <span
                      aria-hidden="true"
                      className="size-1.5 shrink-0 rounded-full bg-[#35C77A]"
                    />
                    {fact}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Content */}
      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6 lg:px-8">
        {/* Filters, overlapping the hero */}
        <section
          aria-label="Filter trains"
          className="-mt-16 rounded-2xl border border-[#D8E3EB] bg-white p-4 shadow-[0_28px_55px_-30px_rgba(20,43,69,0.55)] sm:p-6"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-xl bg-[#EAF8F0] text-[#208B53]">
                <Filter aria-hidden="true" size={16} />
              </span>

              <div className="min-w-0">
                <h2 className="text-sm font-bold text-[#142B45]">
                  Filter by route
                </h2>

                <p className="text-xs text-[#64748B]">
                  Match origin and destination
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={clearFilters}
              disabled={!hasFilters}
              className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-[#D6E0E8] bg-white px-3 text-xs font-bold text-[#142B45] transition-colors hover:border-[#35C77A] hover:bg-[#F8FCF9] disabled:cursor-not-allowed disabled:border-[#E5EBF0] disabled:text-[#94A3B0]"
            >
              <X aria-hidden="true" size={13} />
              Clear
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold tracking-[0.12em] text-[#64748B] uppercase">
                <span className="size-1.5 rounded-full bg-[#35C77A]" />
                From station
              </span>

              <div className="relative">
                <select
                  value={origin}
                  onChange={(event) => setOrigin(event.target.value)}
                  disabled={stationsUnavailable}
                  className={selectClassName}
                >
                  <option value="">Any origin</option>

                  {stations.map((station) => (
                    <option key={station.name} value={station.name}>
                      {station.name}
                      {station.code ? ` (${station.code})` : ""}
                    </option>
                  ))}
                </select>

                <ChevronDown
                  aria-hidden="true"
                  size={16}
                  className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-[#64748B]"
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold tracking-[0.12em] text-[#64748B] uppercase">
                <span className="size-1.5 rounded-full bg-[#142B45]" />
                To station
              </span>

              <div className="relative">
                <select
                  value={destination}
                  onChange={(event) => setDestination(event.target.value)}
                  disabled={stationsUnavailable}
                  className={selectClassName}
                >
                  <option value="">Any destination</option>

                  {stations.map((station) => (
                    <option key={station.name} value={station.name}>
                      {station.name}
                      {station.code ? ` (${station.code})` : ""}
                    </option>
                  ))}
                </select>

                <ChevronDown
                  aria-hidden="true"
                  size={16}
                  className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-[#64748B]"
                />
              </div>
            </label>
          </div>

          {stationsUnavailable && (
            <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-amber-700">
              <Filter aria-hidden="true" size={13} />
              Station filters are unavailable right now. Showing all active
              trains.
            </p>
          )}
        </section>

        <div className="mt-8">
          {/* Loading */}
          {isLoading ? (
            <div aria-busy="true" className="grid gap-5 lg:grid-cols-2">
              {[1, 2, 3, 4].map((item) => (
                <div
                  key={item}
                  className="overflow-hidden rounded-3xl border border-[#E1E9F0] bg-white shadow-[0_18px_40px_-28px_rgba(20,43,69,0.4)]"
                >
                  <div className="h-1 bg-[#E6EEF3]" />

                  <div className="animate-pulse space-y-4 p-5">
                    <div className="flex items-center gap-3">
                      <div className="size-11 rounded-xl bg-[#E8EEF3]" />

                      <div className="flex-1 space-y-2">
                        <div className="h-4 w-2/3 rounded bg-[#E8EEF3]" />
                        <div className="h-3 w-1/3 rounded bg-[#EEF3F7]" />
                      </div>
                    </div>

                    <div className="h-16 rounded-xl bg-[#F1F5F8]" />

                    <div className="grid grid-cols-2 gap-2">
                      <div className="h-12 rounded-xl bg-[#F1F5F8]" />
                      <div className="h-12 rounded-xl bg-[#F1F5F8]" />
                    </div>

                    <div className="h-14 rounded-xl bg-[#142B45]/10" />
                  </div>
                </div>
              ))}
            </div>
          ) : matchingResult?.error ? (
            /* Error state */
            <section
              role="alert"
              className="rounded-3xl border border-rose-200 bg-white p-6 shadow-[0_24px_50px_-32px_rgba(20,43,69,0.5)] sm:p-8"
            >
              <span className="grid size-12 place-items-center rounded-2xl bg-rose-50 text-rose-600">
                <Info aria-hidden="true" size={22} />
              </span>

              <h2 className="mt-4 text-lg font-bold text-[#142B45]">
                Trains could not be loaded
              </h2>

              <p className="mt-2 max-w-xl text-sm leading-6 text-[#5F7285]">
                {matchingResult.error}
              </p>

              <button
                type="button"
                onClick={() => setReloadKey((key) => key + 1)}
                className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-[#142B45] px-5 text-sm font-bold text-white transition-colors hover:bg-[#203D5A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A]"
              >
                Try Again
              </button>
            </section>
          ) : matchingResult?.trains?.length ? (
            /* Train list */
            <section aria-label="Available trains">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-[#142B45] sm:text-xl">
                    {hasFilters ? "Matching Trains" : "All Active Trains"}
                  </h2>

                  <p className="mt-1 text-sm text-[#64748B]">
                    {hasFilters
                      ? "Trains whose origin and destination match your filters."
                      : "Every train currently open for booking."}
                  </p>
                </div>

                <span className="inline-flex items-center gap-2 rounded-full border border-[#CFE3D8] bg-white px-4 py-2 text-sm font-bold text-[#208B53] shadow-sm">
                  <span className="size-1.5 rounded-full bg-[#35C77A]" />
                  {totalCount} {totalCount === 1 ? "Train" : "Trains"}
                </span>
              </div>

              <div className="grid gap-5 lg:grid-cols-2">
                {matchingResult.trains.map((train) => (
                  <TrainCatalogCard key={train.id} train={train} />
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
              className="relative overflow-hidden rounded-3xl border border-[#DCE5EC] bg-white px-6 py-12 text-center shadow-[0_24px_50px_-32px_rgba(20,43,69,0.5)] sm:py-14"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-[linear-gradient(180deg,#EAF8F0_0%,rgba(234,248,240,0)_100%)]"
              />

              <div className="relative">
                <span className="mx-auto grid size-16 place-items-center rounded-2xl border border-[#BFE8D0] bg-[#EAF8F0] text-[#208B53]">
                  <TrainFront aria-hidden="true" size={28} />
                </span>

                <h2 className="mt-5 text-xl font-bold text-[#142B45]">
                  {hasFilters ? "No matching trains" : "No trains available"}
                </h2>

                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#5F7285]">
                  {hasFilters
                    ? "No active train currently runs between those stations. Try another combination or clear the filters."
                    : "There are no active trains listed right now. Please check back shortly."}
                </p>

                {hasFilters ? (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#142B45] px-6 text-sm font-bold text-white transition-colors hover:bg-[#203D5A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A]"
                  >
                    <X aria-hidden="true" size={16} />
                    Clear Filters
                  </button>
                ) : (
                  <Link
                    href="/#search-form"
                    className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#142B45] px-6 text-sm font-bold text-white transition-colors hover:bg-[#203D5A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A]"
                  >
                    <Search aria-hidden="true" size={16} />
                    Search Trains
                  </Link>
                )}
              </div>
            </section>
          )}
        </div>

        {/* Advisory note */}
        {!isLoading && !matchingResult?.error && (
          <div className="mt-8 flex flex-col items-center justify-center gap-2 rounded-2xl border border-[#DDE6EE] bg-white/75 px-4 py-3.5 text-center text-xs leading-5 text-[#5F7285] sm:flex-row sm:text-left">
            <Info
              aria-hidden="true"
              size={15}
              className="shrink-0 text-[#208B53]"
            />
            Seat counts are advisory and refreshed whenever this page loads.
          </div>
        )}
      </div>
    </main>
  )
}
