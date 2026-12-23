
"use client"

import { useEffect, useState } from "react"
import {
  CalendarDays,
  CreditCard,
  Receipt,
  TrainFront,
} from "lucide-react"

import {
  getMyPayments,
  type MyPaymentsSummary,
  type PassengerPayment,
} from "@/lib/api/booking"
import { Pagination } from "@/components/ui/pagination"
import type { PaginationMeta } from "@/types/pagination"

const formatMoney = (amountMinor: number) =>
  `৳${(amountMinor / 100).toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`

const formatDate = (date: string) =>
  new Date(date).toLocaleDateString("en-BD", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })

function PaymentStatusBadge({
  status,
  bookingStatus,
}: {
  status: string
  bookingStatus: string | null
}) {
  const isPaidButUnconfirmed =
    status === "SUCCEEDED" && bookingStatus === "PAID_UNCONFIRMED"

  const styles: Record<string, string> = {
    SUCCEEDED: "bg-green-50 text-green-700",
    PENDING: "bg-amber-50 text-amber-700",
    FAILED: "bg-red-50 text-red-600",
    CANCELLED: "bg-gray-100 text-gray-600",
    EXPIRED: "bg-red-50 text-red-600",
  }

  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-semibold ${
        isPaidButUnconfirmed
          ? "bg-amber-50 text-amber-700"
          : (styles[status] ?? "bg-gray-100 text-gray-600")
      }`}
    >
      {isPaidButUnconfirmed ? "PAID · NOT CONFIRMED" : status}
    </span>
  )
}

export default function PassengerPaymentsPage() {
  const [payments, setPayments] = useState<PassengerPayment[]>([])
  const [pagination, setPagination] = useState<PaginationMeta | null>(null)
  const [summary, setSummary] = useState<MyPaymentsSummary | null>(null)
  const [page, setPage] = useState(1)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    const controller = new AbortController()

    const loadPayments = async () => {
      try {
        setIsLoading(true)
        setError("")

        const data = await getMyPayments({ page }, controller.signal)

        // The requested page no longer exists; step back instead of showing
        // an empty list.
        if (data.items.length === 0 && page > 1) {
          setPage(page - 1)
          return
        }

        setPayments(data.items)
        setPagination(data.pagination)
        setSummary(data.summary)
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

    loadPayments()

    return () => controller.abort()
  }, [page])

  function handlePageChange(nextPage: number) {
    if (nextPage === page) return

    setPage(nextPage)
  }

  const successfulCount = summary?.successfulCount ?? 0
  const totalSuccessfulPayments = summary?.successfulAmountMinor ?? 0

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Page Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-[#142B45] sm:text-3xl">
          Payments
        </h1>

        <p className="mt-2 text-sm text-[#64748B]">
          View your payment history and transaction details.
        </p>
      </div>

      {error && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* Payment Summary */}
      {!error && summary && (
        <div className="mb-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[#142B45]/10 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-[#35C77A]/10 p-3 text-[#22965A]">
                <CreditCard className="h-5 w-5" />
              </div>

              <div>
                <p className="text-sm text-gray-500">
                  Successful Payments
                </p>
                <p className="mt-1 text-2xl font-bold text-[#142B45]">
                  {successfulCount}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#142B45]/10 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-50 p-3 text-blue-600">
                <Receipt className="h-5 w-5" />
              </div>

              <div>
                <p className="text-sm text-gray-500">
                  Total Successfully Paid
                </p>
                <p className="mt-1 text-2xl font-bold text-[#142B45]">
                  {formatMoney(totalSuccessfulPayments)}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Loading */}
      {isLoading ? (
        <div className="rounded-xl border border-gray-100 bg-white p-12 text-center text-sm text-gray-500">
          Loading payment history...
        </div>
      ) : payments.length === 0 ? (
        /* Empty State */
        <div className="rounded-xl border border-gray-100 bg-white px-6 py-16 text-center shadow-sm">
          <CreditCard className="mx-auto mb-4 h-12 w-12 text-gray-300" />

          <h2 className="text-lg font-semibold text-[#142B45]">
            No payments found
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            Your payment transactions will appear here.
          </p>
        </div>
      ) : (
        /* Payment History */
        <div className="space-y-5">
          {payments.map((payment) => (
            <article
              key={payment.id}
              className="rounded-xl border border-[#142B45]/10 bg-white p-5 shadow-sm sm:p-6"
            >
              <div className="flex flex-col justify-between gap-4 border-b border-gray-100 pb-4 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-[#35C77A]/10 p-3 text-[#22965A]">
                    <TrainFront className="h-6 w-6" />
                  </div>

                  <div>
                    <h2 className="font-semibold text-[#142B45]">
                      {payment.trainName}
                    </h2>

                    <p className="text-sm text-gray-500">
                      Train No. {payment.trainNumber}
                    </p>
                  </div>
                </div>

                <PaymentStatusBadge
                  status={payment.status}
                  bookingStatus={payment.bookingStatus}
                />
              </div>

              {payment.notice && (
                <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold leading-6 text-amber-800">
                  {payment.notice}
                </div>
              )}

              <div className="grid gap-5 py-5 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <p className="mb-2 text-xs text-gray-500">
                    Transaction ID
                  </p>

                  <p className="break-all text-sm font-medium text-[#142B45]">
                    {payment.transactionId}
                  </p>
                </div>

                <div>
                  <p className="mb-2 text-xs text-gray-500">
                    Journey
                  </p>

                  <p className="text-sm font-medium text-[#142B45]">
                    {payment.fromStation} to {payment.toStation}
                  </p>
                </div>

                <div>
                  <p className="mb-2 text-xs text-gray-500">
                    Journey Date
                  </p>

                  <div className="flex items-center gap-2 text-sm font-medium text-[#142B45]">
                    <CalendarDays className="h-4 w-4 text-[#35C77A]" />
                    {formatDate(payment.journeyDate)}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs text-gray-500">
                    Payment Method
                  </p>

                  <p className="text-sm font-medium text-[#142B45]">
                    {payment.provider}
                  </p>
                </div>

                <div>
                  <p className="mb-2 text-xs text-gray-500">
                    Number of Tickets
                  </p>

                  <p className="text-sm font-medium text-[#142B45]">
                    {payment.quantity} ticket(s)
                  </p>
                </div>

                <div>
                  <p className="mb-2 text-xs text-gray-500">
                    Payment Date
                  </p>

                  <p className="text-sm font-medium text-[#142B45]">
                    {formatDate(payment.paymentDate)}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-gray-100 pt-4">
                <p className="text-sm font-medium text-gray-500">
                  Payment Amount
                </p>

                <p className="text-xl font-bold text-[#142B45]">
                  {formatMoney(payment.amountMinor)}
                </p>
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
