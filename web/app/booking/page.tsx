
"use client"

import { useEffect, useState } from "react"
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
} from "lucide-react"
import { toast } from "sonner"

import {
  createBooking,
  initiatePayment,
} from "@/lib/api/booking"

import {
  getPublicTrainDetails,
  TrainApiError,
} from "@/lib/api/trains"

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

export default function BookingPage() {
  const searchParams = useSearchParams()

  const trainId = searchParams.get("trainId") || ""
  const from = searchParams.get("from") || ""
  const to = searchParams.get("to") || ""
  const date = searchParams.get("date") || ""

  const [train, setTrain] = useState<PublicTrainDetails | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [quantity, setQuantity] = useState(1)
  const [isProcessing, setIsProcessing] = useState(false)

  // Load train information
  useEffect(() => {
    if (!trainId) {
      toast.error("Train information is missing.")
      setIsLoading(false)
      return
    }

    const controller = new AbortController()

    setIsLoading(true)

    getPublicTrainDetails(trainId, controller.signal)
      .then((details) => {
        setTrain(details)
      })
      .catch((error: unknown) => {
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
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      })

    return () => controller.abort()
  }, [trainId])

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

  // Ticket quantity controls
  const increaseQuantity = () => {
    if (quantity < train.capacity) {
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

    try {
      setIsProcessing(true)

      // Step 1: Create booking
      const bookingId = await createBooking({
        trainId,
        fromStation: from,
        toStation: to,
        journeyDate: date,
        quantity,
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
                    Maximum {train.capacity} tickets
                  </p>
                </div>

                <div className="flex items-center gap-4">

                  <button
                    type="button"
                    onClick={decreaseQuantity}
                    disabled={!isValidRoute || quantity <= 1 || isProcessing}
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
                    disabled={!isValidRoute || quantity >= train.capacity || isProcessing}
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

              <div className="border-t border-dashed border-[#DCE5EC]" />

              <div className="flex justify-between gap-3">
                <span className="font-semibold text-[#142B45]">
                  Total Amount
                </span>

                <span className="text-xl font-bold text-[#208B53]">
                  {formatFare(totalFareMinor)}
                </span>
              </div>

              <button
                type="button"
                onClick={handleConfirmBooking}
                disabled={!isValidRoute || isProcessing}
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
