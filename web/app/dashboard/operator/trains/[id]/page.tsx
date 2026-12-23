"use client"

import { useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import {
  Banknote,
  CalendarClock,
  CalendarDays,
  Clock3,
  LoaderCircle,
  MapPin,
  PencilLine,
  TrainFront,
  UsersRound,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { toast } from "sonner"
import { getMyTrainDetails, TrainApiError } from "@/lib/api/trains"
import type { TrainDetails } from "@/types/train"

function formatDate(value?: string): string {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"

  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Dhaka",
  }).format(date)
}

function formatFare(amountMinor: number, currency: string): string {
  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(amountMinor / 100)
}

interface DetailCardProps {
  title: string
  description?: string
  icon: LucideIcon
  children: ReactNode
  className?: string
}

function DetailCard({
  title,
  description,
  icon: Icon,
  children,
  className = "",
}: DetailCardProps) {
  return (
    <section
      className={`rounded-xl border border-[#2A3A58] bg-[#14213B] p-5 shadow-[0_8px_24px_rgba(2,8,23,0.18)] sm:p-6 ${className}`}
    >
      <header className="mb-5 flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-[#35C77A]/20 bg-[#35C77A]/10 text-[#35C77A]">
          <Icon aria-hidden="true" size={19} />
        </span>
        <div>
          <h2 className="font-semibold text-[#EEF3FC]">{title}</h2>
          {description && (
            <p className="mt-1 text-sm leading-5 text-[#A9B7CF]">
              {description}
            </p>
          )}
        </div>
      </header>
      {children}
    </section>
  )
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-[#344563] py-3 last:border-0 last:pb-0">
      <dt className="text-sm text-[#A9B7CF]">{label}</dt>
      <dd className="text-right text-sm font-medium text-[#EEF3FC]">{value}</dd>
    </div>
  )
}

export default function TrainDetailsPage() {
  const { id } = useParams<{ id: string }>()
  const [loadResult, setLoadResult] = useState<{
    trainId: string
    train?: TrainDetails
    error?: string
    notFound?: boolean
  }>()
  const isLoading = loadResult?.trainId !== id
  const train = loadResult?.trainId === id ? loadResult.train : undefined
  const errorMessage =
    loadResult?.trainId === id ? (loadResult.error ?? "") : ""
  const isNotFound = loadResult?.trainId === id && loadResult.notFound === true

  useEffect(() => {
    const controller = new AbortController()

    getMyTrainDetails(id, controller.signal)
      .then((details) => setLoadResult({ trainId: id, train: details }))
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return

        const notFound = error instanceof TrainApiError && error.status === 404
        const message =
          error instanceof Error
            ? error.message
            : "Could not load this train's details."

        setLoadResult({ trainId: id, error: message, notFound })
        if (!notFound) toast.error(message)
      })

    return () => controller.abort()
  }, [id])

  if (isLoading) {
    return (
      <main className="min-h-[calc(100vh-76px)] w-full bg-[#0B1730] px-4 py-8 text-[#EEF3FC] sm:px-6 sm:py-7 lg:px-8">
        <div
          role="status"
          className="mx-auto flex min-h-56 w-full max-w-6xl items-center justify-center gap-3 rounded-xl border border-[#2A3A58] bg-[#14213B] text-sm text-[#B9C7DD]"
        >
          <LoaderCircle
            aria-hidden="true"
            className="size-5 animate-spin text-[#35C77A] motion-reduce:animate-none"
          />
          Loading train details…
        </div>
      </main>
    )
  }

  if (!train) {
    return (
      <main className="min-h-[calc(100vh-76px)] w-full bg-[#0B1730] px-4 py-8 text-[#EEF3FC] sm:px-6 sm:py-7 lg:px-8">
        <section
          role={isNotFound ? "status" : "alert"}
          className="mx-auto w-full max-w-6xl rounded-xl border border-[#2A3A58] bg-[#14213B] p-6"
        >
          <h1 className="text-xl font-semibold text-[#EEF3FC]">
            {isNotFound
              ? "Train not found"
              : "Train details could not be loaded"}
          </h1>
          <p className="mt-2 text-sm leading-6 text-[#B9C7DD]">
            {errorMessage || "The requested train is unavailable."}
          </p>
          <Link
            href="/dashboard/operator/trains"
            className="mt-5 inline-flex h-10 items-center justify-center rounded-lg bg-[#35C77A] px-4 text-sm font-semibold text-[#0B1730] transition-colors hover:bg-[#58D88F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A]"
          >
            Back to My Trains
          </Link>
        </section>
      </main>
    )
  }

  const routeFare =
    typeof train.fare.amountMinor === "number"
      ? formatFare(train.fare.amountMinor, train.fare.currency)
      : "—"

  return (
    <main className="min-h-[calc(100vh-76px)] w-full bg-[#0B1730] px-4 py-8 text-[#EEF3FC] sm:px-6 sm:py-7 lg:px-8">
      <div className="mx-auto w-full max-w-6xl">
        <header className="mb-7 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 flex items-center gap-2 text-sm font-medium text-[#A9B7CF]">
              <TrainFront aria-hidden="true" size={17} />
              Train {train.number}
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-[#EEF3FC] sm:text-3xl">
              {train.name}
            </h1>
            <p className="mt-2 text-sm leading-6 text-[#A9B7CF]">
              Train details, route, fare, and seat availability.
            </p>
          </div>
          <div className="flex flex-col-reverse gap-3 sm:flex-row">
            <Link
              href="/dashboard/operator/trains"
              className="inline-flex h-10 items-center justify-center rounded-lg border border-[#526582] bg-transparent px-4 text-sm font-medium text-[#DCE6F0] transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A]"
            >
              Back to My Trains
            </Link>
            <Link
              href={`/dashboard/operator/trains/${encodeURIComponent(train.id)}/inventory`}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#35C77A]/50 bg-[#35C77A]/10 px-4 text-sm font-semibold text-[#8AE5B1] transition-colors hover:bg-[#35C77A]/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A]"
            >
              <CalendarDays aria-hidden="true" size={16} />
              Manage Inventory
            </Link>
            <Link
              href={`/dashboard/operator/trains/${encodeURIComponent(train.id)}/edit`}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#35C77A] px-4 text-sm font-semibold text-[#0B1730] transition-colors hover:bg-[#58D88F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A]"
            >
              <PencilLine aria-hidden="true" size={16} />
              Edit Train
            </Link>
          </div>
        </header>

        <div className="grid gap-5 lg:grid-cols-2">
          <DetailCard
            title="Basic Information"
            description="Train identity and record dates."
            icon={TrainFront}
          >
            <dl>
              <DetailRow label="Train name" value={train.name || "—"} />
              <DetailRow label="Train number" value={train.number || "—"} />
              <DetailRow label="Status" value="Not available in train data" />
              <DetailRow label="Created" value={formatDate(train.createdAt)} />
              <DetailRow
                label="Last updated"
                value={formatDate(train.updatedAt)}
              />
            </dl>
          </DetailCard>

          <DetailCard
            title="Route and Schedule"
            description="Stations are shown in the sequence available in the train record."
            icon={MapPin}
          >
            <ol className="space-y-0">
              <li className="relative flex gap-4 pb-6">
                <span className="relative flex w-5 shrink-0 justify-center">
                  <span className="absolute top-5 bottom-0 w-px bg-[#526582]" />
                  <span className="z-10 mt-1 size-3 rounded-full border-2 border-[#35C77A] bg-[#43C97A]" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <p className="font-semibold text-[#EEF3FC]">
                      {train.origin || "—"}
                    </p>
                    <p className="flex items-center gap-1.5 text-sm text-[#B9C7DD]">
                      <Clock3 aria-hidden="true" size={14} />
                      Departure {train.departureTime || "—"}
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-[#93A4C0]">Origin station</p>
                </div>
              </li>
              <li className="flex gap-4">
                <span className="flex w-5 shrink-0 justify-center">
                  <span className="mt-1 size-3 rounded-full border-2 border-[#6C8EB9] bg-[#203250]" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <p className="font-semibold text-[#EEF3FC]">
                      {train.destination || "—"}
                    </p>
                    <p className="flex items-center gap-1.5 text-sm text-[#B9C7DD]">
                      <Clock3 aria-hidden="true" size={14} />
                      Arrival {train.arrivalTime || "—"}
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-[#93A4C0]">
                    Destination station
                  </p>
                </div>
              </li>
            </ol>
            <div className="mt-5 grid gap-3 border-t border-[#344563] pt-4 sm:grid-cols-2">
              <p className="flex items-start gap-2 text-sm text-[#A9B7CF]">
                <MapPin
                  aria-hidden="true"
                  className="mt-0.5 shrink-0"
                  size={16}
                />
                <span>
                  <span className="font-medium text-[#EEF3FC]">
                    Intermediate stations
                  </span>
                  <br />
                  Not recorded in this train model
                </span>
              </p>
              <p className="flex items-start gap-2 text-sm text-[#A9B7CF]">
                <CalendarClock
                  aria-hidden="true"
                  className="mt-0.5 shrink-0"
                  size={16}
                />
                <span>
                  <span className="font-medium text-[#EEF3FC]">
                    Schedule timezone
                  </span>
                  <br />
                  {train.timezone || "—"}
                </span>
              </p>
            </div>
          </DetailCard>

          <DetailCard
            title="Fare"
            description="The current train record stores one fare for its full route."
            icon={Banknote}
          >
            <div className="rounded-lg border border-[#344563] bg-[#0F1B33] p-4">
              <p className="text-xs font-medium text-[#A9B7CF]">
                {train.origin || "—"} to {train.destination || "—"}
              </p>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-[#EEF3FC]">
                {routeFare}
              </p>
              <p className="mt-1 text-sm text-[#A9B7CF]">
                Board at origin station
              </p>
            </div>
          </DetailCard>

          <DetailCard
            title="Capacity and Seats"
            description="Confirmed and available seat counts from the train record."
            icon={UsersRound}
          >
            <dl>
              <DetailRow
                label="Total coaches"
                value={
                  train.coaches && train.coaches.length > 0
                    ? String(train.coaches.length)
                    : "Not configured (legacy train)"
                }
              />
              <DetailRow
                label="Total capacity"
                value={
                  Number.isFinite(train.capacity) ? String(train.capacity) : "—"
                }
              />
              <DetailRow
                label="Confirmed bookings / seats"
                value={
                  typeof train.confirmedCount === "number"
                    ? String(train.confirmedCount)
                    : "—"
                }
              />
              <DetailRow
                label="Available seats"
                value={
                  typeof train.remainingSeats === "number"
                    ? String(train.remainingSeats)
                    : "—"
                }
              />
            </dl>

            {train.coaches && train.coaches.length > 0 ? (
              <div className="mt-5 overflow-x-auto rounded-lg border border-[#344563]">
                <table className="w-full min-w-[16rem] text-left text-sm">
                  <thead className="bg-[#0F1B33] text-xs uppercase tracking-wide text-[#A9B7CF]">
                    <tr>
                      <th scope="col" className="px-4 py-2.5 font-medium">
                        Coach
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-2.5 text-right font-medium"
                      >
                        Seat Capacity
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {train.coaches.map((coach, index) => (
                      <tr
                        key={`${index}-${coach.label}`}
                        className="border-t border-[#344563] text-[#EEF3FC]"
                      >
                        <td className="px-4 py-2.5 font-medium">
                          {coach.label}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {coach.seatCapacity}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-4 rounded-lg border border-[#526582]/60 bg-[#0F1B33] p-3 text-xs leading-5 text-[#A9B7CF]">
                This legacy train has no coach configuration. Total capacity is
                used from the train record; edit the train to add coaches.
              </p>
            )}
          </DetailCard>
        </div>
      </div>
    </main>
  )
}
