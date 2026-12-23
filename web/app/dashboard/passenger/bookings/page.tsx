
"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  CalendarDays,
  MapPin,
  Ticket,
  TrainFront,
} from "lucide-react"

import {
  getMyBookings,
  type PassengerBooking,
} from "@/lib/api/booking"
import DownloadTicketButton from "@/components/passenger/DownloadTicketButton"
import { Pagination } from "@/components/ui/pagination"
import type { PaginationMeta } from "@/types/pagination"

const formatMoney = (amountMinor: number) =>
  `৳${(amountMinor / 100).toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`

const formatDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString("en-BD", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    CONFIRMED: "bg-green-50 text-green-700",
    SUCCEEDED: "bg-green-50 text-green-700",
    PENDING_PAYMENT: "bg-amber-50 text-amber-700",
    PENDING: "bg-amber-50 text-amber-700",
    PAID_UNCONFIRMED: "bg-amber-50 text-amber-700",
    CANCELLED: "bg-gray-100 text-gray-600",
    FAILED: "bg-red-50 text-red-600",
    EXPIRED: "bg-red-50 text-red-600",
    NOT_INITIATED: "bg-gray-100 text-gray-600",
  }

  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-medium ${
        styles[status] ?? "bg-gray-100 text-gray-600"
      }`}
    >
      {status.replaceAll("_", " ")}
    </span>
  )
}

export default function PassengerBookingsPage() {
  const [bookings, setBookings] = useState<PassengerBooking[]>([])
  const [pagination, setPagination] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    const controller = new AbortController()

    const loadBookings = async () => {
      try {
        setIsLoading(true)
        setError("")

        const data = await getMyBookings({ page }, controller.signal)

        // The requested page no longer exists; step back instead of showing
        // an empty list.
        if (data.items.length === 0 && page > 1) {
          setPage(page - 1)
          return
        }

        setBookings(data.items)
        setPagination(data.pagination)
      } catch (error) {
        if (error instanceof Error && error.name !== "AbortError") {
          setError(error.message)
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    loadBookings()

    return () => controller.abort()
  }, [page])

  function handlePageChange(nextPage: number) {
    if (nextPage === page) return

    setPage(nextPage)
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-[#142B45] sm:text-3xl">
          My Bookings
        </h1>
        <p className="mt-2 text-sm text-[#64748B]">
          View and manage your train booking history.
        </p>
      </div>

      {error && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
          {error}
        </div>
      )}

      {isLoading ? (
        <div className="rounded-xl border border-gray-100 bg-white p-12 text-center text-sm text-gray-500">
          Loading your bookings...
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-xl border border-gray-100 bg-white px-6 py-16 text-center shadow-sm">
          <Ticket className="mx-auto mb-4 h-12 w-12 text-gray-300" />

          <h2 className="text-lg font-semibold text-[#142B45]">
            No bookings yet
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            You haven&apos;t booked any train tickets yet.
          </p>

          <Link
            href="/trains"
            className="mt-6 inline-flex rounded-lg bg-[#142B45] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#1d3b5d]"
          >
            Search Trains
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {bookings.map((booking) => (
            <article
              key={booking.id}
              className="rounded-xl border border-[#142B45]/10 bg-white p-5 shadow-sm sm:p-6"
            >
              <div className="flex flex-col justify-between gap-4 border-b border-gray-100 pb-4 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-[#35C77A]/10 p-3 text-[#22965A]">
                    <TrainFront className="h-6 w-6" />
                  </div>

                  <div>
                    <h2 className="font-semibold text-[#142B45]">
                      {booking.trainName}
                    </h2>
                    <p className="text-sm text-gray-500">
                      Train No. {booking.trainNumber}
                    </p>
                  </div>
                </div>

                <StatusBadge status={booking.bookingStatus} />
              </div>

              {booking.notice && (
                <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold leading-6 text-amber-800">
                  {booking.notice}
                </div>
              )}

              <div className="grid gap-5 py-5 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="mb-2 text-xs text-gray-500">Journey</p>
                  <div className="flex items-center gap-2 text-sm font-medium text-[#142B45]">
                    <MapPin className="h-4 w-4 text-[#35C77A]" />
                    {booking.fromStation}
                  </div>
                  <p className="ml-6 mt-1 text-sm text-gray-500">
                    to {booking.toStation}
                  </p>
                </div>

                <div>
                  <p className="mb-2 text-xs text-gray-500">Journey Date</p>
                  <div className="flex items-center gap-2 text-sm font-medium text-[#142B45]">
                    <CalendarDays className="h-4 w-4 text-[#35C77A]" />
                    {formatDate(booking.journeyDate)}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs text-gray-500">Tickets</p>
                  <p className="text-sm font-medium text-[#142B45]">
                    {booking.quantity} ticket(s)
                  </p>
                </div>

                <div>
                  <p className="mb-2 text-xs text-gray-500">Coach</p>
                  <p className="text-sm font-medium text-[#142B45]">
                    {booking.coachLabel
                      ? `Coach ${booking.coachLabel}`
                      : "Not specified"}
                  </p>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-3 border-t border-gray-100 pt-4 sm:flex-row sm:items-center">
                <div>
                  <p className="text-xs text-gray-500">Payment Status</p>
                  <div className="mt-2">
                    <StatusBadge status={booking.paymentStatus} />
                  </div>
                </div>

                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
                  <div className="sm:text-right">
                    <p className="text-xs text-gray-500">Total Amount</p>
                    <p className="mt-1 text-xl font-semibold text-[#142B45]">
                      {formatMoney(booking.totalFareMinor)}
                    </p>
                  </div>

                  {booking.bookingStatus === "CONFIRMED" &&
                    booking.paymentStatus === "SUCCEEDED" && (
                      <DownloadTicketButton bookingId={booking.id} />
                    )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {!isLoading && pagination && pagination.totalPages > 1 && (
        <div className="mt-6">
          <Pagination
            page={page}
            totalPages={pagination.totalPages}
            onPageChange={handlePageChange}
          />
        </div>
      )}
    </main>
  )
}
