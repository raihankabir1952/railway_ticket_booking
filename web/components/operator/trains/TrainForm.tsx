
"use client"

import {
  useEffect,
  useState,
  type FormEvent,
  type InputHTMLAttributes,
  type ReactNode,
} from "react"
import Link from "next/link"
import {
  Banknote,
  CalendarDays,
  Check,
  Clock3,
  LoaderCircle,
  Plus,
  Trash2,
  TrainFront,
  UsersRound,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { getTrainSearchStations } from "@/lib/api/stations"
import type { TrainSearchStation } from "@/types/station"
import type { TrainOffDay, TrainWriteInput } from "@/types/train"
import { toast } from "sonner"

export interface TrainCoachFormValue {
  label: string
  seatCapacity: string
}

export interface TrainFormValues {
  name: string
  number: string
  origin: string
  destination: string
  departureTime: string
  arrivalTime: string
  fare: string
  coaches: TrainCoachFormValue[]
  offDays?: TrainOffDay[]
}

type TrainFormFieldName = Exclude<
  keyof TrainFormValues,
  "offDays" | "coaches"
>

interface TrainFormProps {
  mode: "create" | "edit"
  initialValues?: TrainFormValues
  cancelHref?: string
  legacyCapacityNotice?: boolean
  onSubmit: (input: TrainWriteInput) => Promise<void>
  onSuccess?: () => void
}

interface CoachRowErrors {
  label?: string
  seatCapacity?: string
}

type TrainFormErrors = Partial<
  Record<TrainFormFieldName, string>
> & {
  coaches?: string
  coachRows?: CoachRowErrors[]
}

const emptyValues: TrainFormValues = {
  name: "",
  number: "",
  origin: "",
  destination: "",
  departureTime: "",
  arrivalTime: "",
  fare: "",
  coaches: [{ label: "A", seatCapacity: "" }],
  offDays: [],
}

const weekDays: {
  label: string
  value: TrainOffDay
}[] = [
  { label: "Saturday", value: "SATURDAY" },
  { label: "Sunday", value: "SUNDAY" },
  { label: "Monday", value: "MONDAY" },
  { label: "Tuesday", value: "TUESDAY" },
  { label: "Wednesday", value: "WEDNESDAY" },
  { label: "Thursday", value: "THURSDAY" },
  { label: "Friday", value: "FRIDAY" },
]

function getFareAmountMinor(fare: string): number | null {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(fare.trim())

  if (!match) return null

  const wholeAmount = Number(match[1])
  const fractionalAmount = Number(
    (match[2] ?? "").padEnd(2, "0"),
  )

  const amountMinor = wholeAmount * 100 + fractionalAmount

  return Number.isSafeInteger(amountMinor)
    ? amountMinor
    : null
}

function getCoachSeatCapacity(value: string): number | null {
  const trimmed = value.trim()

  if (!/^\d+$/.test(trimmed)) return null

  const capacity = Number(trimmed)
  return Number.isSafeInteger(capacity) && capacity > 0 ? capacity : null
}

function getTotalSeatCapacity(coaches: TrainCoachFormValue[]): number {
  const total = coaches.reduce((sum, coach) => {
    const capacity = getCoachSeatCapacity(coach.seatCapacity)
    return capacity === null ? sum : sum + capacity
  }, 0)

  return Number.isSafeInteger(total) ? total : 0
}

function nextCoachLabel(coaches: TrainCoachFormValue[]): string {
  const usedLabels = new Set(
    coaches
      .map((coach) => coach.label.trim().toLocaleUpperCase())
      .filter(Boolean),
  )

  let index = 0
  while (true) {
    let label = ""
    let value = index

    do {
      label = String.fromCharCode(65 + (value % 26)) + label
      value = Math.floor(value / 26) - 1
    } while (value >= 0)

    if (!usedLabels.has(label)) return label
    index += 1
  }
}

function validateTrain(
  values: TrainFormValues,
): TrainFormErrors {
  const errors: TrainFormErrors = {}

  if (!values.name.trim()) {
    errors.name = "Train name is required."
  }

  if (!values.number.trim()) {
    errors.number = "Train number is required."
  }

  if (!values.origin.trim()) {
    errors.origin = "Origin station is required."
  }

  if (!values.destination.trim()) {
    errors.destination = "Destination station is required."
  }

  if (!values.departureTime) {
    errors.departureTime = "Departure time is required."
  }

  if (!values.arrivalTime) {
    errors.arrivalTime = "Arrival time is required."
  }

  const amountMinor = getFareAmountMinor(values.fare)

  if (!values.fare.trim()) {
    errors.fare = "Ticket fare is required."
  } else if (amountMinor === null || amountMinor <= 0) {
    errors.fare = "Enter a ticket fare greater than 0."
  }

  if (values.coaches.length === 0) {
    errors.coaches = "At least one coach is required."
  } else {
    const coachRows: CoachRowErrors[] = values.coaches.map(() => ({}))
    const seenLabels = new Map<string, number>()
    const duplicateRows = new Set<number>()

    values.coaches.forEach((coach, index) => {
      const label = coach.label.trim()

      if (!label) {
        coachRows[index]!.label = "Coach label is required."
      } else {
        const normalizedLabel = label.toLocaleUpperCase()
        const firstIndex = seenLabels.get(normalizedLabel)

        if (firstIndex !== undefined) {
          duplicateRows.add(firstIndex)
          duplicateRows.add(index)
        } else {
          seenLabels.set(normalizedLabel, index)
        }
      }

      if (!coach.seatCapacity.trim()) {
        coachRows[index]!.seatCapacity = "Seat capacity is required."
      } else if (getCoachSeatCapacity(coach.seatCapacity) === null) {
        coachRows[index]!.seatCapacity =
          "Seat capacity must be a positive whole number."
      }
    })

    for (const index of duplicateRows) {
      coachRows[index]!.label = "Coach labels must be unique."
    }

    if (coachRows.some((row) => row.label || row.seatCapacity)) {
      errors.coachRows = coachRows
    }
  }

  if (
    values.origin.trim() &&
    values.destination.trim() &&
    values.origin.trim().toLowerCase() ===
      values.destination.trim().toLowerCase()
  ) {
    errors.destination =
      "Origin and destination must be different."
  }

  return errors
}

interface TrainFormFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "id" | "name"
> {
  id: TrainFormFieldName
  label: string
  error?: string
  prefix?: string
}

function TrainFormField({
  id,
  label,
  error,
  prefix,
  className,
  ...inputProps
}: TrainFormFieldProps) {
  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className="mb-2 block text-sm font-semibold text-[#E8EEF8]"
      >
        {label}{" "}
        <span aria-hidden="true" className="text-rose-600">
          *
        </span>
      </label>

      <div className="flex">
        {prefix && (
          <span className="inline-flex h-11 shrink-0 items-center rounded-l-lg border border-r-0 border-[#344563] bg-[#203250] px-3 text-sm font-medium text-[#B9C7DD]">
            {prefix}
          </span>
        )}

        <input
          id={id}
          name={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`h-11 w-full min-w-0 rounded-lg border border-[#344563] bg-[#0F1B33] px-3 text-sm text-[#EEF3FC] shadow-sm transition outline-none placeholder:text-[#93A4C0] focus:border-[#35C77A] focus:ring-4 focus:ring-[#35C77A]/15 aria-invalid:border-rose-400 aria-invalid:focus:ring-rose-500/15 ${
            prefix ? "rounded-l-none" : ""
          } ${className ?? ""}`}
          {...inputProps}
        />
      </div>

      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-1.5 text-sm text-rose-300"
        >
          {error}
        </p>
      )}
    </div>
  )
}

interface TrainStationSelectProps {
  id: "origin" | "destination"
  label: string
  value: string
  stations: TrainSearchStation[]
  error?: string
  isLoading: boolean
  onChange: (value: string) => void
}

function TrainStationSelect({
  id,
  label,
  value,
  stations,
  error,
  isLoading,
  onChange,
}: TrainStationSelectProps) {
  const availableStations = value &&
    !stations.some(
      (station) =>
        station.name.toLowerCase() === value.toLowerCase(),
    )
    ? [{ name: value }, ...stations]
    : stations

  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className="mb-2 block text-sm font-semibold text-[#E8EEF8]"
      >
        {label}{" "}
        <span aria-hidden="true" className="text-rose-600">
          *
        </span>
      </label>

      <select
        id={id}
        name={id}
        value={value}
        disabled={isLoading || availableStations.length === 0}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 w-full min-w-0 rounded-lg border border-[#344563] bg-[#0F1B33] px-3 text-sm text-[#EEF3FC] shadow-sm outline-none transition focus:border-[#35C77A] focus:ring-4 focus:ring-[#35C77A]/15 disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-rose-400"
      >
        <option value="" className="bg-[#14213B] text-[#A9B7CF]">
          {isLoading
            ? "Loading stations..."
            : availableStations.length === 0
              ? "No stations available"
              : "Select a station"}
        </option>

        {availableStations.map((station) => (
          <option
            key={`${station.name}-${station.code ?? ""}`}
            value={station.name}
            className="bg-[#14213B] text-[#EEF3FC]"
          >
            {station.name}
            {station.code ? ` (${station.code})` : ""}
          </option>
        ))}
      </select>

      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-1.5 text-sm text-rose-300"
        >
          {error}
        </p>
      )}
    </div>
  )
}

interface FormSectionProps {
  title: string
  description: string
  icon: LucideIcon
  children: ReactNode
}

function FormSection({
  title,
  description,
  icon: Icon,
  children,
}: FormSectionProps) {
  return (
    <section className="rounded-xl border border-[#2A3A58] bg-[#14213B] p-5 shadow-[0_8px_24px_rgba(2,8,23,0.18)] sm:p-6">
      <header className="mb-6 flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-[#35C77A]/20 bg-[#35C77A]/10 text-[#35C77A]">
          <Icon aria-hidden="true" size={19} />
        </span>

        <div>
          <h2 className="font-semibold text-[#EEF3FC]">
            {title}
          </h2>
          <p className="mt-1 text-sm leading-5 text-[#A9B7CF]">
            {description}
          </p>
        </div>
      </header>

      <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
        {children}
      </div>
    </section>
  )
}

export default function TrainForm({
  mode,
  initialValues = emptyValues,
  cancelHref = "/dashboard/operator",
  legacyCapacityNotice = false,
  onSubmit,
  onSuccess,
}: TrainFormProps) {
  const [values, setValues] = useState<TrainFormValues>({
    ...initialValues,
    coaches:
      initialValues.coaches.length > 0
        ? initialValues.coaches
        : [{ label: "A", seatCapacity: "" }],
    offDays: initialValues.offDays ?? [],
  })

  const [stations, setStations] = useState<TrainSearchStation[]>([])
  const [isLoadingStations, setIsLoadingStations] = useState(true)
  const [stationLoadError, setStationLoadError] = useState("")

  const [hasAttemptedSubmit, setHasAttemptedSubmit] =
    useState(false)

  const [submitMessage, setSubmitMessage] = useState("")
  const [isSubmitError, setIsSubmitError] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const errors = hasAttemptedSubmit
    ? validateTrain(values)
    : {}

  const isEditing = mode === "edit"
  const selectedOffDays = values.offDays ?? []

  useEffect(() => {
    const controller = new AbortController()

    getTrainSearchStations(controller.signal)
      .then((data) => {
        setStations(data)
        setStationLoadError("")
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return

        setStationLoadError(
          error instanceof Error
            ? error.message
            : "Could not load stations.",
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingStations(false)
        }
      })

    return () => controller.abort()
  }, [])

  function updateField(
    field: TrainFormFieldName,
    value: string,
  ) {
    setValues((currentValues) => ({
      ...currentValues,
      [field]: value,
    }))

    setSubmitMessage("")
    setIsSubmitError(false)
  }

  function clearSubmitStatus() {
    setSubmitMessage("")
    setIsSubmitError(false)
  }

  function updateCoach(
    index: number,
    field: keyof TrainCoachFormValue,
    value: string,
  ) {
    setValues((currentValues) => ({
      ...currentValues,
      coaches: currentValues.coaches.map((coach, coachIndex) =>
        coachIndex === index ? { ...coach, [field]: value } : coach,
      ),
    }))

    clearSubmitStatus()
  }

  function addCoach() {
    setValues((currentValues) => ({
      ...currentValues,
      coaches: [
        ...currentValues.coaches,
        {
          label: nextCoachLabel(currentValues.coaches),
          seatCapacity: "",
        },
      ],
    }))

    clearSubmitStatus()
  }

  function removeCoach(index: number) {
    setValues((currentValues) => {
      if (currentValues.coaches.length <= 1) return currentValues

      return {
        ...currentValues,
        coaches: currentValues.coaches.filter(
          (_, coachIndex) => coachIndex !== index,
        ),
      }
    })

    clearSubmitStatus()
  }

  function toggleOffDay(day: TrainOffDay) {
    setValues((currentValues) => {
      const currentOffDays = currentValues.offDays ?? []

      const updatedOffDays = currentOffDays.includes(day)
        ? currentOffDays.filter((item) => item !== day)
        : [...currentOffDays, day]

      return {
        ...currentValues,
        offDays: updatedOffDays,
      }
    })

    setSubmitMessage("")
    setIsSubmitError(false)
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (isSubmitting) return

    setHasAttemptedSubmit(true)
    setSubmitMessage("")

    if (Object.keys(validateTrain(values)).length > 0) {
      return
    }

    if (isLoadingStations || stationLoadError || stations.length === 0) {
      toast.error("Please make sure stations are loaded before continuing.")
      return
    }

    const amountMinor = getFareAmountMinor(values.fare)

    if (amountMinor === null || amountMinor <= 0) {
      return
    }

    setIsSubmitting(true)

    try {
      await onSubmit({
        name: values.name.trim(),
        number: values.number.trim(),
        origin: values.origin.trim(),
        destination: values.destination.trim(),
        departureTime: values.departureTime,
        arrivalTime: values.arrivalTime,
        coaches: values.coaches.map((coach) => ({
          label: coach.label.trim(),
          seatCapacity: Number(coach.seatCapacity.trim()),
        })),
        fare: {
          amountMinor,
          currency: "BDT",
        },
        offDays: values.offDays ?? [],
      })

      const message = isEditing
        ? "Train updated successfully."
        : "Train created successfully."

      setSubmitMessage(message)
      toast.success(message)
      onSuccess?.()
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : `Could not ${isEditing ? "update" : "create"} the train.`

      setSubmitMessage(message)
      setIsSubmitError(true)
      toast.error(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="min-h-[calc(100vh-76px)] w-full bg-[#0B1730] px-4 py-8 text-[#EEF3FC] sm:px-6 sm:py-7 lg:px-8">
      <div className="mx-auto w-full max-w-5xl">
        <header className="mb-7">
          <h1 className="text-2xl font-semibold tracking-tight text-[#EEF3FC] sm:text-3xl">
            {isEditing ? "Edit Train" : "Add New Train"}
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#A9B7CF]">
            {isEditing
              ? "Update the train, route, schedule, fare, and coach configuration."
              : "Enter the train, route, schedule, fare, and coach details. Required fields are marked with an asterisk."}
          </p>
        </header>

        <form
          noValidate
          onSubmit={handleSubmit}
          className="space-y-5"
        >
          <FormSection
            title="Train Information"
            description="Set the train name, number, and route."
            icon={TrainFront}
          >
            <TrainFormField
              id="name"
              label="Train Name"
              placeholder="Enter train name"
              autoComplete="off"
              required
              value={values.name}
              error={errors.name}
              onChange={(event) =>
                updateField("name", event.target.value)
              }
            />

            <TrainFormField
              id="number"
              label="Train Number"
              placeholder="Enter train number"
              autoComplete="off"
              required
              value={values.number}
              error={errors.number}
              onChange={(event) =>
                updateField("number", event.target.value)
              }
            />

            <TrainStationSelect
              id="origin"
              label="Origin Station"
              value={values.origin}
              stations={stations}
              error={errors.origin}
              isLoading={isLoadingStations}
              onChange={(value) => updateField("origin", value)}
            />

            <TrainStationSelect
              id="destination"
              label="Destination Station"
              value={values.destination}
              stations={stations}
              error={errors.destination}
              isLoading={isLoadingStations}
              onChange={(value) =>
                updateField("destination", value)
              }
            />

            {stationLoadError && (
              <div
                role="alert"
                className="sm:col-span-2 rounded-lg border border-rose-400/30 bg-rose-950/30 p-3 text-sm text-rose-200"
              >
                Could not load stations: {stationLoadError}
              </div>
            )}

            {!isLoadingStations &&
              !stationLoadError &&
              stations.length === 0 && (
                <p className="sm:col-span-2 rounded-lg border border-amber-400/30 bg-amber-950/20 p-3 text-sm text-amber-200">
                  No active stations found. Please contact the
                  administrator to add stations before creating a train.
                </p>
              )}
          </FormSection>

          <FormSection
            title="Schedule Information"
            description="Use local time for the train schedule."
            icon={Clock3}
          >
            <TrainFormField
              id="departureTime"
              label="Departure Time"
              type="time"
              required
              value={values.departureTime}
              error={errors.departureTime}
              onChange={(event) =>
                updateField("departureTime", event.target.value)
              }
            />

            <TrainFormField
              id="arrivalTime"
              label="Arrival Time"
              type="time"
              required
              value={values.arrivalTime}
              error={errors.arrivalTime}
              onChange={(event) =>
                updateField("arrivalTime", event.target.value)
              }
            />
          </FormSection>

          <FormSection
            title="Operating Days"
            description="Select the days when this train will not operate."
            icon={CalendarDays}
          >
            <div className="sm:col-span-2">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {weekDays.map((day) => {
                  const isSelected = selectedOffDays.includes(day.value)

                  return (
                    <button
                      key={day.value}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => toggleOffDay(day.value)}
                      className={`flex min-h-12 items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A] ${
                        isSelected
                          ? "border-[#35C77A] bg-[#35C77A]/10 text-[#8AE5B1] shadow-[0_0_14px_rgba(53,199,122,0.08)]"
                          : "border-[#344563] bg-[#0F1B33] text-[#B9C7DD] hover:border-[#60728F] hover:bg-[#203250]"
                      }`}
                    >
                      <span>{day.label}</span>

                      <span
                        className={`grid size-5 shrink-0 place-items-center rounded-md border transition-colors ${
                          isSelected
                            ? "border-[#35C77A] bg-[#35C77A] text-[#0B1730]"
                            : "border-[#526582] bg-transparent"
                        }`}
                      >
                        {isSelected && (
                          <Check size={13} strokeWidth={3} />
                        )}
                      </span>
                    </button>
                  )
                })}
              </div>

              <div
                className={`mt-4 flex items-start gap-3 rounded-lg border p-3 ${
                  selectedOffDays.length === 0
                    ? "border-[#35C77A]/30 bg-[#35C77A]/10"
                    : "border-[#526582]/60 bg-[#0F1B33]"
                }`}
              >
                <span
                  className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg ${
                    selectedOffDays.length === 0
                      ? "bg-[#35C77A]/15 text-[#35C77A]"
                      : "bg-[#526582]/20 text-[#A9B7CF]"
                  }`}
                >
                  <CalendarDays size={17} />
                </span>

                <div className="min-w-0">
                  <p
                    className={`text-sm font-semibold ${
                      selectedOffDays.length === 0
                        ? "text-[#8AE5B1]"
                        : "text-[#EEF3FC]"
                    }`}
                  >
                    {selectedOffDays.length === 0
                      ? "Runs Every Day"
                      : `${selectedOffDays.length} Off ${
                          selectedOffDays.length === 1 ? "Day" : "Days"
                        } Selected`}
                  </p>

                  <p className="mt-1 text-xs leading-5 text-[#A9B7CF]">
                    {selectedOffDays.length === 0
                      ? "No off days selected. This train will operate every day."
                      : "Selected days are weekly off days. The train will not operate on these days."}
                  </p>
                </div>
              </div>
            </div>
          </FormSection>

          <FormSection
            title="Fare"
            description="Set the ticket price for this train."
            icon={Banknote}
          >
            <TrainFormField
              id="fare"
              label="Ticket Fare"
              type="number"
              min="0.01"
              step="0.01"
              inputMode="decimal"
              prefix="BDT"
              placeholder="0.00"
              required
              value={values.fare}
              error={errors.fare}
              onChange={(event) =>
                updateField("fare", event.target.value)
              }
            />
          </FormSection>

          <FormSection
            title="Coach Configuration"
            description="Add coaches and set the seat capacity for each coach. Total capacity is calculated automatically."
            icon={UsersRound}
          >
            <div className="sm:col-span-2">
              {legacyCapacityNotice && (
                <div className="mb-4 rounded-lg border border-amber-400/30 bg-amber-950/20 p-3 text-sm leading-5 text-amber-200">
                  This legacy train has no coach configuration. Its
                  existing seat capacity has been pre-filled as Coach A.
                  Add or adjust coaches and save to configure them.
                </div>
              )}

              {errors.coaches && (
                <p
                  role="alert"
                  className="mb-4 rounded-lg border border-rose-400/30 bg-rose-950/30 p-3 text-sm text-rose-200"
                >
                  {errors.coaches}
                </p>
              )}

              <div className="space-y-3">
                {values.coaches.map((coach, index) => {
                  const rowErrors = errors.coachRows?.[index]

                  return (
                    <div
                      key={index}
                      className="grid gap-3 rounded-lg border border-[#344563] bg-[#0F1B33] p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-start"
                    >
                      <div className="min-w-0">
                        <label
                          htmlFor={`coach-label-${index}`}
                          className="mb-2 block text-sm font-semibold text-[#E8EEF8]"
                        >
                          Coach Label
                        </label>
                        <input
                          id={`coach-label-${index}`}
                          name={`coach-label-${index}`}
                          value={coach.label}
                          autoComplete="off"
                          placeholder="e.g. A"
                          aria-label={`Coach ${index + 1} label`}
                          aria-invalid={Boolean(rowErrors?.label)}
                          aria-describedby={
                            rowErrors?.label
                              ? `coach-label-${index}-error`
                              : undefined
                          }
                          onChange={(event) =>
                            updateCoach(index, "label", event.target.value)
                          }
                          className="h-11 w-full min-w-0 rounded-lg border border-[#344563] bg-[#0B1730] px-3 text-sm text-[#EEF3FC] shadow-sm outline-none transition placeholder:text-[#93A4C0] focus:border-[#35C77A] focus:ring-4 focus:ring-[#35C77A]/15 aria-invalid:border-rose-400 aria-invalid:focus:ring-rose-500/15"
                        />
                        {rowErrors?.label && (
                          <p
                            id={`coach-label-${index}-error`}
                            role="alert"
                            className="mt-1.5 text-sm text-rose-300"
                          >
                            {rowErrors.label}
                          </p>
                        )}
                      </div>

                      <div className="min-w-0">
                        <label
                          htmlFor={`coach-seat-capacity-${index}`}
                          className="mb-2 block text-sm font-semibold text-[#E8EEF8]"
                        >
                          Seat Capacity
                        </label>
                        <input
                          id={`coach-seat-capacity-${index}`}
                          name={`coach-seat-capacity-${index}`}
                          type="number"
                          min="1"
                          step="1"
                          inputMode="numeric"
                          value={coach.seatCapacity}
                          placeholder="e.g. 40"
                          aria-label={`Coach ${index + 1} seat capacity`}
                          aria-invalid={Boolean(rowErrors?.seatCapacity)}
                          aria-describedby={
                            rowErrors?.seatCapacity
                              ? `coach-seat-capacity-${index}-error`
                              : undefined
                          }
                          onChange={(event) =>
                            updateCoach(
                              index,
                              "seatCapacity",
                              event.target.value,
                            )
                          }
                          className="h-11 w-full min-w-0 rounded-lg border border-[#344563] bg-[#0B1730] px-3 text-sm text-[#EEF3FC] shadow-sm outline-none transition placeholder:text-[#93A4C0] focus:border-[#35C77A] focus:ring-4 focus:ring-[#35C77A]/15 aria-invalid:border-rose-400 aria-invalid:focus:ring-rose-500/15"
                        />
                        {rowErrors?.seatCapacity && (
                          <p
                            id={`coach-seat-capacity-${index}-error`}
                            role="alert"
                            className="mt-1.5 text-sm text-rose-300"
                          >
                            {rowErrors.seatCapacity}
                          </p>
                        )}
                      </div>

                      <div className="sm:pt-7">
                        <Button
                          type="button"
                          variant="outline"
                          disabled={values.coaches.length <= 1}
                          title={
                            values.coaches.length <= 1
                              ? "At least one coach is required."
                              : `Remove coach ${coach.label || index + 1}`
                          }
                          aria-label={`Remove coach ${coach.label || index + 1}`}
                          onClick={() => removeCoach(index)}
                          className="h-11 w-full gap-2 rounded-lg border-[#F0444C] bg-[#F0444C]/10 px-3 text-sm font-semibold text-[#FF666D] hover:bg-[#F0444C]/20 hover:text-[#FF858A] disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
                        >
                          <Trash2 aria-hidden="true" size={15} />
                          Remove
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <Button
                  type="button"
                  variant="outline"
                  onClick={addCoach}
                  className="h-10 w-full gap-2 rounded-lg border-[#35C77A]/50 bg-[#35C77A]/10 px-4 text-sm font-semibold text-[#8AE5B1] hover:bg-[#35C77A]/20 sm:w-auto"
                >
                  <Plus aria-hidden="true" size={16} />
                  Add Coach
                </Button>

                <div className="grid grid-cols-2 gap-3 sm:flex sm:items-center">
                  <div className="rounded-lg border border-[#344563] bg-[#0F1B33] px-4 py-2.5">
                    <p className="text-xs font-medium text-[#A9B7CF]">
                      Total Coaches
                    </p>
                    <p className="mt-0.5 text-lg font-semibold text-[#EEF3FC]">
                      {values.coaches.length}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#35C77A]/30 bg-[#35C77A]/10 px-4 py-2.5">
                    <p className="text-xs font-medium text-[#8AE5B1]">
                      Total Seat Capacity
                    </p>
                    <p className="mt-0.5 text-lg font-semibold text-[#8AE5B1]">
                      {getTotalSeatCapacity(values.coaches)}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </FormSection>

          {submitMessage && (
            <p
              role={isSubmitError ? "alert" : "status"}
              className={`rounded-lg border px-4 py-3 text-sm leading-5 ${
                isSubmitError
                  ? "border-rose-400/40 bg-rose-950/40 text-rose-200"
                  : "border-[#35C77A]/30 bg-[#35C77A]/10 text-[#8AE5B1]"
              }`}
            >
              {submitMessage}
            </p>
          )}

          <div className="flex flex-col-reverse gap-3 border-t border-[#344563] pt-5 sm:flex-row sm:justify-end">
            <Link
              href={cancelHref}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-[#526582] bg-transparent px-4 text-sm font-medium text-[#DCE6F0] transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A]"
            >
              Cancel
            </Link>

            <Button
              type="submit"
              disabled={
                isSubmitting ||
                isLoadingStations ||
                Boolean(stationLoadError) ||
                stations.length === 0
              }
              className="h-10 rounded-lg bg-[#35C77A] px-4 font-semibold text-[#0B1730] hover:bg-[#58D88F]"
            >
              {isSubmitting && (
                <LoaderCircle
                  aria-hidden="true"
                  className="animate-spin motion-reduce:animate-none"
                />
              )}

              {isSubmitting
                ? isEditing
                  ? "Updating…"
                  : "Creating…"
                : isEditing
                  ? "Update Train"
                  : "Create Train"}
            </Button>
          </div>
        </form>
      </div>
    </main>
  )
}
