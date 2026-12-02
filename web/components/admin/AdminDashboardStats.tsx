"use client"

import { useEffect, useState } from "react"
import {
  Banknote,
  CircleAlert,
  LoaderCircle,
  TrainFront,
  TicketCheck,
  UsersRound,
} from "lucide-react"
import AdminStatCard from "@/components/admin/AdminStatCard"
import { getUsers } from "@/lib/api/users"

type UserCountState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; count: number }

export default function AdminDashboardStats() {
  const [userCount, setUserCount] = useState<UserCountState>({
    status: "loading",
  })

  useEffect(() => {
    const controller = new AbortController()

    getUsers(controller.signal)
      .then((users) => {
        setUserCount({ status: "success", count: users.length })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return

        const message =
          error instanceof TypeError
            ? "Could not connect to the users service."
            : error instanceof Error
              ? error.message
              : "An unexpected error occurred while loading users."

        setUserCount({ status: "error", message })
      })

    return () => controller.abort()
  }, [])

  const userValue =
    userCount.status === "success"
      ? String(userCount.count)
      : userCount.status === "error"
        ? "Unavailable"
        : "Loading…"
  const userDescription =
    userCount.status === "success"
      ? "Accounts registered"
      : userCount.status === "error"
        ? "Could not load user count"
        : "Loading from the user directory"

  return (
    <>
      <section
        aria-label="Platform statistics"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <AdminStatCard
          title="Total Users"
          value={userValue}
          description={userDescription}
          icon={UsersRound}
        />
        <AdminStatCard
          title="Total Trains"
          value="0"
          description="Not connected yet"
          icon={TrainFront}
        />
        <AdminStatCard
          title="Total Bookings"
          value="0"
          description="Not connected yet"
          icon={TicketCheck}
        />
        <AdminStatCard
          title="Total Revenue"
          value="0"
          description="Not connected yet"
          icon={Banknote}
        />
      </section>

      {userCount.status === "error" && (
        <p
          role="alert"
          className="mt-4 flex items-center gap-2 text-sm text-[#a33c36]"
        >
          <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
          {userCount.message}
        </p>
      )}

      {userCount.status === "loading" && (
        <span className="sr-only" role="status">
          <LoaderCircle aria-hidden="true" />
          Loading user count
        </span>
      )}
    </>
  )
}
