"use client"

import { useEffect, useState, type FormEvent, type KeyboardEvent } from "react"
import { useRouter } from "next/navigation"
import { CalendarDays, LoaderCircle, MapPin, Search } from "lucide-react"
import { motion, useReducedMotion } from "framer-motion"
import { authClient } from "@/lib/auth-client"
import { getTrainSearchStations } from "@/lib/api/stations"
import { getBookingDateError, getDhakaBookingWindow } from "@/lib/dates"
import type { TrainSearchStation } from "@/types/station"

interface SearchableStationFieldProps {
  id: string
  label: string
  placeholder: string
  query: string
  stations: TrainSearchStation[]
  excludedStationName?: string
  isLoading: boolean
  error?: string
  onQueryChange: (value: string) => void
  onSelect: (station: TrainSearchStation) => void
}

function SearchableStationField({
  id,
  label,
  placeholder,
  query,
  stations,
  excludedStationName,
  isLoading,
  error,
  onQueryChange,
  onSelect,
}: SearchableStationFieldProps) {
  const [isOpen, setIsOpen] = useState(false)
  const filteredStations = stations.filter(
    (station) =>
      station.name.toLocaleLowerCase() !==
        excludedStationName?.toLocaleLowerCase() &&
      `${station.name} ${station.code ?? ""}`
        .toLocaleLowerCase()
        .includes(query.trim().toLocaleLowerCase()),
  )

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setIsOpen(false)
      return
    }

    if (event.key === "Enter" && isOpen && filteredStations[0]) {
      event.preventDefault()
      onSelect(filteredStations[0])
      onQueryChange(filteredStations[0].name)
      setIsOpen(false)
    }

    if (event.key === "ArrowDown" && !isOpen) setIsOpen(true)
  }

  return (
    <div
      className={`relative min-w-0 rounded-2xl border bg-slate-50/80 px-4 py-3 transition-colors focus-within:border-[#35C77A] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#35C77A]/10 ${
        error ? "border-rose-400" : "border-slate-200"
      }`}
    >
      <label
        htmlFor={id}
        className="block text-xs font-semibold text-[#142B45]/65"
      >
        {label}
      </label>
      <div className="mt-1.5 flex items-center gap-2.5">
        <MapPin
          aria-hidden="true"
          size={17}
          strokeWidth={1.8}
          className="shrink-0 text-[#142B45]/55"
        />
        <input
          id={id}
          name={id}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls={`${id}-stations`}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          placeholder={isLoading ? "Loading stations…" : placeholder}
          autoComplete="off"
          disabled={isLoading}
          value={query}
          onChange={(event) => {
            onQueryChange(event.target.value)
            setIsOpen(true)
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          onBlur={() => setIsOpen(false)}
          className="w-full min-w-0 bg-transparent text-sm font-semibold text-[#142B45] outline-none placeholder:font-normal placeholder:text-slate-400 disabled:cursor-wait"
        />
      </div>
      {isOpen && !isLoading && (
        <ul
          id={`${id}-stations`}
          role="listbox"
          aria-label={`${label} stations`}
          className="absolute top-full right-0 left-0 z-30 mt-2 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl"
        >
          {filteredStations.length > 0 ? (
            filteredStations.map((station) => (
              <li key={station.name.toLocaleLowerCase()} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    onSelect(station)
                    onQueryChange(station.name)
                    setIsOpen(false)
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm text-[#142B45] transition-colors hover:bg-[#F4F7FA] focus-visible:bg-[#F4F7FA] focus-visible:outline-none"
                >
                  <span className="font-medium">{station.name}</span>
                  {station.code && (
                    <span className="text-xs text-[#64748B]">
                      {station.code}
                    </span>
                  )}
                </button>
              </li>
            ))
          ) : (
            <li className="px-3 py-2.5 text-sm text-[#64748B]">
              No active train routes include this station.
            </li>
          )}
        </ul>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs text-rose-700">
          {error}
        </p>
      )}
    </div>
  )
}

export default function SearchForm() {
  const router = useRouter()
  const shouldReduceMotion = useReducedMotion() ?? false
  const { data: session, isPending: isSessionPending } = authClient.useSession()
  const [stations, setStations] = useState<TrainSearchStation[]>([])
  const [isLoadingStations, setIsLoadingStations] = useState(true)
  const [stationsError, setStationsError] = useState("")
  const [fromQuery, setFromQuery] = useState("")
  const [toQuery, setToQuery] = useState("")
  const [fromStation, setFromStation] =
    useState<TrainSearchStation | null>(null)
  const [toStation, setToStation] =
    useState<TrainSearchStation | null>(null)
  const [journeyDate, setJourneyDate] = useState("")
  const [validationMessage, setValidationMessage] = useState("")
  const [isSearching, setIsSearching] = useState(false)
  const [bookingWindow, setBookingWindow] = useState(() =>
    getDhakaBookingWindow(),
  )
  const { today, maxDate } = bookingWindow

  function refreshBookingWindow() {
    setBookingWindow(getDhakaBookingWindow())
  }

  useEffect(() => {
    const controller = new AbortController()

    getTrainSearchStations(controller.signal)
      .then((loadedStations) => {
        setStations(loadedStations)
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return
        setStationsError(
          error instanceof Error
            ? error.message
            : "Could not load active stations.",
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoadingStations(false)
      })

    return () => controller.abort()
  }, [])

  function updateFromStation(station: TrainSearchStation) {
    setFromStation(station)
    setFromQuery(station.name)
    if (
      toStation?.name.toLocaleLowerCase() ===
      station.name.toLocaleLowerCase()
    ) {
      setToStation(null)
      setToQuery("")
    }
    setValidationMessage("")
  }

  function updateToStation(station: TrainSearchStation) {
    setToStation(station)
    setToQuery(station.name)
    setValidationMessage("")
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setValidationMessage("")

    if (stationsError) {
      setValidationMessage(stationsError)
      return
    }
    if (!fromStation) {
      setValidationMessage("Choose a departure station from the suggestions.")
      return
    }
    if (!toStation) {
      setValidationMessage("Choose a destination station from the suggestions.")
      return
    }
    if (
      fromStation.name.toLocaleLowerCase() ===
      toStation.name.toLocaleLowerCase()
    ) {
      setValidationMessage("From and To stations must be different.")
      return
    }
    const dateError = getBookingDateError(journeyDate)
    if (dateError) {
      refreshBookingWindow()
      setValidationMessage(dateError)
      return
    }
    if (isSessionPending) {
      setValidationMessage("Checking your login status. Please try again.")
      return
    }

    const searchPath = `/trains/search?from=${encodeURIComponent(
      fromStation.name,
    )}&to=${encodeURIComponent(toStation.name)}&date=${encodeURIComponent(
      journeyDate,
    )}`

    if (!session) {
      router.push(`/login?returnTo=${encodeURIComponent(searchPath)}`)
      return
    }

    setIsSearching(true)
    router.push(searchPath)
  }

  const isDateValidationMessage =
    validationMessage === "Choose a journey date." ||
    validationMessage === "Enter a valid journey date." ||
    validationMessage === "Journey date cannot be in the past." ||
    validationMessage.startsWith(
      "Journey date must be within the 7-day booking window",
    )

  return (
    <form
      id="search-form"
      role="search"
      aria-label="Search train journeys"
      onSubmit={handleSubmit}
      className="rounded-[28px] border border-white/80 bg-white p-3 shadow-[0_24px_70px_rgba(7,22,38,0.28)] sm:p-4"
    >
      <div className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.9fr)_auto]">
        <SearchableStationField
          id="from"
          label="From"
          placeholder="Departure station"
          query={fromQuery}
          stations={stations}
          isLoading={isLoadingStations}
          error={!fromStation && validationMessage.startsWith("Choose a departure") ? validationMessage : undefined}
          onQueryChange={(value) => {
            setFromQuery(value)
            if (fromStation && fromStation.name !== value) setFromStation(null)
            setValidationMessage("")
          }}
          onSelect={updateFromStation}
        />
        <SearchableStationField
          id="to"
          label="To"
          placeholder="Destination station"
          query={toQuery}
          stations={stations}
          excludedStationName={fromStation?.name}
          isLoading={isLoadingStations}
          error={!toStation && validationMessage.startsWith("Choose a destination") ? validationMessage : undefined}
          onQueryChange={(value) => {
            setToQuery(value)
            if (toStation && toStation.name !== value) setToStation(null)
            setValidationMessage("")
          }}
          onSelect={updateToStation}
        />
        <div
          className={`min-w-0 rounded-2xl border bg-slate-50/80 px-4 py-3 transition-colors focus-within:border-[#35C77A] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#35C77A]/10 ${
            isDateValidationMessage
              ? "border-rose-400"
              : "border-slate-200"
          }`}
        >
          <label
            htmlFor="journey-date"
            className="block text-xs font-semibold text-[#142B45]/65"
          >
            Journey Date
          </label>
          <div className="mt-1.5 flex items-center gap-2.5">
            <CalendarDays
              aria-hidden="true"
              size={17}
              strokeWidth={1.8}
              className="shrink-0 text-[#142B45]/55"
            />
            <input
              id="journey-date"
              name="journey-date"
              type="date"
              min={today}
              max={maxDate}
              required
              value={journeyDate}
              onFocus={refreshBookingWindow}
              onChange={(event) => {
                setJourneyDate(event.target.value)
                refreshBookingWindow()
                setValidationMessage("")
              }}
              className="w-full min-w-0 bg-transparent text-sm font-semibold text-[#142B45] outline-none"
            />
          </div>
        </div>
        <motion.button
          type="submit"
          disabled={isSearching || isLoadingStations || isSessionPending}
          whileHover={
            shouldReduceMotion || isSearching ? undefined : { scale: 1.03 }
          }
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="inline-flex min-h-14 items-center justify-center gap-2.5 rounded-2xl bg-[#142B45] px-6 text-sm font-semibold text-white shadow-[0_8px_18px_rgba(20,43,69,0.18)] transition-colors hover:bg-[#1b3859] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A] disabled:cursor-not-allowed disabled:opacity-70 md:col-span-2 xl:col-span-1"
        >
          {isSearching ? (
            <LoaderCircle
              aria-hidden="true"
              size={18}
              className="animate-spin motion-reduce:animate-none"
            />
          ) : (
            <Search
              aria-hidden="true"
              size={18}
              strokeWidth={2}
              className="text-[#35C77A]"
            />
          )}
          {isSearching ? "Searching…" : "Search Trains"}
        </motion.button>
      </div>
      {(stationsError || validationMessage) && (
        <p
          role="alert"
          className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800"
        >
          {stationsError || validationMessage}
        </p>
      )}
    </form>
  )
}
