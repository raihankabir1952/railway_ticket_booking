
"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import {
  ArrowDownUp,
  CalendarDays,
  MapPin,
  Search,
  TrainFront,
  LoaderCircle,
} from "lucide-react"

import { getTrainSearchStations } from "@/lib/api/stations"
import {
  getBookingDateError,
  getDhakaBookingWindow,
  getDhakaToday,
} from "@/lib/dates"
import TrainSearchResults from "@/components/trains/search/TrainSearchResults"

import type { TrainSearchStation } from "@/types/station"

export default function PassengerSearchTrainsPage() {
  const router = useRouter()
  const resultsRef = useRef<HTMLDivElement>(null)

  const [stations, setStations] = useState<TrainSearchStation[]>([])
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [date, setDate] = useState(() => getDhakaToday())
  const [bookingWindow, setBookingWindow] = useState(() =>
    getDhakaBookingWindow(),
  )
  const { today, maxDate } = bookingWindow

  const [loadingStations, setLoadingStations] = useState(true)
  const [searchSubmitted, setSearchSubmitted] = useState(false)
  const [error, setError] = useState("")

  const refreshBookingWindow = () => {
    setBookingWindow(getDhakaBookingWindow())
  }

  useEffect(() => {
    let active = true

    getTrainSearchStations()
      .then((data) => {
        if (active) setStations(data)
      })
      .catch((error: unknown) => {
        if (active) {
          setError(
            error instanceof Error
              ? error.message
              : "Unable to load stations. Please refresh the page.",
          )
        }
      })
      .finally(() => {
        if (active) setLoadingStations(false)
      })

    return () => {
      active = false
    }
  }, [])

  // Automatically bring search results into view
  useEffect(() => {
    if (searchSubmitted) {
      resultsRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      })
    }
  }, [searchSubmitted])

  const handleSwap = () => {
    setFrom(to)
    setTo(from)
    setSearchSubmitted(false)
    setError("")
  }

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError("")

    if (!from || !to || !date) {
      setError("Please select your departure, destination and journey date.")
      return
    }

    if (from === to) {
      setError("Departure and destination stations must be different.")
      return
    }

    const dateError = getBookingDateError(date)
    if (dateError) {
      refreshBookingWindow()
      setError(dateError)
      return
    }

    setSearchSubmitted(true)

    router.replace(
      `/dashboard/passenger/search-trains?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&date=${encodeURIComponent(date)}`,
      { scroll: false },
    )
  }

  const selectClass =
    "h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 outline-none [color-scheme:light] transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-70"

  const labelClass =
    "mb-1.5 flex items-center gap-2 text-xs font-bold text-slate-700"

  return (
    <main className="min-h-screen bg-[#F5F3FF] px-4 py-4 text-slate-800 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">

        {/* Compact Page Heading */}
        <header className="mb-4 flex items-center gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-200">
            <TrainFront size={21} />
          </div>

          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-800 sm:text-2xl">
              Search Trains
            </h1>
            <p className="text-xs text-slate-500">
              Find and book your preferred journey.
            </p>
          </div>
        </header>

        {/* Compact Search Form */}
        <section className="overflow-hidden rounded-xl border border-violet-100 bg-white shadow-sm">

          <div className="flex items-center gap-2 border-b border-violet-100 bg-gradient-to-r from-indigo-50 to-violet-50 px-4 py-3">
            <Search size={17} className="text-indigo-600" />

            <h2 className="text-sm font-bold text-slate-800">
              Plan Your Journey
            </h2>

            <span className="ml-auto text-[11px] text-slate-500">
              Select route and date
            </span>
          </div>

          <form onSubmit={handleSearch} className="p-4 sm:p-5">

            <div className="grid items-end gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_minmax(0,1fr)]">

              {/* From Station */}
              <div className="min-w-0">
                <label htmlFor="from" className={labelClass}>
                  <MapPin size={14} className="text-indigo-600" />
                  From Station
                </label>

                <select
                  id="from"
                  value={from}
                  onChange={(event) => {
                    setFrom(event.target.value)
                    setSearchSubmitted(false)
                  }}
                  disabled={loadingStations}
                  className={selectClass}
                >
                  <option value="" className="bg-white text-slate-800">
                    {loadingStations ? "Loading stations..." : "Select departure"}
                  </option>

                  {stations.map((station) => (
                    <option
                      key={station.code ?? station.name}
                      value={station.name}
                      className="bg-white text-slate-900"
                    >
                      {station.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Swap */}
              <div className="flex justify-center pb-0.5">
                <button
                  type="button"
                  onClick={handleSwap}
                  disabled={!from && !to}
                  aria-label="Swap departure and destination"
                  title="Swap stations"
                  className="flex size-9 items-center justify-center rounded-full border border-violet-200 bg-violet-50 text-indigo-600 transition hover:border-indigo-400 hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowDownUp size={16} />
                </button>
              </div>

              {/* To Station */}
              <div className="min-w-0">
                <label htmlFor="to" className={labelClass}>
                  <MapPin size={14} className="text-violet-600" />
                  To Station
                </label>

                <select
                  id="to"
                  value={to}
                  onChange={(event) => {
                    setTo(event.target.value)
                    setSearchSubmitted(false)
                  }}
                  disabled={loadingStations}
                  className={selectClass}
                >
                  <option value="" className="bg-white text-slate-800">
                    Select destination
                  </option>

                  {stations.map((station) => (
                    <option
                      key={station.code ?? station.name}
                      value={station.name}
                      className="bg-white text-slate-900"
                    >
                      {station.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Journey Date */}
              <div className="min-w-0">
                <label htmlFor="journeyDate" className={labelClass}>
                  <CalendarDays size={14} className="text-indigo-600" />
                  Journey Date
                </label>

                <input
                  id="journeyDate"
                  type="date"
                  min={today}
                  max={maxDate}
                  value={date}
                  onFocus={refreshBookingWindow}
                  onChange={(event) => {
                    setDate(event.target.value)
                    refreshBookingWindow()
                    setSearchSubmitted(false)
                  }}
                  className={`${selectClass} cursor-pointer`}
                />
              </div>
            </div>

            {/* Error */}
            {error && (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-600"
              >
                {error}
              </p>
            )}

            {/* Search Action */}
            <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[11px] text-slate-400">
                Choose your departure, destination and travel date.
              </p>

              <button
                type="submit"
                disabled={loadingStations}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-6 text-sm font-bold text-white shadow-sm shadow-indigo-200 transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loadingStations ? (
                  <LoaderCircle size={16} className="animate-spin" />
                ) : (
                  <Search size={16} />
                )}
                Search Trains
              </button>
            </div>
          </form>
        </section>

        {/* Search Results */}
        {searchSubmitted && (
          <div
            ref={resultsRef}
            className="scroll-mt-4 pt-4"
          >
            <TrainSearchResults
              from={from}
              to={to}
              date={date}
              dashboardMode
            />
          </div>
        )}
      </div>
    </main>
  )
}
