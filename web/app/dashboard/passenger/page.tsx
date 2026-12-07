
import Link from "next/link"
import { Search, Ticket, CalendarDays, ArrowRight } from "lucide-react"

export default function PassengerDashboard() {
  return (
    <div className="min-h-full bg-[#F4F7FA] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8">
          <p className="mb-2 text-sm font-medium text-[#35A96B]">
            Passenger Dashboard
          </p>

          <h1 className="text-2xl font-bold tracking-tight text-[#142B45] sm:text-3xl">
            Welcome to RailWay!
          </h1>

          <p className="mt-2 text-sm text-[#64748B] sm:text-base">
            Manage your journeys and train bookings from one place.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <Link
            href="/dashboard/passenger/search"
            className="group rounded-2xl border border-[#142B45]/10 bg-white p-6 transition-shadow hover:shadow-md"
          >
            <div className="mb-5 grid size-12 place-items-center rounded-xl bg-[#35C77A]/15 text-[#142B45]">
              <Search size={23} />
            </div>

            <h2 className="text-lg font-semibold text-[#142B45]">
              Search Trains
            </h2>

            <p className="mt-2 text-sm leading-6 text-[#64748B]">
              Find available trains and book your next journey.
            </p>

            <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#269B5D]">
              Find trains
              <ArrowRight
                size={16}
                className="transition-transform group-hover:translate-x-1"
              />
            </span>
          </Link>

          <Link
            href="/dashboard/passenger/bookings"
            className="group rounded-2xl border border-[#142B45]/10 bg-white p-6 transition-shadow hover:shadow-md"
          >
            <div className="mb-5 grid size-12 place-items-center rounded-xl bg-[#35C77A]/15 text-[#142B45]">
              <Ticket size={23} />
            </div>

            <h2 className="text-lg font-semibold text-[#142B45]">
              My Bookings
            </h2>

            <p className="mt-2 text-sm leading-6 text-[#64748B]">
              View and manage your train booking information.
            </p>

            <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#269B5D]">
              View bookings
              <ArrowRight
                size={16}
                className="transition-transform group-hover:translate-x-1"
              />
            </span>
          </Link>

          <Link
            href="/dashboard/passenger/tickets"
            className="group rounded-2xl border border-[#142B45]/10 bg-white p-6 transition-shadow hover:shadow-md"
          >
            <div className="mb-5 grid size-12 place-items-center rounded-xl bg-[#35C77A]/15 text-[#142B45]">
              <CalendarDays size={23} />
            </div>

            <h2 className="text-lg font-semibold text-[#142B45]">
              My Tickets
            </h2>

            <p className="mt-2 text-sm leading-6 text-[#64748B]">
              Access your confirmed tickets and journey details.
            </p>

            <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#269B5D]">
              View tickets
              <ArrowRight
                size={16}
                className="transition-transform group-hover:translate-x-1"
              />
            </span>
          </Link>
        </div>
      </div>
    </div>
  )
}
