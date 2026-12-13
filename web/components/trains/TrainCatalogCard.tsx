import Link from "next/link"
import {
  ArrowRight,
  CalendarDays,
  Clock3,
  MapPin,
  TrainFront,
} from "lucide-react"

import type { PublicTrainSummary, TrainOffDay } from "@/types/train"

const weekDayLabels: Record<TrainOffDay, string> = {
  SATURDAY: "Sat",
  SUNDAY: "Sun",
  MONDAY: "Mon",
  TUESDAY: "Tue",
  WEDNESDAY: "Wed",
  THURSDAY: "Thu",
  FRIDAY: "Fri",
}

function formatTime(value: string): string {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    return "Not listed"
  }

  const [hours, minutes] = value.split(":").map(Number)
  const period = hours >= 12 ? "PM" : "AM"

  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${period}`
}

function formatFare(amountMinor: number): string {
  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    minimumFractionDigits: 2,
  }).format(amountMinor / 100)
}

function offDaysLabel(offDays: TrainOffDay[] | undefined): string {
  if (!offDays || offDays.length === 0) return "Runs every day"

  return `Off: ${offDays.map((day) => weekDayLabels[day]).join(", ")}`
}

export default function TrainCatalogCard({
  train,
}: {
  train: PublicTrainSummary
}) {
  const seatRatio =
    train.capacity > 0
      ? Math.min(
          100,
          Math.max(0, Math.round((train.remainingSeats / train.capacity) * 100)),
        )
      : 0

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-[#D5E1EA] bg-white shadow-[0_18px_40px_-26px_rgba(20,43,69,0.45)] transition duration-200 hover:-translate-y-1 hover:border-[#35C77A]/60 hover:shadow-[0_28px_52px_-26px_rgba(20,43,69,0.5)]">

      {/* Brand accent */}
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,#35C77A_0%,#2CA96B_55%,#142B45_100%)]"
      />

      {/* Train identity */}
      <header className="flex items-start justify-between gap-3 px-4 pt-5 pb-4 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#142B45] text-[#35C77A] shadow-[0_6px_16px_-8px_rgba(20,43,69,0.8)] ring-1 ring-white/10 ring-inset">
            <TrainFront aria-hidden="true" size={21} />
          </span>

          <div className="min-w-0">
            <h3
              title={train.name}
              className="truncate text-base font-bold text-[#142B45]"
            >
              {train.name}
            </h3>

            <p className="mt-0.5 text-xs font-semibold text-[#64748B]">
              Train No. {train.number}
            </p>
          </div>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#BFE8D0] bg-[#EAF8F0] px-2.5 py-1 text-[11px] font-bold tracking-wide text-[#1F7F4C] uppercase">
          <span className="size-1.5 rounded-full bg-[#35C77A]" />
          Active
        </span>
      </header>

      {/* Route and times */}
      <div className="grid flex-1 grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 pb-5 sm:px-5">
        <div className="min-w-0">
          <p className="text-[10px] font-bold tracking-[0.12em] text-[#7B8A99] uppercase">
            Departure
          </p>

          <p className="mt-1.5 text-xl font-extrabold tracking-tight text-[#142B45] sm:text-2xl">
            {formatTime(train.departureTime)}
          </p>

          <p
            title={train.origin}
            className="mt-1 flex items-center gap-1 truncate text-xs font-semibold text-[#3F5568] sm:text-sm"
          >
            <MapPin aria-hidden="true" size={13} className="shrink-0 text-[#35C77A]" />
            {train.origin}
          </p>
        </div>

        <div className="flex w-[70px] shrink-0 flex-col items-center gap-2.5 sm:w-24">
          <span className="inline-flex items-center gap-1 rounded-full border border-[#DCE9E2] bg-[#F3FAF6] px-2.5 py-1 text-[10px] font-bold whitespace-nowrap text-[#1F7F4C]">
            <Clock3 aria-hidden="true" size={12} />
            Direct
          </span>

          <div className="relative flex w-full min-w-14 items-center justify-center">
            <span
              aria-hidden="true"
              className="absolute inset-x-0 top-1/2 border-t-2 border-dashed border-[#BFD5C8]"
            />

            <span className="relative grid size-7 place-items-center rounded-full border border-[#DCE9E2] bg-white text-[#142B45] shadow-sm">
              <TrainFront aria-hidden="true" size={13} />
            </span>
          </div>
        </div>

        <div className="min-w-0 text-right">
          <p className="text-[10px] font-bold tracking-[0.12em] text-[#7B8A99] uppercase">
            Arrival
          </p>

          <p className="mt-1.5 text-xl font-extrabold tracking-tight text-[#142B45] sm:text-2xl">
            {formatTime(train.arrivalTime)}
          </p>

          <p
            title={train.destination}
            className="mt-1 flex items-center justify-end gap-1 truncate text-xs font-semibold text-[#3F5568] sm:text-sm"
          >
            <MapPin aria-hidden="true" size={13} className="shrink-0 text-[#142B45]" />
            {train.destination}
          </p>
        </div>
      </div>

      {/* Schedule and seats */}
      <div className="grid gap-2.5 border-t border-[#EDF2F6] bg-[#F7FAFC] px-4 py-4 sm:grid-cols-2 sm:px-5">
        <div className="rounded-xl border border-[#E3EBF1] bg-white px-3.5 py-2.5">
          <p className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.1em] text-[#7B8A99] uppercase">
            <CalendarDays
              aria-hidden="true"
              size={13}
              className="shrink-0 text-[#208B53]"
            />
            Weekly schedule
          </p>

          <p className="mt-1 text-xs font-semibold text-[#3F5568]">
            {offDaysLabel(train.offDays)}
          </p>
        </div>

        <div className="rounded-xl border border-[#E3EBF1] bg-white px-3.5 py-2.5">
          <p className="flex items-center justify-between gap-2 text-[10px] font-bold tracking-[0.1em] text-[#7B8A99] uppercase">
            <span className="flex items-center gap-1.5">
              <TrainFront
                aria-hidden="true"
                size={13}
                className="shrink-0 text-[#208B53]"
              />
              Seats available
            </span>

            <span className="font-bold tracking-normal text-[#208B53] normal-case">
              {seatRatio}%
            </span>
          </p>

          <p className="mt-1 text-xs font-semibold text-[#3F5568]">
            <span className="text-sm font-extrabold text-[#142B45]">
              {train.remainingSeats}
            </span>{" "}
            of {train.capacity}
          </p>

          <div
            role="progressbar"
            aria-label="Remaining seats"
            aria-valuemin={0}
            aria-valuemax={train.capacity}
            aria-valuenow={train.remainingSeats}
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#E8EEF3]"
          >
            <div
              className="h-full rounded-full bg-[#35C77A]"
              style={{ width: `${seatRatio}%` }}
            />
          </div>
        </div>
      </div>

      {/* Fare and action */}
      <footer className="mt-auto flex flex-col gap-3 border-t border-[#35C77A]/25 bg-[#142B45] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div>
          <p className="text-[10px] font-bold tracking-[0.12em] text-[#A9BDCF] uppercase">
            Full route fare
          </p>

          <p className="mt-0.5 text-2xl font-extrabold tracking-tight text-white">
            {formatFare(train.fare.amountMinor)}
          </p>

          <p className="text-[11px] text-[#A9BDCF]">
            Per ticket · seats are advisory until payment
          </p>
        </div>

        <Link
          href={`/trains/${encodeURIComponent(train.id)}`}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#35C77A] px-5 text-sm font-bold text-[#0B1929] shadow-[0_10px_22px_-12px_rgba(53,199,122,0.9)] transition-colors hover:bg-[#4AD88C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A]"
        >
          View Details
          <ArrowRight
            aria-hidden="true"
            size={15}
            className="transition-transform group-hover:translate-x-1"
          />
        </Link>
      </footer>
    </article>
  )
}
