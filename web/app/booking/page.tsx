
"use client"

import { Suspense, useEffect, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import {
  CalendarDays,
  Clock3,
  MapPin,
  Minus,
  Plus,
  Ticket,
  TrainFront,
  ArrowRight,
  ShieldCheck,
  LoaderCircle,
  RefreshCw,
  UsersRound,
} from "lucide-react"
import { toast } from "sonner"

import {
  createBooking,
  initiatePayment,
  getAvailability,
} from "@/lib/api/booking"

import {
  getPublicTrainDetails,
  TrainApiError,
} from "@/lib/api/trains"

import { getBookingDateError } from "@/lib/dates"
import {
  canSubmitCoachSelection,
  findCoachByKey,
  getSelectableCoachLimit,
  isCoachSelectable,
} from "@/lib/coach-selection"
import type { PublicTrainDetails } from "@/types/train"

function formatTime(value: string | null | undefined): string {
  if (!value || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    return "Not available"
  }

  const [hours, minutes] = value.split(":").map(Number)
  const period = hours >= 12 ? "PM" : "AM"

  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${period}`
}

function formatFare(amountMinor: number): string {
  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    minimumFractionDigits: 2,
  }).format(amountMinor / 100)
}

function BookingContent() {
  const searchParams = useSearchParams()

  const trainId = searchParams.get("trainId") || ""
  const from = searchParams.get("from") || ""
  const to = searchParams.get("to") || ""
  const date = searchParams.get("date") || ""
  const bookingDateError = date ? getBookingDateError(date) : ""
  const availabilityQueryKey = [trainId, from, to, date].join("|")

  const [train, setTrain] = useState<PublicTrainDetails | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [quantity, setQuantity] = useState(1)
  const [coachSelection, setCoachSelection] = useState<{
    queryKey: string
    coachKey: string
  } | null>(null)
  const [availabilityRefreshKey, setAvailabilityRefreshKey] = useState(0)
  const [isProcessing, setIsProcessing] = useState(false)
  const lastAvailabilityQueryRef = useRef("")
  const isFirstSelectionRenderRef = useRef(true)

  const selectedCoachKey =
    coachSelection?.queryKey === availabilityQueryKey
      ? coachSelection.coachKey
      : null

  const [availability, setAvailability] = useState<
    Awaited<ReturnType<typeof getAvailability>> | null
  >(null)

  const [isLoadingAvailability, setIsLoadingAvailability] =
    useState(false)

  const [availabilityError, setAvailabilityError] = useState("")

  // Load train information
  useEffect(() => {
    const controller = new AbortController()

    const loadTrain = async () => {
      if (!trainId) {
        toast.error("Train information is missing.")
        setIsLoading(false)
        return
      }

      setIsLoading(true)

      try {
        const details = await getPublicTrainDetails(
          trainId,
          controller.signal,
        )
        setTrain(details)
      } catch (error: unknown) {
        if (error instanceof Error && error.name === "AbortError") {
          return
        }

        if (
          error instanceof TrainApiError &&
          (error.status === 400 || error.status === 404)
        ) {
          toast.error("Train not found.")
        } else {
          toast.error(
            error instanceof Error
              ? error.message
              : "Could not load train information.",
          )
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    loadTrain()

    return () => controller.abort()
  }, [trainId])

  // Revalidate live availability whenever quantity or selected coach changes.
  useEffect(() => {
    if (isFirstSelectionRenderRef.current) {
      isFirstSelectionRenderRef.current = false
      return
    }

    setAvailabilityRefreshKey((current) => current + 1)
  }, [quantity, selectedCoachKey])

  // Load and refresh live seat availability
  useEffect(() => {
    const controller = new AbortController()
    const isMissingQuery =
      !train || !trainId || !from || !to || !date || bookingDateError
    const isNewQuery =
      !isMissingQuery &&
      lastAvailabilityQueryRef.current !== availabilityQueryKey

    if (isNewQuery) {
      lastAvailabilityQueryRef.current = availabilityQueryKey
    }

    const fromIndex = train
      ? train.route.findIndex(
          (stop) =>
            stop.name.trim().toLowerCase() === from.trim().toLowerCase(),
        )
      : -1

    const toIndex = train
      ? train.route.findIndex(
          (stop) =>
            stop.name.trim().toLowerCase() === to.trim().toLowerCase(),
        )
      : -1

    const isInvalidRoute =
      !isMissingQuery && (fromIndex === -1 || toIndex <= fromIndex)

    let isFirstLoad = isNewQuery

    const clearAvailability = (message = "") => {
      setAvailability(null)
      setAvailabilityError(message)
      setIsLoadingAvailability(false)
    }

    const loadAvailability = async () => {
      if (isMissingQuery) {
        clearAvailability()
        return
      }

      if (isInvalidRoute) {
        clearAvailability("Invalid journey route.")
        return
      }

      if (isNewQuery && isFirstLoad) {
        setAvailability(null)
        setAvailabilityError("")
      }

      if (isFirstLoad) {
        setIsLoadingAvailability(true)
      }

      try {
        const result = await getAvailability(
          {
            trainId,
            fromStation: from,
            toStation: to,
            journeyDate: date,
          },
          controller.signal,
        )

        setAvailability(result)
        setAvailabilityError("")
        setQuantity((previous) =>
          result.availableSeats > 0 && previous > result.availableSeats
            ? result.availableSeats
            : previous,
        )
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
        if (isFirstLoad && !controller.signal.aborted) {
          setIsLoadingAvailability(false)
          isFirstLoad = false
        }
      }
    }

    loadAvailability()

    if (isMissingQuery || isInvalidRoute) {
      return () => controller.abort()
    }

    const interval = setInterval(loadAvailability, 15000)

    return () => {
      clearInterval(interval)
      controller.abort()
    }
  }, [
    train,
    trainId,
    from,
    to,
    date,
    bookingDateError,
    availabilityRefreshKey,
    availabilityQueryKey,
  ])

  // Loading state
  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F4F7FA]">
        <div className="flex items-center gap-3 text-[#52677A]">
          <LoaderCircle className="size-5 animate-spin text-[#35C77A]" />
          Loading booking information...
        </div>
      </main>
    )
  }

  // Train not found state
  if (!train) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F4F7FA] px-4">
        <div className="w-full max-w-lg rounded-2xl bg-white p-8 text-center shadow-sm">
          <TrainFront className="mx-auto size-10 text-[#35C77A]" />

          <h1 className="mt-4 text-xl font-bold text-[#142B45]">
            Unable to load booking information
          </h1>

          <p className="mt-2 text-sm text-[#667789]">
            Please check your train information and try again.
          </p>
        </div>
      </main>
    )
  }

  // Validate selected route
  const fromIndex = train.route.findIndex(
    (stop) =>
      stop.name.trim().toLowerCase() === from.trim().toLowerCase(),
  )

  const toIndex = train.route.findIndex(
    (stop) =>
      stop.name.trim().toLowerCase() === to.trim().toLowerCase(),
  )

  const isValidRoute =
    fromIndex !== -1 &&
    toIndex !== -1 &&
    fromIndex < toIndex

  // Calculate journey fare
  const journeyFareMinor = isValidRoute
    ? train.route
        .slice(fromIndex + 1, toIndex + 1)
        .reduce(
          (total, stop) => total + stop.fareFromPreviousMinor,
          0,
        )
    : 0

  const boardingTime = isValidRoute
    ? train.route[fromIndex].departureTime
    : null

  const arrivalTime = isValidRoute
    ? train.route[toIndex].arrivalTime
    : null

  const totalFareMinor = journeyFareMinor * quantity

  const availableSeats = availability?.availableSeats ?? 0
  const coaches = availability?.coaches ?? []
  const hasCoachOptions = coaches.length > 0
  const selectedCoach = findCoachByKey(coaches, selectedCoachKey)
  const selectedCoachSelectable = isCoachSelectable(selectedCoach, quantity)

  const maxSelectableQuantity = getSelectableCoachLimit(
    coaches,
    selectedCoachKey,
    availableSeats,
  )

  const canConfirmBooking =
    isValidRoute &&
    !bookingDateError &&
    !isProcessing &&
    !isLoadingAvailability &&
    !availabilityError &&
    availability !== null &&
    availableSeats > 0 &&
    quantity <= availableSeats &&
    canSubmitCoachSelection(coaches, selectedCoachKey, quantity)

  // Ticket quantity controls
  const increaseQuantity = () => {
    if (availability && quantity < maxSelectableQuantity) {
      setQuantity((previous) => previous + 1)
    }
  }

  const decreaseQuantity = () => {
    if (quantity > 1) {
      setQuantity((previous) => previous - 1)
    }
  }

  // Create booking and initiate SSLCommerz payment
  const handleConfirmBooking = async () => {
    if (isProcessing) return

    if (!trainId || !from || !to || !date || !isValidRoute) {
      toast.error("Please select a valid journey.")
      return
    }

    const journeyDateError = getBookingDateError(date)
    if (journeyDateError) {
      toast.error(journeyDateError)
      return
    }

    if (isLoadingAvailability || !availability) {
      toast.error("Seat availability is not ready yet.")
      return
    }

    if (availableSeats <= 0) {
      toast.error("Sorry, no seats are available.")
      return
    }

    if (quantity > availableSeats) {
      toast.error(`Only ${availableSeats} seats are available.`)
      return
    }

    if (hasCoachOptions && !selectedCoach) {
      toast.error("Please select a coach.")
      return
    }

    if (hasCoachOptions && !selectedCoachSelectable) {
      toast.error(
        `Coach ${selectedCoach?.label ?? ""} does not have enough capacity for ${quantity} ticket(s).`,
      )
      return
    }

    try {
      setIsProcessing(true)

      // Step 1: Create booking
      const bookingId = await createBooking({
        trainId,
        fromStation: from,
        toStation: to,
        journeyDate: date,
        quantity,
        ...(hasCoachOptions && selectedCoach
          ? { coachKey: selectedCoach.key }
          : {}),
      })

      toast.success("Booking created successfully!")

      // Step 2: Initiate payment
      const gatewayPageURL = await initiatePayment(bookingId)

      // Step 3: Redirect to SSLCommerz
      window.location.href = gatewayPageURL
    } catch (error) {
      console.error("Booking and payment error:", error)

      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to process booking.",
      )

      // Coach capacity or availability may have changed under us.
      setAvailabilityRefreshKey((current) => current + 1)
      setIsProcessing(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#F4F7FA] px-4 py-10 sm:px-6 lg:py-14">
      <div className="mx-auto max-w-6xl">

        {/* Page Heading */}
        <div className="mb-8">
          <p className="text-sm font-semibold uppercase tracking-wider text-[#208B53]">
            RailWay Ticket Booking
          </p>

          <h1 className="mt-2 text-3xl font-bold text-[#142B45]">
            Complete Your Booking
          </h1>

          <p className="mt-2 text-sm text-[#667789]">
            Review your journey and select the number of tickets.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">

          {/* Left Side */}
          <div className="space-y-6 lg:col-span-2">

            {/* Train Information */}
            <section className="overflow-hidden rounded-2xl border border-[#E3EAF0] bg-white shadow-sm">
              <div className="flex items-center gap-3 border-b border-[#E8EEF2] px-6 py-5">
                <div className="flex size-11 items-center justify-center rounded-xl bg-[#EAF8F0]">
                  <TrainFront className="size-6 text-[#208B53]" />
                </div>

                <div>
                  <h2 className="font-bold text-[#142B45]">
                    Train Information
                  </h2>
                  <p className="text-xs text-[#8493A1]">
                    Your selected train
                  </p>
                </div>
              </div>

              <div className="p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-bold text-[#142B45]">
                      {train.name}
                    </h3>

                    <p className="mt-1 text-sm text-[#667789]">
                      Train No: {train.number}
                    </p>
                  </div>

                  <span className="rounded-full bg-[#EAF8F0] px-4 py-2 text-xs font-semibold text-[#208B53]">
                    Selected Train
                  </span>
                </div>

                <div className="mt-7 grid gap-5 sm:grid-cols-2">
                  <div className="rounded-xl bg-[#F7F9FB] p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#8493A1]">
                      <CalendarDays className="size-4" />
                      JOURNEY DATE
                    </div>

                    <p className="mt-2 text-base font-bold text-[#142B45]">
                      {date || "Not available"}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#F7F9FB] p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#8493A1]">
                      <Ticket className="size-4" />
                      TOTAL CAPACITY
                    </div>

                    <p className="mt-2 text-base font-bold text-[#142B45]">
                      {train.capacity} Seats
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Journey Details */}
            <section className="rounded-2xl border border-[#E3EAF0] bg-white p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex size-11 items-center justify-center rounded-xl bg-[#EAF8F0]">
                  <MapPin className="size-5 text-[#208B53]" />
                </div>

                <div>
                  <h2 className="font-bold text-[#142B45]">
                    Journey Details
                  </h2>
                  <p className="text-xs text-[#8493A1]">
                    Your selected route
                  </p>
                </div>
              </div>

              {isValidRoute ? (
                <div className="mt-8 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#8493A1]">
                      FROM
                    </p>

                    <h3 className="mt-2 text-lg font-bold text-[#142B45] sm:text-xl">
                      {from}
                    </h3>

                    <div className="mt-2 flex items-center gap-2 text-sm text-[#667789]">
                      <Clock3 className="size-4" />
                      {formatTime(boardingTime)}
                    </div>
                  </div>

                  <div className="flex flex-col items-center">
                    <ArrowRight className="size-6 text-[#35C77A]" />
                    <span className="mt-2 text-[10px] font-medium text-[#8493A1]">
                      JOURNEY
                    </span>
                  </div>

                  <div className="text-right">
                    <p className="text-xs font-semibold text-[#8493A1]">
                      TO
                    </p>

                    <h3 className="mt-2 text-lg font-bold text-[#142B45] sm:text-xl">
                      {to}
                    </h3>

                    <div className="mt-2 flex items-center justify-end gap-2 text-sm text-[#667789]">
                      <Clock3 className="size-4" />
                      {formatTime(arrivalTime)}
                    </div>
                  </div>
                </div>
              ) : (
                <p className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-600">
                  The selected route is not available for this train.
                </p>
              )}
            </section>

            {/* Live Seat Availability */}
            <section className="rounded-2xl border border-[#E3EAF0] bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-bold text-[#142B45]">
                    Live Seat Availability
                  </h2>

                  <p className="mt-1 text-xs text-[#8493A1]">
                    Updated automatically every 15 seconds
                  </p>
                </div>

                <RefreshCw
                  className={`size-4 text-[#208B53] ${
                    isLoadingAvailability ? "animate-spin" : ""
                  }`}
                />
              </div>

              {isLoadingAvailability && !availability ? (
                <div className="mt-6 flex items-center gap-3 text-sm text-[#667789]">
                  <LoaderCircle className="size-5 animate-spin text-[#35C77A]" />
                  Checking available seats...
                </div>
              ) : availabilityError ? (
                <p className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-600">
                  {availabilityError}
                </p>
              ) : availability ? (
                <>
                  <div className="mt-6 grid grid-cols-3 gap-3">
                    <div className="rounded-xl bg-[#EAF8F0] p-3 text-center">
                      <p className="text-2xl font-bold text-[#208B53]">
                        {availability.availableSeats}
                      </p>
                      <p className="mt-1 text-xs text-[#667789]">
                        Available
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#F7F9FB] p-3 text-center">
                      <p className="text-2xl font-bold text-[#142B45]">
                        {availability.bookedSeats}
                      </p>
                      <p className="mt-1 text-xs text-[#667789]">
                        Booked
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#F7F9FB] p-3 text-center">
                      <p className="text-2xl font-bold text-[#142B45]">
                        {availability.capacity}
                      </p>
                      <p className="mt-1 text-xs text-[#667789]">
                        Total
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 h-2 overflow-hidden rounded-full bg-[#E8EEF2]">
                    <div
                      className="h-full rounded-full bg-[#35C77A] transition-all duration-500"
                      style={{
                        width: `${
                          availability.capacity > 0
                            ? (availability.availableSeats /
                                availability.capacity) *
                              100
                            : 0
                        }%`,
                      }}
                    />
                  </div>

                  <p className="mt-3 text-sm font-medium text-[#208B53]">
                    {availability.availableSeats > 0
                      ? `${availability.availableSeats} seats available for your journey`
                      : "No seats available for this journey."}
                  </p>
                </>
              ) : (
                <p className="mt-5 text-sm text-[#667789]">
                  Seat availability is not available.
                </p>
              )}
            </section>

            {/* Coach Selection */}
            <section className="rounded-2xl border border-[#E3EAF0] bg-white p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex size-11 items-center justify-center rounded-xl bg-[#EAF8F0]">
                  <UsersRound className="size-5 text-[#208B53]" />
                </div>

                <div>
                  <h2 className="font-bold text-[#142B45]">
                    Select Coach
                  </h2>
                  <p className="text-xs text-[#8493A1]">
                    Choose one coach for your journey
                  </p>
                </div>
              </div>

              {isLoadingAvailability && !availability ? (
                <div className="mt-6 flex items-center gap-3 text-sm text-[#667789]">
                  <LoaderCircle className="size-5 animate-spin text-[#35C77A]" />
                  Loading coach availability...
                </div>
              ) : availabilityError ? (
                <p className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-600">
                  {availabilityError}
                </p>
              ) : availability ? (
                coaches.length === 0 ? (
                  <p className="mt-5 rounded-xl bg-[#F7F9FB] p-4 text-sm text-[#667789]">
                    This train uses general seating. Continue with your
                    ticket quantity.
                  </p>
                ) : (
                  <>
                    <div className="mt-6 grid gap-4 sm:grid-cols-2">
                      {coaches.map((coach) => {
                        const isSelected = selectedCoachKey === coach.key
                        const selectable = isCoachSelectable(coach, quantity)

                        return (
                          <button
                            key={coach.key}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() =>
                              setCoachSelection({
                                queryKey: availabilityQueryKey,
                                coachKey: coach.key,
                              })
                            }
                            disabled={!selectable || isProcessing}
                            className={`rounded-xl border p-4 text-left transition ${
                              isSelected
                                ? "border-[#35C77A] bg-[#EAF8F0] ring-2 ring-[#35C77A]/20"
                                : "border-[#DCE5EC] bg-white hover:border-[#35C77A]"
                            } disabled:cursor-not-allowed disabled:border-[#E8EEF2] disabled:bg-[#F7F9FB] disabled:opacity-60`}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <span className="font-bold text-[#142B45]">
                                Coach {coach.label}
                              </span>

                              {isSelected ? (
                                <span className="rounded-full bg-[#DDF5E7] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#208B53]">
                                  Selected
                                </span>
                              ) : !selectable ? (
                                <span className="rounded-full bg-[#EEF2F5] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#8493A1]">
                                  Unavailable
                                </span>
                              ) : null}
                            </div>

                            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                              <div className="rounded-lg bg-white/80 p-2">
                                <p className="text-base font-bold text-[#142B45]">
                                  {coach.capacity}
                                </p>
                                <p className="mt-0.5 text-[10px] font-medium text-[#8493A1]">
                                  Total
                                </p>
                              </div>

                              <div className="rounded-lg bg-white/80 p-2">
                                <p className="text-base font-bold text-[#142B45]">
                                  {coach.bookedSeats}
                                </p>
                                <p className="mt-0.5 text-[10px] font-medium text-[#8493A1]">
                                  Occupied
                                </p>
                              </div>

                              <div className="rounded-lg bg-white/80 p-2">
                                <p
                                  className={`text-base font-bold ${
                                    coach.availableSeats > 0
                                      ? "text-[#208B53]"
                                      : "text-red-600"
                                  }`}
                                >
                                  {coach.availableSeats}
                                </p>
                                <p className="mt-0.5 text-[10px] font-medium text-[#8493A1]">
                                  Available
                                </p>
                              </div>
                            </div>

                            {!selectable && (
                              <p className="mt-3 text-xs font-medium text-[#8493A1]">
                                Not enough capacity for {quantity} ticket
                                {quantity === 1 ? "" : "s"}.
                              </p>
                            )}
                          </button>
                        )
                      })}
                    </div>

                    {selectedCoach && !selectedCoachSelectable && (
                      <p
                        role="alert"
                        className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-600"
                      >
                        Coach {selectedCoach.label} does not have enough
                        capacity for {quantity} ticket
                        {quantity === 1 ? "" : "s"}. Choose another coach or
                        reduce the quantity.
                      </p>
                    )}
                  </>
                )
              ) : (
                <p className="mt-5 text-sm text-[#667789]">
                  Coach availability is not available.
                </p>
              )}
            </section>

            {/* Ticket Quantity */}
            <section className="rounded-2xl border border-[#E3EAF0] bg-white p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex size-11 items-center justify-center rounded-xl bg-[#EAF8F0]">
                  <Ticket className="size-5 text-[#208B53]" />
                </div>

                <div>
                  <h2 className="font-bold text-[#142B45]">
                    Select Tickets
                  </h2>
                  <p className="text-xs text-[#8493A1]">
                    Choose how many tickets you need
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-5">
                <div>
                  <p className="font-semibold text-[#142B45]">
                    Ticket Quantity
                  </p>

                  <p className="mt-1 text-xs text-[#8493A1]">
                    {availability
                      ? `Maximum ${maxSelectableQuantity} available seats`
                      : "Checking seat availability..."}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={decreaseQuantity}
                    disabled={
                      !isValidRoute || quantity <= 1 || isProcessing
                    }
                    className="flex size-10 items-center justify-center rounded-lg border border-[#DCE5EC] text-[#142B45] transition hover:border-[#35C77A] hover:bg-[#EAF8F0] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Minus className="size-4" />
                  </button>

                  <span className="min-w-8 text-center text-xl font-bold text-[#142B45]">
                    {quantity}
                  </span>

                  <button
                    type="button"
                    onClick={increaseQuantity}
                    disabled={
                      !availability ||
                      quantity >= maxSelectableQuantity ||
                      isProcessing
                    }
                    className="flex size-10 items-center justify-center rounded-lg bg-[#35C77A] text-white transition hover:bg-[#28AE67] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Plus className="size-4" />
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* Right Side: Fare Summary */}
          <aside className="h-fit rounded-2xl border border-[#E3EAF0] bg-white shadow-sm lg:sticky lg:top-8">
            <div className="rounded-t-2xl bg-[#142B45] p-6">
              <h2 className="text-lg font-bold text-white">
                Fare Summary
              </h2>

              <p className="mt-1 text-sm text-[#C0CFDC]">
                Review your booking amount
              </p>
            </div>

            <div className="space-y-5 p-6">
              <div className="flex justify-between gap-3 text-sm">
                <span className="text-[#667789]">
                  Price per ticket
                </span>

                <span className="font-semibold text-[#142B45]">
                  {formatFare(journeyFareMinor)}
                </span>
              </div>

              <div className="flex justify-between gap-3 text-sm">
                <span className="text-[#667789]">
                  Ticket quantity
                </span>

                <span className="font-semibold text-[#142B45]">
                  × {quantity}
                </span>
              </div>

              {hasCoachOptions && (
                <div className="flex justify-between gap-3 text-sm">
                  <span className="text-[#667789]">
                    Selected coach
                  </span>

                  <span className="font-semibold text-[#142B45]">
                    {selectedCoach
                      ? `Coach ${selectedCoach.label}`
                      : "Not selected"}
                  </span>
                </div>
              )}

              <div className="border-t border-dashed border-[#DCE5EC]" />

              <div className="flex justify-between gap-3">
                <span className="font-semibold text-[#142B45]">
                  Total Amount
                </span>

                <span className="text-xl font-bold text-[#208B53]">
                  {formatFare(totalFareMinor)}
                </span>
              </div>

              {bookingDateError && (
                <p
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs leading-5 text-rose-700"
                >
                  {bookingDateError}
                </p>
              )}

              <button
                type="button"
                onClick={handleConfirmBooking}
                disabled={!canConfirmBooking}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#35C77A] px-5 py-3.5 font-semibold text-white transition hover:bg-[#28AE67] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isProcessing ? (
                  <>
                    <LoaderCircle className="size-5 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    Confirm Booking
                    <ArrowRight className="size-4" />
                  </>
                )}
              </button>

              <div className="flex items-start gap-2 rounded-lg bg-[#F4F7FA] p-3">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#208B53]" />

                <p className="text-xs leading-5 text-[#667789]">
                  Your journey information will be used to create your ticket reservation.
                </p>
              </div>

              <p className="text-center text-xs text-[#8493A1]">
                You will be redirected to SSLCommerz to complete your payment securely.
              </p>
            </div>
          </aside>

        </div>
      </div>
    </main>
  )
}

export default function BookingPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F4F7FA] text-[#52677A]">
          Loading booking page...
        </div>
      }
    >
      <BookingContent />
    </Suspense>
  )
}
