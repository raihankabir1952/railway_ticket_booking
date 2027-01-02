"use client"

import { useEffect, useState } from "react"
import {
  CalendarDays,
  CircleAlert,
  Eye,
  LoaderCircle,
  Search,
  TicketCheck,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Pagination } from "@/components/ui/pagination"
import {
  getAdminBookingHistory,
  type AdminBookingHistory,
} from "@/lib/api/booking"
import type { PaginationMeta } from "@/types/pagination"

const PAYMENT_STATUSES = [
  "ALL",
  "SUCCEEDED",
  "PENDING",
  "FAILED",
  "CANCELLED",
  "EXPIRED",
  "NOT_INITIATED",
] as const
const BOOKING_STATUSES = [
  "ALL",
  "CONFIRMED",
  "PENDING_PAYMENT",
  "PAID_UNCONFIRMED",
  "CANCELLED",
  "EXPIRED",
] as const

const formatMoney = (minor: number) =>
  `৳${(minor / 100).toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
const formatDate = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString("en-BD", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
const formatDateTime = (value: string) =>
  new Date(value).toLocaleString("en-BD", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })
const formatStatus = (value: string) => value.replaceAll("_", " ")

function StatusBadge({ status }: { status: string }) {
  const success = status === "CONFIRMED" || status === "SUCCEEDED"
  const pending =
    status === "PENDING_PAYMENT" ||
    status === "PENDING" ||
    status === "PAID_UNCONFIRMED"
  const failed =
    status === "FAILED" ||
    status === "EXPIRED" ||
    status === "CANCELLED"
  const styles = success
    ? "bg-[#35C77A]/15 text-[#08783D]"
    : pending
      ? "bg-amber-50 text-amber-700"
      : failed
        ? "bg-red-50 text-red-700"
        : "bg-[#E9EEF4] text-[#64748B]"

  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${styles}`}>
      {formatStatus(status)}
    </span>
  )
}

function DetailItem({
  label,
  value,
}: {
  label: string
  value: React.ReactNode
}) {
  return (
    <div className="border-b border-[#142B45]/8 py-3 last:border-0">
      <dt className="text-xs font-medium text-[#64748B]">{label}</dt>
      <dd className="mt-1 text-sm font-medium text-[#142B45]">{value}</dd>
    </div>
  )
}

export default function AdminBookingsPage() {
  const [items, setItems] = useState<AdminBookingHistory[]>([])
  const [pagination, setPagination] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [journeyDate, setJourneyDate] = useState("")
  const [train, setTrain] = useState("")
  const [paymentStatus, setPaymentStatus] = useState("ALL")
  const [bookingStatus, setBookingStatus] = useState("ALL")
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState("")
  const [selected, setSelected] = useState<AdminBookingHistory | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 350)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    const controller = new AbortController()

    getAdminBookingHistory(
      {
        page,
        limit: 10,
        search: debouncedSearch.trim() || undefined,
        journeyDate: journeyDate || undefined,
        train: train.trim() || undefined,
        paymentStatus:
          paymentStatus === "ALL" ? undefined : paymentStatus,
        status: bookingStatus === "ALL" ? undefined : bookingStatus,
      },
      controller.signal,
    )
      .then((data) => {
        if (data.items.length === 0 && page > 1) {
          setPage(page - 1)
          return
        }
        setItems(data.items)
        setPagination(data.pagination)
      })
      .catch((caught: unknown) => {
        if (caught instanceof Error && caught.name !== "AbortError") {
          setError(caught.message)
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false)
      })

    return () => controller.abort()
  }, [
    page,
    debouncedSearch,
    journeyDate,
    train,
    paymentStatus,
    bookingStatus,
  ])

  function beginQueryChange() {
    setPage(1)
    setIsLoading(true)
    setError("")
  }

  function handlePageChange(nextPage: number) {
    setPage(nextPage)
    setIsLoading(true)
    setError("")
  }

  return (
    <main className="min-h-[calc(100vh-85px)] bg-[#F4F7FA]">
      <div className="mx-auto w-full max-w-[1500px] px-4 py-9 sm:px-6 sm:py-12 lg:px-8">
        <header className="mb-8 flex items-start gap-4">
          <div className="grid size-12 shrink-0 place-items-center rounded-xl border border-[#35C77A]/20 bg-[#35C77A]/10 text-[#142B45]">
            <TicketCheck aria-hidden="true" size={23} />
          </div>
          <div>
            <p className="text-sm font-medium text-[#64748B]">Administration</p>
            <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-[#142B45] sm:text-3xl">
              Booking History
            </h1>
            <p className="mt-2 text-sm text-[#64748B]">
              Read-only booking, passenger, journey and payment records.
            </p>
          </div>
        </header>

        <section className="overflow-hidden rounded-xl border border-[#142B45]/10 bg-white shadow-[0_1px_3px_rgba(20,43,69,0.06)]">
          <div className="border-b border-[#142B45]/10 p-5 sm:p-6">
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_1fr_1fr]">
              <label className="relative">
                <span className="sr-only">Search passenger or booking ID</span>
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value)
                    beginQueryChange()
                  }}
                  placeholder="Passenger, email or booking ID"
                  className="h-10 w-full rounded-lg border border-[#142B45]/15 bg-white pl-9 pr-3 text-sm text-[#142B45] outline-none focus:border-[#35C77A] focus:ring-2 focus:ring-[#35C77A]/20"
                />
              </label>
              <label>
                <span className="sr-only">Journey date</span>
                <input
                  type="date"
                  value={journeyDate}
                  onChange={(event) => {
                    setJourneyDate(event.target.value)
                    beginQueryChange()
                  }}
                  className="h-10 w-full rounded-lg border border-[#142B45]/15 px-3 text-sm text-[#142B45] outline-none focus:border-[#35C77A]"
                />
              </label>
              <label>
                <span className="sr-only">Train name or number</span>
                <input
                  value={train}
                  onChange={(event) => {
                    setTrain(event.target.value)
                    beginQueryChange()
                  }}
                  placeholder="Train name or number"
                  className="h-10 w-full rounded-lg border border-[#142B45]/15 px-3 text-sm text-[#142B45] outline-none focus:border-[#35C77A]"
                />
              </label>
              <label>
                <span className="sr-only">Payment status</span>
                <select
                  value={paymentStatus}
                  onChange={(event) => {
                    setPaymentStatus(event.target.value)
                    beginQueryChange()
                  }}
                  className="h-10 w-full rounded-lg border border-[#142B45]/15 px-3 text-sm text-[#142B45] outline-none focus:border-[#35C77A]"
                >
                  {PAYMENT_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status === "ALL" ? "All payment statuses" : formatStatus(status)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="sr-only">Booking status</span>
                <select
                  value={bookingStatus}
                  onChange={(event) => {
                    setBookingStatus(event.target.value)
                    beginQueryChange()
                  }}
                  className="h-10 w-full rounded-lg border border-[#142B45]/15 px-3 text-sm text-[#142B45] outline-none focus:border-[#35C77A]"
                >
                  {BOOKING_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status === "ALL" ? "All booking statuses" : formatStatus(status)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {error ? (
            <div className="m-5 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : isLoading ? (
            <div role="status" className="flex min-h-64 items-center justify-center gap-2 text-sm text-[#64748B]">
              <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />
              Loading booking history…
            </div>
          ) : items.length === 0 ? (
            <div className="flex min-h-64 flex-col items-center justify-center px-6 text-center">
              <CalendarDays aria-hidden="true" className="size-10 text-[#142B45]/20" />
              <h2 className="mt-4 font-semibold text-[#142B45]">No bookings found</h2>
              <p className="mt-1 text-sm text-[#64748B]">Try changing the search or filters.</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1180px] text-left text-sm">
                  <thead className="bg-[#F4F7FA] text-xs font-semibold text-[#64748B]">
                    <tr>
                      <th className="px-5 py-4">Passenger</th>
                      <th className="px-5 py-4">Booking</th>
                      <th className="px-5 py-4">Train / Journey</th>
                      <th className="px-5 py-4">Journey Date</th>
                      <th className="px-5 py-4">Amount</th>
                      <th className="px-5 py-4">Payment</th>
                      <th className="px-5 py-4">Booking</th>
                      <th className="px-5 py-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#142B45]/8">
                    {items.map((booking) => (
                      <tr key={booking.id} className="hover:bg-[#F4F7FA]/60">
                        <td className="px-5 py-4">
                          <p className="font-medium text-[#142B45]">{booking.passengerName}</p>
                          <p className="mt-1 text-xs text-[#64748B]">{booking.passengerEmail}</p>
                        </td>
                        <td className="px-5 py-4">
                          <p className="font-mono text-xs text-[#142B45]">{booking.id}</p>
                          <p className="mt-1 text-xs text-[#64748B]">{formatDateTime(booking.bookingCreatedAt)}</p>
                        </td>
                        <td className="px-5 py-4">
                          <p className="font-medium text-[#142B45]">{booking.trainName}</p>
                          <p className="mt-1 text-xs text-[#64748B]">{booking.trainNumber} · {booking.departureStation} → {booking.arrivalStation}</p>
                        </td>
                        <td className="px-5 py-4 text-[#142B45]">{formatDate(booking.journeyDate)}</td>
                        <td className="px-5 py-4 font-medium text-[#142B45]">{formatMoney(booking.totalAmountMinor)}</td>
                        <td className="px-5 py-4"><StatusBadge status={booking.paymentStatus} /></td>
                        <td className="px-5 py-4"><StatusBadge status={booking.bookingStatus} /></td>
                        <td className="px-5 py-4 text-right">
                          <Button type="button" variant="ghost" size="sm" onClick={() => setSelected(booking)} className="text-[#142B45] hover:bg-[#35C77A]/10">
                            <Eye aria-hidden="true" size={15} /> View Details
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-col items-center justify-between gap-3 border-t border-[#142B45]/10 px-5 py-4 sm:flex-row">
                <p className="text-xs text-[#64748B]">
                  {pagination ? `${pagination.total} booking records` : ""}
                </p>
                {pagination && (
                  <Pagination page={page} totalPages={pagination.totalPages} onPageChange={handlePageChange} label="Booking history pagination" />
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {selected && (
        <div role="presentation" className="fixed inset-0 z-50 grid place-items-center bg-[#0B1929]/70 p-4" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelected(null)
        }}>
          <section role="dialog" aria-modal="true" aria-labelledby="booking-detail-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="flex items-start justify-between border-b border-[#142B45]/10 p-5">
              <div>
                <p className="text-xs font-medium text-[#64748B]">Booking details</p>
                <h2 id="booking-detail-title" className="mt-1 font-mono text-sm font-semibold text-[#142B45]">{selected.id}</h2>
              </div>
              <button type="button" aria-label="Close booking details" onClick={() => setSelected(null)} className="grid size-9 place-items-center rounded-lg text-[#64748B] hover:bg-[#F4F7FA]">
                <X aria-hidden="true" size={18} />
              </button>
            </div>
            <dl className="grid gap-x-6 px-5 sm:grid-cols-2">
              <DetailItem label="Passenger" value={`${selected.passengerName} (${selected.passengerEmail})`} />
              <DetailItem label="Passenger user ID" value={selected.passengerId} />
              <DetailItem label="Train" value={`${selected.trainName} · ${selected.trainNumber}`} />
              <DetailItem label="Journey" value={`${selected.departureStation} → ${selected.arrivalStation}`} />
              <DetailItem label="Journey date" value={formatDate(selected.journeyDate)} />
              <DetailItem label="Departure / arrival" value={`${selected.departureTime ?? "Not available"} / ${selected.arrivalTime ?? "Not available"}`} />
              <DetailItem label="Coach" value={selected.coach ?? "Not assigned"} />
              <DetailItem label="Seat numbers" value={selected.seatNumbers.length ? selected.seatNumbers.join(", ") : "Not assigned"} />
              <DetailItem label="Ticket price" value={formatMoney(selected.ticketPriceMinor)} />
              <DetailItem label="Total amount" value={formatMoney(selected.totalAmountMinor)} />
              <DetailItem label="Booking created" value={formatDateTime(selected.bookingCreatedAt)} />
              <DetailItem label="Payment status" value={<StatusBadge status={selected.paymentStatus} />} />
              <DetailItem label="Booking status" value={<StatusBadge status={selected.bookingStatus} />} />
            </dl>
          </section>
        </div>
      )}
    </main>
  )
}
