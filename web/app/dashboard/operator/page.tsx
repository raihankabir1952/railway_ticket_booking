
"use client"

import { useEffect, useState } from "react"
import {
  Activity,
  CalendarDays,
  TicketCheck,
  TrainFront,
  Banknote,
  Clock,
  CheckCircle2,
} from "lucide-react"

import { authClient } from "@/lib/auth-client"
import { getMyTrains } from "@/lib/api/trains"
import {
  getOperatorDashboardAnalytics,
  type OperatorDashboardAnalytics,
} from "@/lib/api/booking"
import type { Train } from "@/types/train"

import OperatorStatCard from "@/components/operator/OperatorStatCard"

const formatBDT = (amountMinor: number) => {
  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 0,
  }).format(amountMinor / 100)
}

const formatMonth = (month: string) => {
  const [year, monthNumber] = month.split("-").map(Number)

  return new Date(year, monthNumber - 1).toLocaleDateString("en", {
    month: "short",
    year: "2-digit",
  })
}

export default function OperatorDashboardPage() {
  const { data: session } = authClient.useSession()

  const [trains, setTrains] = useState<Train[]>([])
  const [analytics, setAnalytics] =
    useState<OperatorDashboardAnalytics | null>(null)

  const [isLoadingTrains, setIsLoadingTrains] = useState(true)
  const [isLoadingAnalytics, setIsLoadingAnalytics] = useState(true)

  const [error, setError] = useState("")

  const operatorName = session?.user.name?.trim()

  // Load operator's trains
  useEffect(() => {
    const controller = new AbortController()

    const loadTrains = async () => {
      try {
        setIsLoadingTrains(true)

        // The dashboard aggregates across the operator's whole fleet, so it
        // loads the full list in one request (capped at the API maximum).
        const data = await getMyTrains({ limit: 100 }, controller.signal)
        setTrains(data.items)
      } catch (error) {
        if (error instanceof Error && error.name !== "AbortError") {
          setError(error.message)
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingTrains(false)
        }
      }
    }

    loadTrains()

    return () => controller.abort()
  }, [])

  // Load dashboard analytics
  useEffect(() => {
    const controller = new AbortController()

    const loadAnalytics = async () => {
      try {
        setIsLoadingAnalytics(true)

        const data = await getOperatorDashboardAnalytics(
          controller.signal,
        )

        setAnalytics(data)
      } catch (error) {
        if (error instanceof Error && error.name !== "AbortError") {
          setError(error.message)
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingAnalytics(false)
        }
      }
    }

    loadAnalytics()

    return () => controller.abort()
  }, [])

  const totalTrains = trains.length

  const activeTrains = trains.filter(
    (train) => train.status === "ACTIVE",
  ).length

  const summary = analytics?.summary

  const monthlySummary = analytics?.monthlySummary ?? []
  const topRevenueTrains = analytics?.topRevenueTrains ?? []

  const maxBookings = Math.max(
    ...monthlySummary.map((item) => item.totalBookings),
    1,
  )

  const maxRevenue = Math.max(
    ...monthlySummary.map((item) => item.totalRevenueMinor),
    1,
  )

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {/* Header */}
      <header className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight text-[#142B45] sm:text-3xl">
          {operatorName
            ? `Welcome back, ${operatorName}`
            : "Welcome back"}
        </h1>

        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#64748B]">
          An overview of your railway operations.
        </p>
      </header>

      {/* Error */}
      {error && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* Statistics */}
      <section
        aria-label="Operator statistics"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <OperatorStatCard
          title="Total Trains"
          icon={TrainFront}
          value={totalTrains}
          description="Trains created by you"
          loading={isLoadingTrains}
        />

        <OperatorStatCard
          title="Active Trains"
          icon={Activity}
          value={activeTrains}
          description="Currently active trains"
          loading={isLoadingTrains}
        />

        <OperatorStatCard
          title="Total Bookings"
          icon={TicketCheck}
          value={summary?.totalBookings ?? 0}
          description="Bookings across your trains"
          loading={isLoadingAnalytics}
        />

        <OperatorStatCard
          title="Total Revenue"
          icon={Banknote}
          value={formatBDT(summary?.totalRevenueMinor ?? 0)}
          description="From successful payments"
          loading={isLoadingAnalytics}
        />
      </section>

      {/* Booking Overview */}
      <section className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-[#142B45]/10 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-green-50 p-2.5 text-green-600">
              <CheckCircle2 size={21} />
            </div>

            <div>
              <p className="text-sm text-[#64748B]">
                Confirmed Bookings
              </p>

              <p className="mt-1 text-2xl font-semibold text-[#142B45]">
                {isLoadingAnalytics
                  ? "..."
                  : summary?.confirmedBookings ?? 0}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-[#142B45]/10 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-amber-50 p-2.5 text-amber-600">
              <Clock size={21} />
            </div>

            <div>
              <p className="text-sm text-[#64748B]">
                Pending Payments
              </p>

              <p className="mt-1 text-2xl font-semibold text-[#142B45]">
                {isLoadingAnalytics
                  ? "..."
                  : summary?.pendingPayments ?? 0}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Monthly Analytics */}
      <section className="mt-8 rounded-xl border border-[#142B45]/10 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-6">
          <div className="flex items-center gap-2">
            <CalendarDays size={20} className="text-[#35C77A]" />

            <h2 className="text-lg font-semibold text-[#142B45]">
              Monthly Performance
            </h2>
          </div>

          <p className="mt-1 text-sm text-[#64748B]">
            Monthly bookings and revenue over the last 12 months.
          </p>
        </div>

        {isLoadingAnalytics ? (
          <div className="flex h-64 items-center justify-center text-sm text-[#64748B]">
            Loading monthly analytics...
          </div>
        ) : monthlySummary.length === 0 ? (
          <div className="flex h-64 items-center justify-center text-sm text-[#64748B]">
            No monthly data available.
          </div>
        ) : (
          <div className="space-y-10">
            {/* Bookings Chart */}
            <div>
              <h3 className="mb-4 text-sm font-medium text-[#142B45]">
                Monthly Bookings
              </h3>

              <div className="flex h-44 items-end gap-2 border-b border-[#142B45]/10 pb-2 sm:gap-4">
                {monthlySummary.map((item) => (
                  <div
                    key={item.month}
                    className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
                  >
                    <span className="text-xs font-medium text-[#64748B]">
                      {item.totalBookings}
                    </span>

                    <div className="flex h-full w-full items-end justify-center">
                      <div
                        className="w-full max-w-10 rounded-t-md bg-[#35C77A] transition-all"
                        style={{
                          height:
                            item.totalBookings > 0
                              ? `${Math.max(
                                  (item.totalBookings / maxBookings) * 100,
                                  5,
                                )}%`
                              : "0%",
                        }}
                        title={`${item.totalBookings} bookings`}
                      />
                    </div>

                    <span className="whitespace-nowrap text-[10px] text-[#64748B] sm:text-xs">
                      {formatMonth(item.month)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Revenue Chart */}
            <div>
              <h3 className="mb-4 text-sm font-medium text-[#142B45]">
                Monthly Revenue
              </h3>

              <div className="flex h-44 items-end gap-2 border-b border-[#142B45]/10 pb-2 sm:gap-4">
                {monthlySummary.map((item) => (
                  <div
                    key={item.month}
                    className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
                  >
                    <span className="text-[10px] font-medium text-[#64748B] sm:text-xs">
                      {item.totalRevenueMinor > 0
                        ? Math.round(
                            item.totalRevenueMinor / 100,
                          ).toLocaleString("en-BD")
                        : "0"}
                    </span>

                    <div className="flex h-full w-full items-end justify-center">
                      <div
                        className="w-full max-w-10 rounded-t-md bg-[#142B45] transition-all"
                        style={{
                          height:
                            item.totalRevenueMinor > 0
                              ? `${Math.max(
                                  (item.totalRevenueMinor / maxRevenue) * 100,
                                  5,
                                )}%`
                              : "0%",
                        }}
                        title={formatBDT(item.totalRevenueMinor)}
                      />
                    </div>

                    <span className="whitespace-nowrap text-[10px] text-[#64748B] sm:text-xs">
                      {formatMonth(item.month)}
                    </span>
                  </div>
                ))}
              </div>

              <p className="mt-3 text-xs text-[#94A3B8]">
                Revenue values are shown in BDT.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Top Revenue Generating Trains */}
      <section className="mt-8 rounded-xl border border-[#142B45]/10 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-6">
          <h2 className="text-lg font-semibold text-[#142B45]">
            Top 5 Revenue Generating Trains
          </h2>

          <p className="mt-1 text-sm text-[#64748B]">
            Your highest earning trains based on successful payments.
          </p>
        </div>

        {isLoadingAnalytics ? (
          <div className="py-12 text-center text-sm text-[#64748B]">
            Loading train performance...
          </div>
        ) : topRevenueTrains.length === 0 ? (
          <div className="py-12 text-center text-sm text-[#64748B]">
            No revenue data available yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#142B45]/10 text-xs uppercase tracking-wide text-[#64748B]">
                  <th className="px-4 py-3 font-medium">Train</th>
                  <th className="px-4 py-3 font-medium">Bookings</th>
                  <th className="px-4 py-3 font-medium">Tickets Sold</th>
                  <th className="px-4 py-3 text-right font-medium">
                    Revenue
                  </th>
                </tr>
              </thead>

              <tbody>
                {topRevenueTrains.map((train, index) => (
                  <tr
                    key={train.trainId}
                    className="border-b border-[#142B45]/5 last:border-0 hover:bg-[#F8FAFC]"
                  >
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#142B45]/5 text-xs font-semibold text-[#142B45]">
                          {index + 1}
                        </span>

                        <div>
                          <p className="font-medium text-[#142B45]">
                            {train.trainName}
                          </p>

                          <p className="mt-0.5 text-xs text-[#64748B]">
                            {train.trainNumber}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-4 font-medium text-[#142B45]">
                      {train.totalBookings}
                    </td>

                    <td className="px-4 py-4 font-medium text-[#142B45]">
                      {train.ticketsSold}
                    </td>

                    <td className="px-4 py-4 text-right font-semibold text-[#16834A]">
                      {formatBDT(train.totalRevenueMinor)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Upcoming Activity */}
      <section
        aria-labelledby="upcoming-activity-heading"
        className="mt-8 rounded-xl border border-[#142B45]/10 bg-white p-6 shadow-sm"
      >
        <div>
          <h2
            id="upcoming-activity-heading"
            className="text-lg font-semibold text-[#142B45]"
          >
            Upcoming activity
          </h2>

          <p className="mt-2 text-sm text-[#64748B]">
            No upcoming activities to display.
          </p>
        </div>
      </section>
    </main>
  )
}
