
"use client"

import { useEffect, useState } from "react"
import {
  Banknote,
  CircleAlert,
  LoaderCircle,
  TrainFront,
  TicketCheck,
  UsersRound,
  Trophy,
} from "lucide-react"
import AdminStatCard from "@/components/admin/AdminStatCard"
import { getAdminDashboardAnalytics } from "@/lib/api/admin-analytics"
import type { AdminDashboardAnalytics } from "@/lib/api/admin-analytics"

type AnalyticsState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; data: AdminDashboardAnalytics }

const formatBDT = (amountMinor: number) =>
  new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 0,
  }).format(amountMinor / 100)

const formatMonth = (month: string) => {
  const date = new Date(`${month}-01T00:00:00`)
  return date.toLocaleDateString("en-US", { month: "short" })
}

export default function AdminDashboardStats() {
  const [analytics, setAnalytics] = useState<AnalyticsState>({
    status: "loading",
  })

  useEffect(() => {
    const controller = new AbortController()

    getAdminDashboardAnalytics(controller.signal)
      .then((data) => {
        setAnalytics({
          status: "success",
          data,
        })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return

        setAnalytics({
          status: "error",
          message:
            error instanceof Error
              ? error.message
              : "Failed to load dashboard analytics.",
        })
      })

    return () => controller.abort()
  }, [])

  const isLoading = analytics.status === "loading"

  const summary =
    analytics.status === "success"
      ? analytics.data.summary
      : null

  const monthlySummary =
    analytics.status === "success"
      ? analytics.data.monthlySummary
      : []

  const topRevenueTrains =
    analytics.status === "success"
      ? analytics.data.topRevenueTrains
      : []

  const maxBookings = Math.max(
    ...monthlySummary.map((item) => item.totalBookings),
    1,
  )

  const maxRevenue = Math.max(
    ...monthlySummary.map((item) => item.totalRevenueMinor),
    1,
  )

  const cards = [
    {
      title: "Total Users",
      value: summary ? String(summary.totalUsers) : "—",
      description: summary
        ? `${summary.totalPassengers} passengers · ${summary.totalOperators} operators`
        : "Registered platform users",
      icon: UsersRound,
    },
    {
      title: "Total Trains",
      value: summary ? String(summary.totalTrains) : "—",
      description: summary
        ? `${summary.activeTrains} active trains`
        : "All registered trains",
      icon: TrainFront,
    },
    {
      title: "Total Bookings",
      value: summary ? String(summary.totalBookings) : "—",
      description: summary
        ? `${summary.confirmedBookings} confirmed bookings`
        : "All platform bookings",
      icon: TicketCheck,
    },
    {
      title: "Total Revenue",
      value: summary
        ? formatBDT(summary.totalRevenueMinor)
        : "—",
      description: "Successful payments",
      icon: Banknote,
    },
  ]

  return (
    <div className="space-y-7">
      {/* Statistics Cards */}
      <section
        aria-label="Platform statistics"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {cards.map((card) => (
          <AdminStatCard
            key={card.title}
            title={card.title}
            value={isLoading ? "Loading..." : card.value}
            description={card.description}
            icon={card.icon}
          />
        ))}
      </section>

      {/* Error State */}
      {analytics.status === "error" && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <CircleAlert className="h-5 w-5 shrink-0" />
          <p>{analytics.message}</p>
        </div>
      )}

      {/* Loading State */}
      {isLoading && (
        <div className="flex items-center gap-2 text-sm text-[#64748B]">
          <LoaderCircle className="h-4 w-4 animate-spin" />
          Loading dashboard analytics...
        </div>
      )}

      {analytics.status === "success" && (
        <>
          {/* Monthly Charts */}
          <section className="grid gap-6 xl:grid-cols-2">
            {/* Monthly Bookings */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-7">
                <h2 className="text-lg font-semibold text-[#142B45]">
                  Monthly Bookings
                </h2>
                <p className="mt-1 text-sm text-[#64748B]">
                  Booking activity over the last 12 months
                </p>
              </div>

              <div className="flex h-52 items-end gap-2 sm:gap-3">
                {monthlySummary.map((item) => {
                  const height =
                    item.totalBookings === 0
                      ? 3
                      : Math.max(
                          (item.totalBookings / maxBookings) * 100,
                          5,
                        )

                  return (
                    <div
                      key={item.month}
                      className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
                    >
                      <span className="text-[10px] font-medium text-[#64748B] sm:text-xs">
                        {item.totalBookings}
                      </span>

                      <div className="flex h-full w-full items-end">
                        <div
                          title={`${item.totalBookings} bookings`}
                          className="w-full rounded-t-md bg-[#35C77A] transition-all duration-300"
                          style={{ height: `${height}%` }}
                        />
                      </div>

                      <span className="text-[10px] text-[#64748B] sm:text-xs">
                        {formatMonth(item.month)}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Monthly Revenue */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-7">
                <h2 className="text-lg font-semibold text-[#142B45]">
                  Monthly Revenue
                </h2>
                <p className="mt-1 text-sm text-[#64748B]">
                  Successful payment revenue over the last 12 months
                </p>
              </div>

              <div className="flex h-52 items-end gap-2 sm:gap-3">
                {monthlySummary.map((item) => {
                  const height =
                    item.totalRevenueMinor === 0
                      ? 3
                      : Math.max(
                          (item.totalRevenueMinor / maxRevenue) * 100,
                          5,
                        )

                  return (
                    <div
                      key={item.month}
                      className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
                    >
                      <span
                        className="max-w-full truncate text-[9px] font-medium text-[#64748B] sm:text-[10px]"
                        title={formatBDT(item.totalRevenueMinor)}
                      >
                        {item.totalRevenueMinor > 0
                          ? `${Math.round(item.totalRevenueMinor / 1000)}k`
                          : "0"}
                      </span>

                      <div className="flex h-full w-full items-end">
                        <div
                          title={formatBDT(item.totalRevenueMinor)}
                          className="w-full rounded-t-md bg-[#142B45] transition-all duration-300"
                          style={{ height: `${height}%` }}
                        />
                      </div>

                      <span className="text-[10px] text-[#64748B] sm:text-xs">
                        {formatMonth(item.month)}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          </section>

          {/* Top Revenue Trains */}
          <section className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
            <div className="flex items-center gap-3 border-b border-[#E2E8F0] px-5 py-5 sm:px-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8F8EF]">
                <Trophy className="h-5 w-5 text-[#269D5E]" />
              </div>

              <div>
                <h2 className="text-lg font-semibold text-[#142B45]">
                  Top 5 Revenue Generating Trains
                </h2>
                <p className="mt-1 text-sm text-[#64748B]">
                  Highest revenue generating trains on the platform
                </p>
              </div>
            </div>

            {topRevenueTrains.length === 0 ? (
              <div className="px-5 py-12 text-center sm:px-6">
                <TrainFront className="mx-auto h-9 w-9 text-[#94A3B8]" />
                <p className="mt-3 text-sm font-medium text-[#142B45]">
                  No revenue data available yet
                </p>
                <p className="mt-1 text-sm text-[#64748B]">
                  Confirmed bookings with successful payments will appear here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="bg-[#F8FAFC] text-xs uppercase tracking-wide text-[#64748B]">
                    <tr>
                      <th className="px-6 py-4 font-semibold">Train</th>
                      <th className="px-6 py-4 font-semibold">Operator</th>
                      <th className="px-6 py-4 text-center font-semibold">
                        Bookings
                      </th>
                      <th className="px-6 py-4 text-center font-semibold">
                        Tickets Sold
                      </th>
                      <th className="px-6 py-4 text-right font-semibold">
                        Revenue
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[#E2E8F0]">
                    {topRevenueTrains.map((train, index) => (
                      <tr
                        key={train.trainId}
                        className="transition-colors hover:bg-[#F8FAFC]"
                      >
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EEF3F8] text-xs font-semibold text-[#142B45]">
                              {index + 1}
                            </span>

                            <div>
                              <p className="font-semibold text-[#142B45]">
                                {train.trainName}
                              </p>
                              <p className="mt-1 text-xs text-[#64748B]">
                                Train No. {train.trainNumber}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-6 py-4 text-[#475569]">
                          {train.operatorName}
                        </td>

                        <td className="px-6 py-4 text-center font-medium text-[#142B45]">
                          {train.totalBookings}
                        </td>

                        <td className="px-6 py-4 text-center font-medium text-[#142B45]">
                          {train.ticketsSold}
                        </td>

                        <td className="px-6 py-4 text-right font-semibold text-[#269D5E]">
                          {formatBDT(train.totalRevenueMinor)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
