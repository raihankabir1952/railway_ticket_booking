
"use client"

import { useEffect, useState } from "react"
import {
  Activity,
  CalendarDays,
  TicketCheck,
  TrainFront,
} from "lucide-react"

import { authClient } from "@/lib/auth-client"
import { getMyTrains } from "@/lib/api/trains"
import { getOperatorBookingCount } from "@/lib/api/booking"
import type { Train } from "@/types/train"

import OperatorStatCard from "@/components/operator/OperatorStatCard"

export default function OperatorDashboardPage() {
  const { data: session } = authClient.useSession()

  const [trains, setTrains] = useState<Train[]>([])
  const [totalBookings, setTotalBookings] = useState(0)

  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingBookings, setIsLoadingBookings] = useState(true)

  const [error, setError] = useState("")

  const operatorName = session?.user.name?.trim()

  // Load operator's trains
  useEffect(() => {
    const controller = new AbortController()

    const loadTrains = async () => {
      try {
        setIsLoading(true)
        setError("")

        const data = await getMyTrains(controller.signal)

        setTrains(data)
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

    loadTrains()

    return () => controller.abort()
  }, [])

  // Load operator's total bookings
  useEffect(() => {
    const controller = new AbortController()

    const loadBookingCount = async () => {
      try {
        setIsLoadingBookings(true)

        const count = await getOperatorBookingCount(controller.signal)

        setTotalBookings(count)
      } catch (error) {
        if (error instanceof Error && error.name !== "AbortError") {
          console.error("Failed to load booking count:", error)
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingBookings(false)
        }
      }
    }

    loadBookingCount()

    return () => controller.abort()
  }, [])

  const totalTrains = trains.length

  const activeTrains = trains.filter(
    (train) => train.status === "ACTIVE",
  ).length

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
          loading={isLoading}
        />

        <OperatorStatCard
          title="Active Trains"
          icon={Activity}
          value={activeTrains}
          description="Currently active trains"
          loading={isLoading}
        />

        <OperatorStatCard
          title="Total Schedules"
          icon={CalendarDays}
          value="--"
          description="Not connected yet"
        />

        <OperatorStatCard
          title="Total Bookings"
          icon={TicketCheck}
          value={totalBookings}
          description="Bookings across your trains"
          loading={isLoadingBookings}
        />
      </section>

      {/* Upcoming Activity */}
      <section
        aria-labelledby="upcoming-activity-heading"
        className="mt-6 rounded-xl border border-[#142B45]/10 bg-white p-6 shadow-sm"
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
