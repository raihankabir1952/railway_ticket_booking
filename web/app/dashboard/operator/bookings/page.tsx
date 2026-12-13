
"use client"

import { useEffect, useState } from "react"
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Search,
  TicketCheck,
  Wallet,
  XCircle,
} from "lucide-react"

import {
  getOperatorBookings,
  getOperatorBookingSummary,
  type OperatorBooking,
  type OperatorBookingSummary,
} from "@/lib/api/booking"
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
    CANCELLED: "bg-gray-100 text-gray-600",
    FAILED: "bg-red-50 text-red-600",
    EXPIRED: "bg-red-50 text-red-600",
    NOT_INITIATED: "bg-gray-100 text-gray-600",
  }

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
        styles[status] ?? "bg-gray-100 text-gray-600"
      }`}
    >
      {status.replaceAll("_", " ")}
    </span>
  )
}

export default function OperatorBookingsPage() {
  const [bookings, setBookings] = useState<OperatorBooking[]>([])
  const [pagination, setPagination] = useState<PaginationMeta | null>(null)
  const [summary, setSummary] = useState<OperatorBookingSummary | null>(null)

  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("ALL")
  const [page, setPage] = useState(1)

  // Debounce keystrokes so a request is not sent on every character.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300)

    return () => clearTimeout(timer)
  }, [search])

  // Changing the search or status filter returns to the first page. This runs
  // during render so the fetch below never uses the stale page.
  const queryKey = `${debouncedSearch.trim()}|${statusFilter}`
  const [lastQueryKey, setLastQueryKey] = useState(queryKey)

  if (lastQueryKey !== queryKey) {
    setLastQueryKey(queryKey)
    if (page !== 1) setPage(1)
  }

  // Summary cards do not depend on the current page or filters.
  useEffect(() => {
    const controller = new AbortController()

    getOperatorBookingSummary(controller.signal)
      .then(setSummary)
      .catch((error: unknown) => {
        if (error instanceof Error && error.name !== "AbortError") {
          setError(error.message)
        }
      })

    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    const loadData = async () => {
      try {
        setIsLoading(true)
        setError("")

        const data = await getOperatorBookings(
          {
            page,
            limit: 10,
            search: debouncedSearch.trim() || undefined,
            status: statusFilter === "ALL" ? undefined : statusFilter,
          },
          controller.signal,
        )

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

    loadData()

    return () => controller.abort()
  }, [page, debouncedSearch, statusFilter])

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-8">
        <h1 className="text-2xl font-semibold text-[#142B45] sm:text-3xl">
          Booking Management
        </h1>
        <p className="mt-2 text-sm text-[#64748B]">
          Manage your train bookings and monitor payment revenue.
        </p>
      </header>

      {error && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <section className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Total Bookings"
          value={summary?.totalBookings}
          icon={TicketCheck}
          loading={summary === null}
        />

        <SummaryCard
          title="Confirmed Bookings"
          value={summary?.confirmedBookings}
          icon={CheckCircle2}
          loading={summary === null}
        />

        <SummaryCard
          title="Pending Payments"
          value={summary?.pendingPayments}
          icon={Clock}
          loading={summary === null}
        />

        <SummaryCard
          title="Total Revenue"
          value={
            summary
              ? formatMoney(summary.totalRevenueMinor)
              : undefined
          }
          icon={Wallet}
          loading={summary === null}
        />
      </section>

      {/* Booking Table */}
      <section className="overflow-hidden rounded-xl border border-[#142B45]/10 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-gray-100 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-[#142B45]">
              All Bookings
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              {pagination
                ? `${pagination.total} bookings found`
                : `${bookings.length} bookings found`}
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search bookings..."
                className="w-full rounded-lg border border-gray-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#35C77A] sm:w-56"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#35C77A]"
            >
              <option value="ALL">All Statuses</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="PENDING_PAYMENT">Pending Payment</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="EXPIRED">Expired</option>
            </select>
          </div>
        </div>

        {isLoading ? (
          <div className="p-12 text-center text-sm text-gray-500">
            Loading bookings...
          </div>
        ) : bookings.length === 0 ? (
          <div className="p-12 text-center">
            <CalendarDays className="mx-auto mb-3 h-10 w-10 text-gray-300" />
            <h3 className="font-medium text-[#142B45]">
              No bookings found
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              Bookings for your trains will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left text-sm">
              <thead className="bg-[#F4F7FA] text-xs uppercase text-[#64748B]">
                <tr>
                  <th className="px-5 py-4">Passenger</th>
                  <th className="px-5 py-4">Train</th>
                  <th className="px-5 py-4">Journey</th>
                  <th className="px-5 py-4">Date</th>
                  <th className="px-5 py-4">Tickets</th>
                  <th className="px-5 py-4">Amount</th>
                  <th className="px-5 py-4">Booking</th>
                  <th className="px-5 py-4">Payment</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {bookings.map((booking) => (
                  <tr key={booking.id} className="hover:bg-gray-50">
                    <td className="px-5 py-4">
                      <p className="font-medium text-[#142B45]">
                        {booking.passengerName}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      <p className="font-medium text-[#142B45]">
                        {booking.trainName}
                      </p>
                      <p className="text-xs text-gray-500">
                        {booking.trainNumber}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      <p className="font-medium text-[#142B45]">
                        {booking.fromStation}
                      </p>
                      <p className="text-xs text-gray-500">
                        to {booking.toStation}
                      </p>
                    </td>

                    <td className="px-5 py-4 whitespace-nowrap text-gray-600">
                      {formatDate(booking.journeyDate)}
                    </td>

                    <td className="px-5 py-4 text-gray-600">
                      {booking.quantity}
                    </td>

                    <td className="px-5 py-4 whitespace-nowrap font-medium text-[#142B45]">
                      {formatMoney(booking.totalFareMinor)}
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge status={booking.bookingStatus} />
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge status={booking.paymentStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination && pagination.totalPages > 1 && (
          <div className="border-t border-gray-100 px-5 py-4">
            <Pagination
              page={page}
              totalPages={pagination.totalPages}
              onPageChange={(nextPage) => {
                if (nextPage !== page) setPage(nextPage)
              }}
            />
          </div>
        )}
      </section>
    </main>
  )
}

function SummaryCard({
  title,
  value,
  icon: Icon,
  loading,
}: {
  title: string
  value?: string | number
  icon: React.ElementType
  loading: boolean
}) {
  return (
    <article className="rounded-xl border border-[#142B45]/10 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-[#64748B]">{title}</p>
        <div className="rounded-lg bg-[#35C77A]/10 p-2 text-[#22965A]">
          <Icon className="h-5 w-5" />
        </div>
      </div>

      <p className="mt-4 text-2xl font-semibold text-[#142B45]">
        {loading ? "..." : value ?? "--"}
      </p>
    </article>
  )
}
