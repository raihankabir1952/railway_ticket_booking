
import Link from "next/link"
import {
  ArrowRight,
  Clock3,
  MapPin,
  TrainFront,
} from "lucide-react"

import type { TrainSearchResult } from "@/types/train"

interface TrainResultCardProps {
  train: TrainSearchResult
  from: string
  to: string
  date: string
}

function formatTime(value: string | null): string {
  if (!value || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    return "Not listed"
  }

  const [hours, minutes] = value.split(":").map(Number)
  const period = hours >= 12 ? "PM" : "AM"
  const displayHour = hours % 12 || 12

  return `${displayHour}:${String(minutes).padStart(2, "0")} ${period}`
}

function formatDuration(minutes: number | null): string {
  if (minutes === null) return "Duration unavailable"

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
    <article className="group overflow-hidden rounded-2xl border border-violet-100 bg-white shadow-[0_4px_18px_rgba(79,70,229,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_12px_28px_rgba(79,70,229,0.10)]">

      {/* Train header */}
      <header className="flex flex-col gap-3 border-b border-violet-100 bg-gradient-to-r from-indigo-50 via-white to-violet-50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-200">
            <TrainFront size={21} />
          </div>

          <div className="min-w-0">
            <h3 className="truncate text-base font-bold text-slate-800">
              {train.name}
            </h3>

            <p className="mt-0.5 text-xs font-medium text-slate-500">
              Train No. {train.number}
            </p>
          </div>
        </div>

        <div className="flex min-w-0 items-start gap-2 rounded-lg border border-violet-100 bg-white/80 px-3 py-2 sm:max-w-[48%]">
          <MapPin
            size={15}
            className="mt-0.5 shrink-0 text-violet-600"
          />

          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Full Route
            </p>

            <p className="mt-0.5 text-xs font-semibold leading-5 text-slate-600">
              {routeSummary}
            </p>
          </div>
        </div>
      </header>

      {/* Journey information */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-5 sm:px-6">

        {/* Departure */}
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Departure
          </p>

          <p className="mt-1.5 text-xl font-extrabold tracking-tight text-slate-800 sm:text-2xl">
            {formatTime(train.departureTime)}
          </p>

          <p className="mt-1 truncate text-sm font-semibold text-slate-600">
            {train.boardingStation}
          </p>

          <p className="mt-0.5 text-[10px] text-slate-400">
            Boarding Station
          </p>
        </div>

        {/* Duration */}
        <div className="flex min-w-0 flex-col items-center gap-2">
          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-bold text-violet-700 sm:text-xs">
            <Clock3 size={12} />
            {formatDuration(train.journeyDurationMinutes)}
          </span>

          <div className="relative flex w-full items-center">
            <span className="h-[2px] w-full rounded-full bg-violet-200" />

            <span className="absolute left-0 size-2 rounded-full bg-indigo-500" />

            <span className="absolute right-0 size-2 rounded-full bg-violet-600" />

            <TrainFront
              size={16}
              className="absolute left-1/2 -translate-x-1/2 bg-white px-0.5 text-indigo-600"
            />
          </div>

          <p className="hidden text-[9px] font-semibold uppercase tracking-wider text-slate-400 sm:block">
            Journey
          </p>
        </div>

        {/* Arrival */}
        <div className="min-w-0 text-right">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Arrival
          </p>

          <p className="mt-1.5 text-xl font-extrabold tracking-tight text-slate-800 sm:text-2xl">
            {formatTime(train.arrivalTime)}
          </p>

          <p className="mt-1 truncate text-sm font-semibold text-slate-600">
            {train.destinationStation}
          </p>

          <p className="mt-0.5 text-[10px] text-slate-400">
            Destination Station
          </p>
        </div>
      </div>

      {/* Fare and action */}
      <footer className="flex flex-col gap-3 border-t border-violet-100 bg-[#FAF9FF] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Journey Fare
          </p>

          <p className="mt-0.5 text-xl font-extrabold tracking-tight text-indigo-700">
            {formatFare(train.fare.amountMinor)}
          </p>

          <p className="text-[10px] text-slate-400">
            Per ticket
          </p>
        </div>

        <Link
          href={detailsUrl}
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 text-xs font-bold text-white shadow-sm shadow-indigo-200 transition-all hover:bg-violet-700 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500"
        >
          View Details
          <ArrowRight
            size={15}
            className="transition-transform group-hover:translate-x-1"
          />
        </Link>
      </footer>
    </article>
  )
}
