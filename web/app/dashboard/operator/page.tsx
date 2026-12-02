"use client"

import { CalendarClock } from "lucide-react"
import OperatorStatCard from "@/components/operator/OperatorStatCard"
import { authClient } from "@/lib/auth-client"
import { Activity, CalendarDays, TicketCheck, TrainFront } from "lucide-react"

export default function OperatorDashboardPage() {
  const { data: session } = authClient.useSession()
  const operatorName = session?.user.name.trim()

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <header className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight text-[#142B45] sm:text-3xl">
          {operatorName ? `Welcome back, ${operatorName}` : "Welcome back"}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#64748B]">
          An overview of your railway operations.
        </p>
      </header>

      <section
        aria-label="Operator statistics"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <OperatorStatCard title="Total Trains" icon={TrainFront} />
        <OperatorStatCard title="Active Trains" icon={Activity} />
        <OperatorStatCard title="Total Schedules" icon={CalendarDays} />
        <OperatorStatCard title="Total Bookings" icon={TicketCheck} />
      </section>

      <section
        aria-labelledby="upcoming-activity-heading"
        className="mt-6 rounded-xl border border-[#142B45]/10 bg-white p-6 shadow-[0_1px_3px_rgba(20,43,69,0.06)] sm:p-8"
      >
        <div className="flex items-start gap-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-lg border border-[#35C77A]/20 bg-[#35C77A]/10 text-[#142B45]">
            <CalendarClock aria-hidden="true" size={21} />
          </span>
          <div>
            <h2
              id="upcoming-activity-heading"
              className="font-semibold text-[#142B45]"
            >
              Upcoming activity
            </h2>
            <p className="mt-1 text-sm leading-6 text-[#64748B]">
              No upcoming activities to display.
            </p>
          </div>
        </div>
      </section>
    </main>
  )
}
