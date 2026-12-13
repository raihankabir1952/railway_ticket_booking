
"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Filter,
  MapPin,
  Search,
  TrainFront,
  X,
  Zap,
} from "lucide-react"

import {
  getMyTrains,
  type MyTrainsFilter,
  type MyTrainsSummary,
} from "@/lib/api/trains"
import { Pagination } from "@/components/ui/pagination"
import type { PaginationMeta } from "@/types/pagination"
import type { Train, TrainOffDay } from "@/types/train"

type FilterType = MyTrainsFilter

const weekdays: { key: TrainOffDay; label: string }[] = [
  { key: "SATURDAY", label: "Saturday" },
  { key: "SUNDAY", label: "Sunday" },
  { key: "MONDAY", label: "Monday" },
  { key: "TUESDAY", label: "Tuesday" },
  { key: "WEDNESDAY", label: "Wednesday" },
  { key: "THURSDAY", label: "Thursday" },
  { key: "FRIDAY", label: "Friday" },
]

function getToday(): TrainOffDay {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    timeZone: "Asia/Dhaka",
  })
    .format(new Date())
    .toUpperCase() as TrainOffDay
}

function formatTime(time: string) {
  const [hours, minutes] = time.split(":").map(Number)

  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return time
  }

  const date = new Date()
  date.setHours(hours, minutes, 0, 0)

  return new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date)
}

function StatCard({
  title,
  value,
  description,
  icon: Icon,
  accent,
}: {
  title: string
  value: number
  description: string
  icon: React.ElementType
  accent: string
}) {
  return (
    <div className="rounded-2xl border border-[#142B45]/10 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-3 text-3xl font-bold tracking-tight text-[#142B45]">
            {value.toString().padStart(2, "0")}
          </p>
          <p className="mt-1 text-xs text-slate-400">{description}</p>
        </div>

        <div className={`rounded-xl p-3 ${accent}`}>
          <Icon size={21} />
        </div>
      </div>
    </div>
  )
}

function ScheduleCard({ train }: { train: Train }) {
  const today = getToday()

  // Normalize offDays before displaying
  const offDays: TrainOffDay[] = Array.isArray(train.offDays)
    ? train.offDays
    : []

  const isOffToday = offDays.includes(today)
  const isActive = train.status === "ACTIVE"

  const selectedOffDays = weekdays.filter((day) =>
    offDays.includes(day.key),
  )

  return (
    <article className="overflow-hidden rounded-2xl border border-[#142B45]/10 bg-white transition duration-200 hover:border-[#35C77A]/50 hover:shadow-lg">
      <div className="p-5 sm:p-6">
        {/* Train heading */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#142B45] text-[#35C77A]">
              <TrainFront size={23} />
            </div>

            <div>
              <h3 className="text-base font-bold text-[#142B45]">
                {train.name}
              </h3>
              <p className="mt-1 text-xs font-medium tracking-wide text-slate-400">
                TRAIN NO. {train.number}
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
              isActive
                ? "bg-emerald-50 text-emerald-700"
                : "bg-slate-100 text-slate-500"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isActive ? "bg-emerald-500" : "bg-slate-400"
              }`}
            />
            {train.status}
          </span>
        </div>

        {/* Route information */}
        <div className="mt-7 rounded-xl bg-[#F7F9FC] p-4 sm:p-5">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
            <div>
              <p className="text-xs font-medium text-slate-400">
                DEPARTURE
              </p>
              <p className="mt-1 text-xl font-bold text-[#142B45]">
                {formatTime(train.departureTime)}
              </p>
              <p className="mt-1 flex items-center gap-1 text-sm font-medium text-slate-500">
                <MapPin size={13} />
                {train.origin}
              </p>
            </div>

            <div className="flex min-w-16 flex-col items-center gap-1">
              <ArrowRight size={20} className="text-[#35C77A]" />
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Route
              </span>
            </div>

            <div className="text-right">
              <p className="text-xs font-medium text-slate-400">
                ARRIVAL
              </p>
              <p className="mt-1 text-xl font-bold text-[#142B45]">
                {formatTime(train.arrivalTime)}
              </p>
              <p className="mt-1 flex items-center justify-end gap-1 text-sm font-medium text-slate-500">
                <MapPin size={13} />
                {train.destination}
              </p>
            </div>
          </div>
        </div>

        {/* Weekly off days */}
        <div className="mt-6 rounded-xl border border-amber-100 bg-amber-50/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-sm font-bold text-[#142B45]">
              <CalendarDays size={17} className="text-amber-600" />
              Weekly Off Days
            </p>

            <span className="text-xs font-medium text-slate-500">
              {selectedOffDays.length === 0
                ? "7 days operation"
                : `${selectedOffDays.length} day(s) off`}
            </span>
          </div>

          {selectedOffDays.length === 0 ? (
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-3">
              <CheckCircle2 size={17} className="text-emerald-600" />
              <span className="text-sm font-semibold text-emerald-700">
                Runs Every Day
              </span>
            </div>
          ) : (
            <>
              <div className="mt-3 flex flex-wrap gap-2">
                {selectedOffDays.map((day) => (
                  <span
                    key={day.key}
                    className={`rounded-lg border border-amber-200 bg-amber-100 px-3 py-2 text-sm font-bold text-amber-800 ${
                      today === day.key
                        ? "ring-2 ring-[#35C77A] ring-offset-1"
                        : ""
                    }`}
                  >
                    {day.label}
                    {today === day.key ? " · Today" : ""}
                  </span>
                ))}
              </div>

              <p className="mt-3 text-xs leading-5 text-slate-600">
                This train does not operate on{" "}
                {selectedOffDays.map((day) => day.label).join(", ")}.
              </p>
            </>
          )}
        </div>

        {/* Today's status */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-2">
            {isActive && isOffToday ? (
              <>
                <Clock3 size={15} className="text-amber-500" />
                <span className="text-xs font-semibold text-amber-600">
                  Not operating today
                </span>
              </>
            ) : isActive ? (
              <>
                <CheckCircle2 size={15} className="text-emerald-500" />
                <span className="text-xs font-semibold text-emerald-600">
                  Operating today
                </span>
              </>
            ) : (
              <>
                <AlertCircle size={15} className="text-slate-400" />
                <span className="text-xs font-semibold text-slate-500">
                  Currently inactive
                </span>
              </>
            )}
          </div>

          <Link
            href={`/dashboard/operator/trains/${encodeURIComponent(train.id)}/edit`}
            className="inline-flex items-center gap-2 rounded-lg bg-[#142B45] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#203E5E]"
          >
            Edit Schedule
            <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    </article>
  )
}

export default function OperatorSchedulesPage() {
  const [trains, setTrains] = useState<Train[]>([])
  const [pagination, setPagination] = useState<PaginationMeta | null>(null)
  const [summary, setSummary] = useState<MyTrainsSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [filter, setFilter] = useState<FilterType>("ALL")
  const [page, setPage] = useState(1)

  const today = getToday()

  // Debounce keystrokes so a request is not sent on every character.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300)

    return () => clearTimeout(timer)
  }, [search])

  // Changing the search or filter returns to the first page. This runs during
  // render so the fetch below never uses the stale page.
  const queryKey = `${debouncedSearch.trim()}|${filter}`
  const [lastQueryKey, setLastQueryKey] = useState(queryKey)

  if (lastQueryKey !== queryKey) {
    setLastQueryKey(queryKey)
    if (page !== 1) setPage(1)
  }

  useEffect(() => {
    const controller = new AbortController()

    async function loadTrains() {
      try {
        setLoading(true)
        setError("")

        const data = await getMyTrains(
          {
            page,
            search: debouncedSearch.trim() || undefined,
            filter,
            day: today,
          },
          controller.signal,
        )

        // The requested page no longer exists; step back instead of showing
        // an empty list.
        if (data.items.length === 0 && page > 1) {
          setPage(page - 1)
          return
        }

        setTrains(data.items)
        setPagination(data.pagination)

        if (data.summary) setSummary(data.summary)
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load train schedules.",
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadTrains()

    return () => controller.abort()
  }, [page, debouncedSearch, filter, today])

  function handlePageChange(nextPage: number) {
    if (nextPage === page) return

    setPage(nextPage)
  }

  // The API summarises every train of the operator, independent of the
  // current page or filters.
  const stats = {
    total: summary?.total ?? 0,
    operating: summary?.operatingToday ?? 0,
    off: summary?.offToday ?? 0,
    inactive: summary?.inactive ?? 0,
  }

  const filters: { label: string; value: FilterType }[] = [
    { label: "All Trains", value: "ALL" },
    { label: "Operating Today", value: "OPERATING" },
    { label: "Off Today", value: "OFF" },
    { label: "Active", value: "ACTIVE" },
    { label: "Inactive", value: "INACTIVE" },
  ]

  return (
    <div className="min-h-screen bg-[#F4F7FB] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-7">

        {/* Header */}
        <div className="relative overflow-hidden rounded-2xl bg-[#142B45] p-6 text-white shadow-lg sm:p-8">
          <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border-[35px] border-white/5" />
          <div className="pointer-events-none absolute -bottom-32 right-40 h-64 w-64 rounded-full border-[35px] border-[#35C77A]/10" />

          <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#35C77A]/30 bg-[#35C77A]/10 px-3 py-1.5 text-xs font-semibold text-[#78E6A9]">
                <Zap size={13} />
                OPERATOR WORKSPACE
              </div>

              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Schedule Control Center
              </h1>

              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">
                Manage your train operations, monitor weekly schedules and
                keep every journey on track.
              </p>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3">
              <div className="rounded-lg bg-[#35C77A]/15 p-2.5 text-[#35C77A]">
                <CalendarDays size={21} />
              </div>
              <div>
                <p className="text-xs text-slate-400">
                  TODAY · DHAKA TIME
                </p>
                <p className="mt-1 text-sm font-semibold">
                  {new Intl.DateTimeFormat("en-US", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    timeZone: "Asia/Dhaka",
                  }).format(new Date())}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Statistics */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Total Trains"
            value={stats.total}
            description="Your registered trains"
            icon={TrainFront}
            accent="bg-blue-50 text-blue-600"
          />
          <StatCard
            title="Operating Today"
            value={stats.operating}
            description="Active and running today"
            icon={CheckCircle2}
            accent="bg-emerald-50 text-emerald-600"
          />
          <StatCard
            title="Off Today"
            value={stats.off}
            description="Scheduled weekly rest"
            icon={Clock3}
            accent="bg-amber-50 text-amber-600"
          />
          <StatCard
            title="Inactive"
            value={stats.inactive}
            description="Currently not operating"
            icon={AlertCircle}
            accent="bg-slate-100 text-slate-500"
          />
        </section>

        {/* Schedules */}
        <section>
          <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <div className="flex items-center gap-2">
                <div className="h-6 w-1 rounded-full bg-[#35C77A]" />
                <h2 className="text-xl font-bold text-[#142B45]">
                  Train Schedules
                </h2>
              </div>
              <p className="mt-1.5 text-sm text-slate-500">
                View and manage your registered train schedules.
              </p>
            </div>

            <span className="text-sm font-medium text-slate-500">
              {pagination?.total ?? trains.length} of{" "}
              {summary?.total ?? trains.length} trains
            </span>
          </div>

          {/* Search and filters */}
          <div className="rounded-2xl border border-[#142B45]/10 bg-white p-4 shadow-sm">
            <div className="relative">
              <Search
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by train name, number or station..."
                className="h-12 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-11 pr-11 text-sm text-[#142B45] outline-none transition placeholder:text-slate-400 focus:border-[#35C77A] focus:ring-4 focus:ring-[#35C77A]/10"
              />

              {search && (
                <button
                  onClick={() => setSearch("")}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  aria-label="Clear search"
                >
                  <X size={17} />
                </button>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="mr-1 flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                <Filter size={14} />
                FILTER
              </span>

              {filters.map((item) => (
                <button
                  key={item.value}
                  onClick={() => setFilter(item.value)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                    filter === item.value
                      ? "bg-[#142B45] text-white shadow-sm"
                      : "bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-[#142B45]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Train list */}
          <div className="mt-5">
            {loading ? (
              <div className="grid gap-5 lg:grid-cols-2">
                {[1, 2, 3, 4].map((item) => (
                  <div
                    key={item}
                    className="h-80 animate-pulse rounded-2xl border border-slate-100 bg-white"
                  />
                ))}
              </div>
            ) : error ? (
              <div className="rounded-2xl border border-red-100 bg-white p-8 text-center">
                <AlertCircle className="mx-auto text-red-500" size={30} />
                <h3 className="mt-3 font-semibold text-[#142B45]">
                  Could not load schedules
                </h3>
                <p className="mx-auto mt-2 max-w-lg text-sm text-slate-500">
                  {error}
                </p>
                <button
                  onClick={() => window.location.reload()}
                  className="mt-5 rounded-lg bg-[#142B45] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#203E5E]"
                >
                  Try Again
                </button>
              </div>
            ) : trains.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-14 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <TrainFront size={25} />
                </div>
                <h3 className="mt-4 text-base font-bold text-[#142B45]">
                  {summary?.total === 0
                    ? "No trains added yet"
                    : "No matching schedules"}
                </h3>
                <p className="mt-2 text-sm text-slate-500">
                  {summary?.total === 0
                    ? "Your registered trains will appear here once you add one."
                    : "Try changing your search or selecting another filter."}
                </p>

                {(search || filter !== "ALL") && (
                  <button
                    onClick={() => {
                      setSearch("")
                      setFilter("ALL")
                    }}
                    className="mt-4 text-sm font-semibold text-emerald-600 hover:text-emerald-700"
                  >
                    Clear search and filters
                  </button>
                )}
              </div>
            ) : (
              <div className="grid gap-5 lg:grid-cols-2">
                {trains.map((train) => (
                  <ScheduleCard key={train.id} train={train} />
                ))}
              </div>
            )}
          </div>

          {!loading && pagination && pagination.totalPages > 1 && (
            <div className="mt-6">
              <Pagination
                page={page}
                totalPages={pagination.totalPages}
                onPageChange={handlePageChange}
              />
            </div>
          )}
        </section>

        <p className="pb-3 text-center text-xs text-slate-400">
          RailWay Operator Workspace · Schedule information is based on your
          registered trains.
        </p>
      </div>
    </div>
  )
}
