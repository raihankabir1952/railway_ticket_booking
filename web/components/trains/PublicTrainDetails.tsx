
"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import {
  ArrowLeft,
  LoaderCircle,
  MapPin,
  TrainFront,
} from "lucide-react"
import { toast } from "sonner"
import {
  getPublicTrainDetails,
  TrainApiError,
} from "@/lib/api/trains"
import { getAvailability } from "@/lib/api/booking"
import { getBookingDateError } from "@/lib/dates"
import type { PublicTrainDetails as PublicTrain } from "@/types/train"

function formatTime(value: string | null | undefined): string {
  if (!value || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    return "Not available"
  }

  const [hours, minutes] = value.split(":").map(Number)
  const period = hours >= 12 ? "PM" : "AM"

  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${period}`
}

function formatDate(value?: string): string {
  if (!value) return "Not available"

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return "Not available"

  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeZone: "Asia/Dhaka",
  }).format(date)
}

function formatFare(amountMinor: number): string {
  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    minimumFractionDigits: 2,
  }).format(amountMinor / 100)
}

function DetailRow({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <div className="flex items-start justify-between gap-5 border-b border-[#E8EEF2] py-3 last:border-0 last:pb-0">
      <dt className="text-sm text-[#667789]">{label}</dt>
      <dd className="text-right text-sm font-medium text-[#142B45]">
        {value}
      </dd>
    </div>
  )
}

export default function PublicTrainDetails({
  trainId,
}: {
  trainId: string
}) {
  const searchParams = useSearchParams()

  const from = searchParams.get("from") || ""
  const to = searchParams.get("to") || ""
  const date = searchParams.get("date") || ""
  const bookingDateError = date ? getBookingDateError(date) : ""

  const bookingUrl =
    `/booking?trainId=${encodeURIComponent(trainId)}` +
    `&from=${encodeURIComponent(from)}` +
    `&to=${encodeURIComponent(to)}` +
    `&date=${encodeURIComponent(date)}`

  const [result, setResult] = useState<{
    trainId: string
    train?: PublicTrain
    error?: string
    notFound?: boolean
  }>()

  const [availability, setAvailability] = useState<
    Awaited<ReturnType<typeof getAvailability>> | null
  >(null)

  const [isLoadingAvailability, setIsLoadingAvailability] = useState(false)
  const [availabilityError, setAvailabilityError] = useState("")

  const isLoading = result?.trainId !== trainId
  const train = result?.trainId === trainId ? result.train : undefined

  const errorMessage =
    result?.trainId === trainId ? (result.error ?? "") : ""

  const isNotFound =
    result?.trainId === trainId && result.notFound === true

  // Load train details
  useEffect(() => {
    const controller = new AbortController()

    getPublicTrainDetails(trainId, controller.signal)
      .then((details) => setResult({ trainId, train: details }))
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return

        const notFound =
          error instanceof TrainApiError &&
          (error.status === 400 || error.status === 404)

        const message =
          error instanceof Error
            ? error.message
            : "Could not load this train's details."

        setResult({ trainId, error: message, notFound })

        if (!notFound) toast.error(message)
      })

    return () => controller.abort()
  }, [trainId])

  // Load live seat availability
  useEffect(() => {
    const controller = new AbortController()
    const isMissingQuery = !from || !to || !date || bookingDateError
    let isFirstLoad = true

    const resetAvailability = () => {
      setAvailability(null)
      setAvailabilityError("")
      setIsLoadingAvailability(false)
    }

    const loadAvailability = async () => {
      if (isMissingQuery) {
        resetAvailability()
        return
      }

      try {
        if (isFirstLoad) {
          setAvailability(null)
          setAvailabilityError("")
          setIsLoadingAvailability(true)
        }

        const data = await getAvailability(
          {
            trainId,
            fromStation: from,
            toStation: to,
            journeyDate: date,
          },
          controller.signal,
        )

        setAvailability(data)
        setAvailabilityError("")
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return
        }

        setAvailability(null)
        setAvailabilityError(
          error instanceof Error
            ? error.message
            : "Could not load seat availability.",
        )
      } finally {
        isFirstLoad = false
        setIsLoadingAvailability(false)
      }
    }

    loadAvailability()

    if (isMissingQuery) {
      return () => controller.abort()
    }

    const intervalId = setInterval(loadAvailability, 15000)

    return () => {
      controller.abort()
      clearInterval(intervalId)
    }
  }, [trainId, from, to, date, bookingDateError])

  if (isLoading) {
    return (
      <main className="min-h-[calc(100vh-76px)] bg-[#F4F7FA] px-4 py-8 text-[#142B45] sm:px-6 sm:py-10 lg:px-8">
        <div
          role="status"
          className="mx-auto flex min-h-56 w-full max-w-5xl items-center justify-center gap-3 rounded-2xl border border-[#DCE5EC] bg-white text-sm text-[#52677A]"
        >
          <LoaderCircle
            aria-hidden="true"
            className="size-5 animate-spin text-[#35C77A] motion-reduce:animate-none"
          />
          Loading train details…
        </div>
      </main>
    )
  }

  if (!train) {
    return (
      <main className="min-h-[calc(100vh-76px)] bg-[#F4F7FA] px-4 py-8 text-[#142B45] sm:px-6 sm:py-10 lg:px-8">
        <section
          role={isNotFound ? "status" : "alert"}
          className="mx-auto w-full max-w-5xl rounded-2xl border border-[#DCE5EC] bg-white p-6 sm:p-8"
        >
          <h1 className="text-2xl font-semibold">
            {isNotFound
              ? "Train not found"
              : "Train details could not be loaded"}
          </h1>

          <p className="mt-2 text-sm leading-6 text-[#52677A]">
            {errorMessage || "The requested train is unavailable."}
          </p>

          <Link
            href="/"
            className="mt-5 inline-flex min-h-10 items-center justify-center rounded-lg bg-[#142B45] px-4 text-sm font-semibold text-white hover:bg-[#1D3B5B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A]"
          >
            Search trains
          </Link>
        </section>
      </main>
    )
  }

  const route = train.route
  const createdDate = formatDate(train.createdAt)

  return (
    <main className="min-h-[calc(100vh-76px)] bg-[#F4F7FA] px-4 py-8 text-[#142B45] sm:px-6 sm:py-10 lg:px-8">
      <div className="mx-auto w-full max-w-5xl">
        <Link
          href="/"
          className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-[#52677A] hover:text-[#142B45] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#35C77A]"
        >
          <ArrowLeft aria-hidden="true" size={16} />
          Search another route
        </Link>

        <header className="mb-6 overflow-hidden rounded-2xl bg-[#142B45] text-white shadow-[0_12px_30px_rgba(20,43,69,0.14)]">
          <div className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div className="flex items-center gap-4">
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white/10 text-[#35C77A]">
                <TrainFront aria-hidden="true" size={27} />
              </span>

              <div>
                <p className="text-sm font-medium text-white/65">
                  Train {train.number}
                </p>
                <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
                  {train.name}
                </h1>
              </div>
            </div>

            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#35C77A]/30 bg-[#35C77A]/10 px-3 py-1.5 text-sm font-medium text-[#8AE4AF]">
              <span className="size-2 rounded-full bg-[#35C77A]" />
              Active
            </span>
          </div>
        </header>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(280px,0.8fr)]">
          <section className="rounded-2xl border border-[#DCE5EC] bg-white p-5 shadow-[0_8px_24px_rgba(20,43,69,0.04)] sm:p-6">
            <header className="mb-5 flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-[#E8F7EF] text-[#208B53]">
                <MapPin aria-hidden="true" size={19} />
              </span>

              <div>
                <h2 className="font-semibold">Route and stops</h2>
                <p className="mt-0.5 text-sm text-[#667789]">
                  Stops are shown in travel order.
                </p>
              </div>
            </header>

            {route.length > 0 ? (
              <ol className="relative space-y-0 before:absolute before:top-3 before:bottom-7 before:left-[7px] before:w-px before:bg-[#C7D7E1]">
                {route.map((stop, index) => {
                  const isFirst = index === 0
                  const isLast = index === route.length - 1

                  const stopName =
                    stop.name.trim() || "Station name not available"

                  const stopTime = [
                    stop.arrivalTime
                      ? `Arrives ${formatTime(stop.arrivalTime)}`
                      : null,
                    stop.departureTime
                      ? `Departs ${formatTime(stop.departureTime)}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")

                  return (
                    <li
                      key={`${index}-${stopName}`}
                      className="relative grid grid-cols-[18px_minmax(0,1fr)] gap-3 pb-6 last:pb-0"
                    >
                      <span
                        aria-hidden="true"
                        className={`relative z-10 mt-1.5 size-4 rounded-full border-[3px] border-white ring-1 ${
                          isFirst || isLast
                            ? "bg-[#35C77A] ring-[#35C77A]"
                            : "bg-white ring-[#8FA2B3]"
                        }`}
                      />

                      <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                        <div>
                          <p className="font-semibold text-[#142B45]">
                            {stopName}
                          </p>

                          <p className="mt-1 text-xs font-medium text-[#667789]">
                            {isFirst
                              ? "Origin"
                              : isLast
                                ? "Destination"
                                : "Intermediate stop"}
                            {stopTime ? ` · ${stopTime}` : ""}
                          </p>
                        </div>

                        {isFirst ? (
                          <span className="text-sm text-[#8A9AAA]">
                            Fare not applicable
                          </span>
                        ) : stop.fareFromPreviousMinor > 0 ? (
                          <span className="text-sm font-medium text-[#208B53]">
                            {formatFare(stop.fareFromPreviousMinor)} from prior
                            stop
                          </span>
                        ) : (
                          <span className="text-sm text-[#8A9AAA]">
                            Fare not available
                          </span>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ol>
            ) : (
              <p className="rounded-xl bg-[#F4F7FA] p-4 text-sm leading-6 text-[#667789]">
                Detailed station stops are not available for this train.
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-[#DCE5EC] bg-white p-5 shadow-[0_8px_24px_rgba(20,43,69,0.04)] sm:p-6">
            <header className="mb-3">
              <h2 className="font-semibold">Journey information</h2>
              <p className="mt-1 text-sm text-[#667789]">
                Published train details and current record data.
              </p>
            </header>

            <dl>
              <DetailRow
                label="Train number"
                value={train.number || "—"}
              />

              <DetailRow
                label="Full-route fare"
                value={formatFare(train.fare.amountMinor)}
              />

              <DetailRow
                label="Departure"
                value={formatTime(train.departureTime)}
              />

              <DetailRow
                label="Arrival"
                value={formatTime(train.arrivalTime)}
              />

              <DetailRow
                label="Total capacity"
                value={String(train.capacity)}
              />

              <DetailRow
                label="Available seats"
                value={
                  isLoadingAvailability
                    ? "Loading..."
                    : availability
                      ? String(availability.availableSeats)
                      : availabilityError
                        ? "Unavailable"
                        : "Select a journey"
                }
              />

              <DetailRow
                label="Booked seats"
                value={
                  availability
                    ? String(availability.bookedSeats)
                    : "Not available"
                }
              />

              <DetailRow label="Created" value={createdDate} />

              <DetailRow
                label="Last updated"
                value={formatDate(train.updatedAt)}
              />
            </dl>

            {availabilityError && (
              <p className="mt-3 text-xs leading-5 text-rose-600">
                {availabilityError}
              </p>
            )}

            {bookingDateError ? (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800"
              >
                {bookingDateError}
              </p>
            ) : (
              from &&
              to &&
              date && (
                <Link
                  href={bookingUrl}
                  className="mt-6 flex min-h-12 w-full items-center justify-center rounded-xl bg-[#35C77A] px-5 text-sm font-semibold text-[#142B45] transition-colors hover:bg-[#29B86B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#142B45]"
                >
                  Book Now
                </Link>
              )
            )}
          </section>
        </div>
      </div>
    </main>
  )
}
