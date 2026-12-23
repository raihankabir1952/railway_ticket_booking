"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import {
  ArrowLeft,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  LoaderCircle,
  PencilLine,
  RefreshCw,
  Save,
  TrainFront,
  UsersRound,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  CoachInventoryApiError,
  getTrainCoachInventory,
  updateDateCoachInventory,
} from "@/lib/api/coach-inventory"
import type {
  DateInventorySummary,
  TrainCoachInventory,
} from "@/types/coach-inventory"

const RANGE_DAYS = 7

function getTodayInDhaka(): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date())

  const valueOf = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? ""

  return `${valueOf("year")}-${valueOf("month")}-${valueOf("day")}`
}

function addDays(dateValue: string, days: number): string {
  const [year, month, day] = dateValue.split("-").map(Number)
  const date = new Date(Date.UTC(year, month - 1, day + days))
  return date.toISOString().slice(0, 10)
}

function formatJourneyDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number)
  if (!year || !month || !day) return value

  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)))
}

function formatRangeLabel(from: string, to: string): string {
  const fromDate = formatJourneyDate(from)
  const toDate = formatJourneyDate(to)
  return from === to ? fromDate : `${fromDate} – ${toDate}`
}

type DraftValues = Record<string, Record<string, string>>
type DateErrors = Record<string, string>

function buildDrafts(data: TrainCoachInventory): DraftValues {
  return Object.fromEntries(
    data.days.map((day) => [
      day.journeyDate,
      Object.fromEntries(
        day.coaches.map((coach) => [coach.label, String(coach.capacity)]),
      ),
    ]),
  )
}

function parseCapacityInput(value: string): number | null {
  const trimmed = value.trim()
  if (!/^\d+$/.test(trimmed)) return null

  const parsed = Number(trimmed)
  return Number.isSafeInteger(parsed) ? parsed : null
}

function StatBlock({
  label,
  value,
  tone = "default",
}: {
  label: string
  value: number
  tone?: "default" | "confirmed" | "reserved" | "available"
}) {
  const toneClass =
    tone === "confirmed"
      ? "text-[#8AE5B1]"
      : tone === "reserved"
        ? "text-[#F5C26B]"
        : tone === "available"
          ? "text-[#7ED6F5]"
          : "text-[#EEF3FC]"

  return (
    <div className="rounded-lg border border-[#344563] bg-[#0F1B33] px-3 py-2.5">
      <p className="text-[11px] font-medium tracking-wide text-[#93A4C0] uppercase">
        {label}
      </p>
      <p className={`mt-1 text-lg font-semibold ${toneClass}`}>{value}</p>
    </div>
  )
}

function InventoryDayCard({
  day,
  legacy,
  draft,
  draftError,
  isSaving,
  onDraftChange,
  onResetDefaults,
  onSave,
}: {
  day: DateInventorySummary
  legacy: boolean
  draft: Record<string, string>
  draftError?: string
  isSaving: boolean
  onDraftChange: (label: string, value: string) => void
  onResetDefaults: () => void
  onSave: () => void
}) {
  const isCustomized = day.coaches.some(
    (coach) => coach.capacity !== coach.defaultCapacity,
  )
  const canEdit = !legacy && day.coaches.length > 0

  return (
    <section
      aria-label={`Coach inventory for ${formatJourneyDate(day.journeyDate)}`}
      className="rounded-xl border border-[#2A3A58] bg-[#14213B] p-4 shadow-[0_8px_24px_rgba(2,8,23,0.18)] sm:p-5"
    >
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[#344563] pb-4">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold text-[#EEF3FC]">
            <CalendarDays
              aria-hidden="true"
              size={16}
              className="text-[#35C77A]"
            />
            {formatJourneyDate(day.journeyDate)}
          </p>
          <p className="mt-1 text-xs text-[#93A4C0]">
            Journey date {day.journeyDate}
          </p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-semibold tracking-tight text-[#EEF3FC]">
            {day.totalCapacity}
            <span className="ml-1 text-sm font-medium text-[#A9B7CF]">
              seats total
            </span>
          </p>
          <p className="mt-0.5 text-xs text-[#93A4C0]">
            Default total {day.defaultTotalCapacity}
            {canEdit && isCustomized ? (
              <span className="ml-2 rounded-full bg-[#35C77A]/15 px-2 py-0.5 text-[10px] font-semibold text-[#8AE5B1]">
                Customized
              </span>
            ) : null}
          </p>
        </div>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <StatBlock
          label="Confirmed"
          value={day.confirmedSeats}
          tone="confirmed"
        />
        <StatBlock
          label="Active holds"
          value={day.reservedSeats}
          tone="reserved"
        />
        <StatBlock label="Occupied peak" value={day.occupiedSeats} />
        <StatBlock
          label="Available"
          value={day.availableSeats}
          tone="available"
        />
      </div>
      <p className="mt-2 text-xs leading-5 text-[#93A4C0]">
        Occupied peak is the highest confirmed + active pending-payment hold
        load on any route segment. Reduction cannot go below{" "}
        {day.occupiedSeats} seats.
      </p>

      {canEdit ? (
        <>
          <div className="mt-4 overflow-x-auto rounded-lg border border-[#344563]">
            <table className="w-full min-w-[28rem] text-left text-sm">
              <thead className="bg-[#0F1B33] text-xs tracking-wide text-[#A9B7CF] uppercase">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Coach
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 text-right font-medium"
                  >
                    Default
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 text-right font-medium"
                  >
                    Capacity for this date
                  </th>
                </tr>
              </thead>
              <tbody>
                {day.coaches.map((coach) => {
                  const inputId = `inventory-${day.journeyDate}-${coach.label}`
                  const value = draft[coach.label] ?? String(coach.capacity)

                  return (
                    <tr
                      key={coach.label}
                      className="border-t border-[#344563] text-[#EEF3FC]"
                    >
                      <td className="px-4 py-3 font-semibold">
                        {coach.label}
                      </td>
                      <td className="px-4 py-3 text-right text-[#A9B7CF]">
                        {coach.defaultCapacity}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <label htmlFor={inputId} className="sr-only">
                            {`Capacity for coach ${coach.label} on ${day.journeyDate}`}
                          </label>
                          <input
                            id={inputId}
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={coach.defaultCapacity}
                            step={1}
                            value={value}
                            disabled={isSaving}
                            onChange={(event) =>
                              onDraftChange(coach.label, event.target.value)
                            }
                            className="h-9 w-24 rounded-lg border border-[#526582] bg-[#0F1B33] px-3 text-right text-sm font-medium text-[#EEF3FC] outline-none transition-colors focus:border-[#35C77A] focus:ring-2 focus:ring-[#35C77A]/20 disabled:opacity-60"
                          />
                          <span className="text-xs text-[#93A4C0]">seats</span>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {draftError ? (
            <p
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-lg border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-xs leading-5 text-rose-200"
            >
              <CircleAlert
                aria-hidden="true"
                size={15}
                className="mt-0.5 shrink-0"
              />
              {draftError}
            </p>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={onResetDefaults}
              className="h-9 rounded-lg border-[#526582] bg-transparent px-3 text-sm font-medium text-[#DCE6F0] hover:bg-white/5 hover:text-white"
            >
              <RefreshCw aria-hidden="true" size={14} />
              Use coach defaults
            </Button>
            <Button
              type="button"
              disabled={isSaving}
              onClick={onSave}
              className="h-9 rounded-lg bg-[#35C77A] px-4 text-sm font-semibold text-[#0B1730] hover:bg-[#58D88F]"
            >
              {isSaving ? (
                <LoaderCircle
                  aria-hidden="true"
                  size={15}
                  className="animate-spin motion-reduce:animate-none"
                />
              ) : (
                <Save aria-hidden="true" size={15} />
              )}
              {isSaving
                ? "Saving…"
                : `Save ${formatJourneyDate(day.journeyDate)}`}
            </Button>
          </div>
        </>
      ) : (
        <p className="mt-4 rounded-lg border border-[#526582]/60 bg-[#0F1B33] p-3 text-xs leading-5 text-[#A9B7CF]">
          {legacy
            ? "This legacy train has no coach configuration. Total capacity comes from the train record. Edit the train to add coaches before configuring date-wise inventory."
            : "No coaches are configured on this train."}
        </p>
      )}
    </section>
  )
}

export default function TrainInventoryPage() {
  const { id } = useParams<{ id: string }>()
  const [startDate, setStartDate] = useState<string>(getTodayInDhaka)
  const [reloadToken, setReloadToken] = useState(0)
  const [loadResult, setLoadResult] = useState<{
    loadKey: string
    data?: TrainCoachInventory
    error?: string
    notFound?: boolean
  }>()
  const [drafts, setDrafts] = useState<DraftValues>({})
  const [dateErrors, setDateErrors] = useState<DateErrors>({})
  const [savingDate, setSavingDate] = useState<string | null>(null)

  const loadKey = `${id}|${startDate}|${reloadToken}`
  const isLoading = loadResult?.loadKey !== loadKey
  const data = loadResult?.loadKey === loadKey ? loadResult.data : undefined
  const errorMessage =
    loadResult?.loadKey === loadKey ? (loadResult.error ?? "") : ""
  const isNotFound =
    loadResult?.loadKey === loadKey && loadResult.notFound === true
  const endDate = addDays(startDate, RANGE_DAYS - 1)

  useEffect(() => {
    const controller = new AbortController()
    const requestKey = `${id}|${startDate}|${reloadToken}`
    const to = addDays(startDate, RANGE_DAYS - 1)

    getTrainCoachInventory(id, startDate, to, controller.signal)
      .then((inventory) => {
        setLoadResult({ loadKey: requestKey, data: inventory })
        setDrafts(buildDrafts(inventory))
        setDateErrors({})
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return

        const notFound =
          error instanceof CoachInventoryApiError && error.status === 404
        const message =
          error instanceof Error
            ? error.message
            : "Could not load coach inventory."

        setLoadResult({ loadKey: requestKey, error: message, notFound })
        if (!notFound) toast.error(message)
      })

    return () => controller.abort()
  }, [id, startDate, reloadToken])

  const updateDraftValue = (
    journeyDate: string,
    label: string,
    value: string,
  ) => {
    setDrafts((previous) => ({
      ...previous,
      [journeyDate]: {
        ...(previous[journeyDate] ?? {}),
        [label]: value,
      },
    }))
    setDateErrors((previous) => {
      if (!previous[journeyDate]) return previous
      const next = { ...previous }
      delete next[journeyDate]
      return next
    })
  }

  const resetDayToDefaults = (day: DateInventorySummary) => {
    setDrafts((previous) => ({
      ...previous,
      [day.journeyDate]: Object.fromEntries(
        day.coaches.map((coach) => [coach.label, String(coach.defaultCapacity)]),
      ),
    }))
    setDateErrors((previous) => {
      if (!previous[day.journeyDate]) return previous
      const next = { ...previous }
      delete next[day.journeyDate]
      return next
    })
  }

  const saveDay = async (day: DateInventorySummary) => {
    if (!data || savingDate) return

    const dayDraft = drafts[day.journeyDate] ?? {}
    const updates: { label: string; capacity: number }[] = []
    let validationMessage: string | undefined

    for (const coach of day.coaches) {
      const rawValue = dayDraft[coach.label] ?? String(coach.capacity)
      const capacity = parseCapacityInput(rawValue)

      if (capacity === null) {
        validationMessage = `Coach ${coach.label} capacity must be a whole number.`
        break
      }
      if (capacity > coach.defaultCapacity) {
        validationMessage = `Coach ${coach.label} capacity cannot exceed its default capacity of ${coach.defaultCapacity}.`
        break
      }

      updates.push({ label: coach.label, capacity })
    }

    if (!validationMessage) {
      const total = updates.reduce(
        (sum, update) => sum + update.capacity,
        0,
      )
      if (total < day.occupiedSeats) {
        validationMessage = `Total capacity cannot be reduced below ${day.occupiedSeats} confirmed or actively reserved seats.`
      }
    }

    if (validationMessage) {
      setDateErrors((previous) => ({
        ...previous,
        [day.journeyDate]: validationMessage,
      }))
      return
    }

    setSavingDate(day.journeyDate)
    setDateErrors((previous) => {
      if (!previous[day.journeyDate]) return previous
      const next = { ...previous }
      delete next[day.journeyDate]
      return next
    })

    try {
      const summary = await updateDateCoachInventory(
        id,
        day.journeyDate,
        updates,
      )

      setLoadResult((previous) => {
        if (!previous || previous.loadKey !== loadKey || !previous.data) {
          return previous
        }
        return {
          ...previous,
          data: {
            ...previous.data,
            days: previous.data.days.map((item) =>
              item.journeyDate === summary.journeyDate ? summary : item,
            ),
          },
        }
      })
      setDrafts((previous) => ({
        ...previous,
        [summary.journeyDate]: Object.fromEntries(
          summary.coaches.map((coach) => [
            coach.label,
            String(coach.capacity),
          ]),
        ),
      }))
      toast.success(
        `Coach inventory updated for ${formatJourneyDate(summary.journeyDate)}.`,
      )
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Could not update coach inventory."
      setDateErrors((previous) => ({
        ...previous,
        [day.journeyDate]: message,
      }))
      toast.error(message)
    } finally {
      setSavingDate(null)
    }
  }

  const shiftRange = (days: number) => {
    setStartDate((previous) => addDays(previous, days))
  }

  return (
    <main className="min-h-[calc(100vh-76px)] w-full bg-[#0B1730] px-4 py-8 text-[#EEF3FC] sm:px-6 sm:py-7 lg:px-8">
      <div className="mx-auto w-full max-w-6xl">
        <header className="mb-6 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 flex items-center gap-2 text-sm font-medium text-[#A9B7CF]">
              <TrainFront aria-hidden="true" size={17} />
              {data
                ? `Train ${data.train.number} · ${data.train.name}`
                : "Coach inventory"}
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-[#EEF3FC] sm:text-3xl">
              Date-wise Coach Inventory
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#A9B7CF]">
              Set available seats for each coach and journey date. Each date
              uses its own inventory and defaults to the coach configuration
              when unchanged.
            </p>
          </div>
          <div className="flex flex-col-reverse gap-3 sm:flex-row">
            <Link
              href={`/dashboard/operator/trains/${encodeURIComponent(id)}`}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#526582] bg-transparent px-4 text-sm font-medium text-[#DCE6F0] transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A]"
            >
              <ArrowLeft aria-hidden="true" size={16} />
              Back to Train
            </Link>
            <Link
              href={`/dashboard/operator/trains/${encodeURIComponent(id)}/edit`}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#35C77A]/50 bg-[#35C77A]/10 px-4 text-sm font-semibold text-[#8AE5B1] transition-colors hover:bg-[#35C77A]/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A]"
            >
              <PencilLine aria-hidden="true" size={16} />
              Edit Coaches
            </Link>
          </div>
        </header>

        <section className="mb-5 rounded-xl border border-[#2A3A58] bg-[#14213B] p-4 shadow-[0_8px_24px_rgba(2,8,23,0.18)] sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <label
                htmlFor="inventory-start-date"
                className="mb-1.5 block text-xs font-medium text-[#A9B7CF]"
              >
                Start date (7-day view)
              </label>
              <input
                id="inventory-start-date"
                type="date"
                value={startDate}
                onChange={(event) => {
                  if (event.target.value) setStartDate(event.target.value)
                }}
                className="h-10 rounded-lg border border-[#526582] bg-[#0F1B33] px-3 text-sm font-medium text-[#EEF3FC] outline-none transition-colors focus:border-[#35C77A] focus:ring-2 focus:ring-[#35C77A]/20"
              />
              <p className="mt-1.5 text-xs text-[#93A4C0]">
                Showing {formatRangeLabel(startDate, endDate)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => shiftRange(-RANGE_DAYS)}
                className="h-10 rounded-lg border-[#526582] bg-transparent px-3 text-sm font-medium text-[#DCE6F0] hover:bg-white/5 hover:text-white"
              >
                <ChevronLeft aria-hidden="true" size={16} />
                Previous 7 days
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setStartDate(getTodayInDhaka())}
                className="h-10 rounded-lg border-[#526582] bg-transparent px-3 text-sm font-medium text-[#DCE6F0] hover:bg-white/5 hover:text-white"
              >
                Today
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => shiftRange(RANGE_DAYS)}
                className="h-10 rounded-lg border-[#526582] bg-transparent px-3 text-sm font-medium text-[#DCE6F0] hover:bg-white/5 hover:text-white"
              >
                Next 7 days
                <ChevronRight aria-hidden="true" size={16} />
              </Button>
            </div>
          </div>
        </section>

        {isLoading ? (
          <div
            role="status"
            className="flex min-h-56 w-full items-center justify-center gap-3 rounded-xl border border-[#2A3A58] bg-[#14213B] text-sm text-[#B9C7DD]"
          >
            <LoaderCircle
              aria-hidden="true"
              className="size-5 animate-spin text-[#35C77A] motion-reduce:animate-none"
            />
            Loading coach inventory…
          </div>
        ) : !data ? (
          <section
            role={isNotFound ? "status" : "alert"}
            className="rounded-xl border border-[#2A3A58] bg-[#14213B] p-6"
          >
            <h2 className="text-xl font-semibold text-[#EEF3FC]">
              {isNotFound
                ? "Train not found"
                : "Coach inventory could not be loaded"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#B9C7DD]">
              {errorMessage || "The requested train is unavailable."}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/dashboard/operator/trains"
                className="inline-flex h-10 items-center justify-center rounded-lg bg-[#35C77A] px-4 text-sm font-semibold text-[#0B1730] transition-colors hover:bg-[#58D88F]"
              >
                Back to My Trains
              </Link>
              {!isNotFound ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setReloadToken((value) => value + 1)}
                  className="h-10 rounded-lg border-[#526582] bg-transparent px-4 text-sm font-medium text-[#DCE6F0] hover:bg-white/5 hover:text-white"
                >
                  <RefreshCw aria-hidden="true" size={15} />
                  Try again
                </Button>
              ) : null}
            </div>
          </section>
        ) : (
          <>
            {data.legacy ? (
              <section
                role="status"
                className="mb-5 flex items-start gap-3 rounded-xl border border-[#F5C26B]/30 bg-[#F5C26B]/10 p-4 text-sm leading-6 text-[#F6D79E]"
              >
                <CircleAlert
                  aria-hidden="true"
                  size={18}
                  className="mt-0.5 shrink-0"
                />
                <div>
                  <p className="font-semibold text-[#F8E3BA]">
                    Legacy train without coach configuration
                  </p>
                  <p className="mt-1 text-[#E7D2AA]">
                    This train uses its single train-level capacity. Date-wise
                    coach inventory is available after coaches are added on the
                    train edit page.
                  </p>
                  <Link
                    href={`/dashboard/operator/trains/${encodeURIComponent(id)}/edit`}
                    className="mt-3 inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-[#F5C26B] px-3 text-sm font-semibold text-[#0B1730] transition-colors hover:bg-[#FFD98A]"
                  >
                    <PencilLine aria-hidden="true" size={15} />
                    Add coaches to train
                  </Link>
                </div>
              </section>
            ) : (
              <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-[#2A3A58] bg-[#14213B] px-4 py-3 text-sm text-[#A9B7CF]">
                <span className="flex items-center gap-2 font-medium text-[#EEF3FC]">
                  <UsersRound
                    aria-hidden="true"
                    size={17}
                    className="text-[#35C77A]"
                  />
                  {data.train.coaches.length}{" "}
                  {data.train.coaches.length === 1 ? "coach" : "coaches"}
                </span>
                <span>
                  Default train total:{" "}
                  <strong className="font-semibold text-[#EEF3FC]">
                    {data.train.capacity} seats
                  </strong>
                </span>
                <span className="text-xs text-[#93A4C0]">
                  Each coach capacity must stay between 0 and its default.
                </span>
              </div>
            )}

            <div className="grid gap-5 xl:grid-cols-2">
              {data.days.map((day) => (
                <InventoryDayCard
                  key={day.journeyDate}
                  day={day}
                  legacy={data.legacy}
                  draft={drafts[day.journeyDate] ?? {}}
                  draftError={dateErrors[day.journeyDate]}
                  isSaving={savingDate === day.journeyDate}
                  onDraftChange={(label, value) =>
                    updateDraftValue(day.journeyDate, label, value)
                  }
                  onResetDefaults={() => resetDayToDefaults(day)}
                  onSave={() => {
                    void saveDay(day)
                  }}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  )
}
