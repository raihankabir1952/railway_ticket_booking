
import Link from "next/link"
import { ArrowRight, Clock3, TrainFront } from "lucide-react"
import type { TrainSearchResult } from "@/types/train"

interface TrainResultCardProps {
  train: TrainSearchResult
  from: string
  to: string
  date: string
}

function formatTime(value: string | null): string {
  if (!value || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    return "Time not listed"
  }

  const [hours, minutes] = value.split(":").map(Number)
  const period = hours >= 12 ? "PM" : "AM"
  const displayHour = hours % 12 || 12

  return `${displayHour}:${String(minutes).padStart(2, "0")} ${period}`
}

function formatDuration(minutes: number | null): string {
  if (minutes === null) return "Duration not available"

  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60

  if (hours === 0) return `${remainder} min`
  if (remainder === 0) return `${hours} hr`

  return `${hours} hr ${remainder} min`
}

function formatFare(amountMinor: number): string {
  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    minimumFractionDigits: 2,
  }).format(amountMinor / 100)
}

export default function TrainResultCard({
  train,
  from,
  to,
  date,
}: TrainResultCardProps) {
  const routeSummary =
    train.route && train.route.length > 0
      ? train.route.map((stop) => stop.name).join("  ›  ")
      : `${train.origin}  ›  ${train.destination}`

  const detailsUrl =
    `/trains/${encodeURIComponent(train.id)}` +
    `?from=${encodeURIComponent(from)}` +
    `&to=${encodeURIComponent(to)}` +
    `&date=${encodeURIComponent(date)}`

  return (
    <article className="overflow-hidden rounded-2xl border border-[#DCE5EC] bg-white shadow-[0_8px_24px_rgba(20,43,69,0.06)]">
      <header className="flex flex-col gap-3 border-b border-[#E8EEF2] px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#142B45] text-[#35C77A]">
            <TrainFront aria-hidden="true" size={21} />
          </span>

          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold tracking-tight text-[#142B45]">
              {train.name}
            </h2>
            <p className="mt-0.5 text-sm text-[#667789]">
              Train {train.number}
            </p>
          </div>
        </div>

        <p className="text-sm leading-6 text-[#667789]">
          Full route:{" "}
          <span className="font-medium text-[#142B45]">
            {routeSummary}
          </span>
        </p>
      </header>

      <div className="grid gap-5 px-5 py-5 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center sm:px-6">
        <div>
          <p className="text-xs font-semibold text-[#667789]">
            BOARDING
          </p>
          <h3 className="mt-1 text-lg font-semibold text-[#142B45]">
            {train.boardingStation}
          </h3>
          <p className="mt-1 text-sm text-[#667789]">
            Departs {formatTime(train.departureTime)}
          </p>
        </div>

        <div className="flex items-center gap-3 text-[#667789] sm:flex-col sm:gap-1">
          <span className="hidden h-px w-16 bg-[#C7D7E1] sm:block" />

          <span className="inline-flex items-center gap-1.5 text-xs font-medium">
            <Clock3 aria-hidden="true" size={14} />
            {formatDuration(train.journeyDurationMinutes)}
          </span>

          <span className="h-px flex-1 bg-[#C7D7E1] sm:hidden" />
          <span className="hidden h-px w-16 bg-[#C7D7E1] sm:block" />
        </div>

        <div className="sm:text-right">
          <p className="text-xs font-semibold text-[#667789]">
            ARRIVAL
          </p>
          <h3 className="mt-1 text-lg font-semibold text-[#142B45]">
            {train.destinationStation}
          </h3>
          <p className="mt-1 text-sm text-[#667789]">
            Arrives {formatTime(train.arrivalTime)}
          </p>
        </div>
      </div>

      <footer className="flex flex-col gap-4 border-t border-[#E8EEF2] bg-[#F8FAFB] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="text-xs font-medium text-[#667789]">
            Fare for this journey
          </p>
          <p className="mt-0.5 text-xl font-semibold text-[#142B45]">
            {formatFare(train.fare.amountMinor)}
          </p>
        </div>

        <Link
          href={detailsUrl}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#142B45] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#1D3B5B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A]"
        >
          View Details
          <ArrowRight aria-hidden="true" size={16} />
        </Link>
      </footer>
    </article>
  )
}
