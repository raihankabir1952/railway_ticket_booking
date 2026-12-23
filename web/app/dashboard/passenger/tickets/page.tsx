
"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  CalendarDays,
  MapPin,
  Ticket,
  TrainFront,
  CheckCircle2,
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

export default function PassengerTicketsPage() {
  const [tickets, setTickets] = useState<PassengerBooking[]>([])
  const [pagination, setPagination] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    const controller = new AbortController()

    const loadTickets = async () => {
      try {
        setIsLoading(true)
        setError("")

        // Only paid, confirmed bookings count as tickets; the API applies
        // both filters while paginating.
        const data = await getMyBookings(
          {
            page,
            status: "CONFIRMED",
            paymentStatus: "PAID",
          },
          controller.signal,
        )

        // The requested page no longer exists; step back instead of showing
        // an empty list.
        if (data.items.length === 0 && page > 1) {
          setPage(page - 1)
          return
        }

        setTickets(data.items)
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

    loadTickets()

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
          My Tickets
        </h1>

        <p className="mt-2 text-sm text-[#64748B]">
          View your confirmed train tickets and journey information.
        </p>
      </div>

      {error && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
          {error}
        </div>
      )}

      {isLoading ? (
        <div className="rounded-xl border border-gray-100 bg-white p-12 text-center text-sm text-gray-500">
          Loading your tickets...
        </div>
      ) : tickets.length === 0 ? (
        <div className="rounded-xl border border-gray-100 bg-white px-6 py-16 text-center shadow-sm">
          <Ticket className="mx-auto mb-4 h-12 w-12 text-gray-300" />

          <h2 className="text-lg font-semibold text-[#142B45]">
            No confirmed tickets
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            Your successfully paid and confirmed tickets will appear here.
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
          {tickets.map((ticket) => (
            <article
              key={ticket.id}
              className="overflow-hidden rounded-xl border border-[#142B45]/10 bg-white shadow-sm"
            >
              {/* Ticket Header */}
              <div className="flex flex-col justify-between gap-4 border-b border-dashed border-gray-200 p-5 sm:flex-row sm:items-center sm:p-6">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-[#35C77A]/10 p-3 text-[#22965A]">
                    <TrainFront className="h-6 w-6" />
                  </div>

                  <div>
                    <h2 className="font-semibold text-[#142B45]">
                      {ticket.trainName}
                    </h2>

                    <p className="text-sm text-gray-500">
                      Train No. {ticket.trainNumber}
                    </p>
                  </div>
                </div>

                <div className="inline-flex w-fit items-center gap-2 rounded-full bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-700">
                  <CheckCircle2 className="h-4 w-4" />
                  CONFIRMED
                </div>
              </div>

              {/* Journey Details */}
              <div
                className={`grid gap-6 p-5 sm:p-6 ${
                  ticket.coachLabel
                    ? "sm:grid-cols-2 lg:grid-cols-4"
                    : "sm:grid-cols-3"
                }`}
              >
                <div>
                  <p className="mb-2 text-xs text-gray-500">
                    From
                  </p>

                  <div className="flex items-center gap-2 text-sm font-semibold text-[#142B45]">
                    <MapPin className="h-4 w-4 text-[#35C77A]" />
                    {ticket.fromStation}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs text-gray-500">
                    To
                  </p>

                  <div className="flex items-center gap-2 text-sm font-semibold text-[#142B45]">
                    <MapPin className="h-4 w-4 text-[#35C77A]" />
                    {ticket.toStation}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs text-gray-500">
                    Journey Date
                  </p>

                  <div className="flex items-center gap-2 text-sm font-semibold text-[#142B45]">
                    <CalendarDays className="h-4 w-4 text-[#35C77A]" />
                    {formatDate(ticket.journeyDate)}
                  </div>
                </div>

                {ticket.coachLabel && (
                  <div>
                    <p className="mb-2 text-xs text-gray-500">Coach</p>

                    <div className="flex items-center gap-2 text-sm font-semibold text-[#142B45]">
                      <Ticket className="h-4 w-4 text-[#35C77A]" />
                      Coach {ticket.coachLabel}
                    </div>
                  </div>
                )}
              </div>

              {/* Ticket Footer */}
              <div className="flex flex-col justify-between gap-4 border-t border-dashed border-gray-200 bg-[#F8FAFC] p-5 sm:flex-row sm:items-center sm:p-6">
                <div>
                  <p className="text-xs text-gray-500">
                    Number of Tickets
                  </p>

                  <p className="mt-1 text-sm font-semibold text-[#142B45]">
                    {ticket.quantity} ticket(s)
                  </p>
                </div>

                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
                  <div className="sm:text-right">
                    <p className="text-xs text-gray-500">
                      Total Paid
                    </p>

                    <p className="mt-1 text-xl font-bold text-[#142B45]">
                      {formatMoney(ticket.totalFareMinor)}
                    </p>
                  </div>

                  <DownloadTicketButton bookingId={ticket.id} />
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
