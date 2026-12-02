"use client"

import {
  useState,
  type FormEvent,
  type InputHTMLAttributes,
  type ReactNode,
} from "react"
import Link from "next/link"
import { Banknote, Clock3, TrainFront } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { createTrain } from "@/lib/api/trains"
import { toast } from "sonner"

interface TrainFormValues {
  name: string
  number: string
  origin: string
  destination: string
  departureTime: string
  arrivalTime: string
  fare: string
  capacity: string
}

type TrainFormErrors = Partial<Record<keyof TrainFormValues, string>>

const initialValues: TrainFormValues = {
  name: "",
  number: "",
  origin: "",
  destination: "",
  departureTime: "",
  arrivalTime: "",
  fare: "",
  capacity: "100",
}

function getFareAmountMinor(fare: string): number | null {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(fare.trim())
  if (!match) return null

  const wholeAmount = Number(match[1])
  const fractionalAmount = Number((match[2] ?? "").padEnd(2, "0"))
  const amountMinor = wholeAmount * 100 + fractionalAmount

  return Number.isSafeInteger(amountMinor) ? amountMinor : null
}

function validateTrain(values: TrainFormValues): TrainFormErrors {
  const errors: TrainFormErrors = {}

  if (!values.name.trim()) errors.name = "Train name is required."
  if (!values.number.trim()) errors.number = "Train number is required."
  if (!values.origin.trim()) errors.origin = "Origin station is required."
  if (!values.destination.trim()) {
    errors.destination = "Destination station is required."
  }
  if (!values.departureTime) {
    errors.departureTime = "Departure time is required."
  }
  if (!values.arrivalTime) errors.arrivalTime = "Arrival time is required."

  if (!values.fare.trim()) {
    errors.fare = "Ticket fare is required."
  } else if (
    getFareAmountMinor(values.fare) === null ||
    getFareAmountMinor(values.fare) === 0
  ) {
    errors.fare = "Enter a ticket fare greater than 0."
  }

  if (!values.capacity.trim()) {
    errors.capacity = "Total capacity is required."
  } else if (
    !Number.isSafeInteger(Number(values.capacity)) ||
    Number(values.capacity) <= 0
  ) {
    errors.capacity = "Capacity must be a positive whole number."
  }

  if (
    values.origin.trim() &&
    values.destination.trim() &&
    values.origin.trim().toLowerCase() ===
      values.destination.trim().toLowerCase()
  ) {
    errors.destination = "Origin and destination must be different."
  }

  return errors
}

interface TrainFormFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "name"> {
  id: keyof TrainFormValues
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
        className="mb-2 block text-sm font-semibold text-[#142B45]"
      >
        {label} <span aria-hidden="true" className="text-rose-600">*</span>
      </label>
      <div className="flex">
        {prefix && (
          <span className="inline-flex h-11 shrink-0 items-center rounded-l-lg border border-r-0 border-[#142B45]/15 bg-[#F4F7FA] px-3 text-sm font-medium text-[#64748B]">
            {prefix}
          </span>
        )}
        <input
          id={id}
          name={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`h-11 w-full min-w-0 rounded-lg border border-[#142B45]/15 bg-white px-3 text-sm text-[#142B45] shadow-sm outline-none transition placeholder:text-[#64748B]/65 focus:border-[#35C77A] focus:ring-4 focus:ring-[#35C77A]/15 aria-invalid:border-rose-500 aria-invalid:focus:ring-rose-500/15 ${
            prefix ? "rounded-l-none" : ""
          } ${className ?? ""}`}
          {...inputProps}
        />
      </div>
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-1.5 text-sm text-rose-700"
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
    <section className="rounded-xl border border-[#142B45]/10 bg-white p-5 shadow-[0_1px_3px_rgba(20,43,69,0.06)] sm:p-6">
      <header className="mb-6 flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-[#35C77A]/20 bg-[#35C77A]/10 text-[#142B45]">
          <Icon aria-hidden="true" size={19} />
        </span>
        <div>
          <h2 className="font-semibold text-[#142B45]">{title}</h2>
          <p className="mt-1 text-sm leading-5 text-[#64748B]">
            {description}
          </p>
        </div>
      </header>
      <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">{children}</div>
    </section>
  )
}

export default function AddTrainPage() {
  const [values, setValues] = useState(initialValues)
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false)
  const [submitMessage, setSubmitMessage] = useState("")
  const [isSubmitError, setIsSubmitError] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const errors = hasAttemptedSubmit ? validateTrain(values) : {}

  function updateField(field: keyof TrainFormValues, value: string) {
    setValues((currentValues) => ({ ...currentValues, [field]: value }))
    setSubmitMessage("")
    setIsSubmitError(false)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting) return

    setHasAttemptedSubmit(true)
    setSubmitMessage("")

    if (Object.keys(validateTrain(values)).length > 0) return

    const amountMinor = getFareAmountMinor(values.fare)
    if (amountMinor === null || amountMinor <= 0) return

    setIsSubmitting(true)
    try {
      await createTrain({
        name: values.name.trim(),
        number: values.number.trim(),
        origin: values.origin.trim(),
        destination: values.destination.trim(),
        departureTime: values.departureTime,
        arrivalTime: values.arrivalTime,
        capacity: Number(values.capacity),
        fare: {
          amountMinor,
          currency: "BDT",
        },
      })
      setSubmitMessage("Train created successfully.")
      toast.success("Train created successfully.")
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Could not create the train."
      setSubmitMessage(message)
      setIsSubmitError(true)
      toast.error(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <header className="mb-7">
        <h1 className="text-2xl font-semibold tracking-tight text-[#142B45] sm:text-3xl">
          Add New Train
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#64748B]">
          Enter the train, route, schedule, and fare details. Required fields
          are marked with an asterisk.
        </p>
      </header>

      <form noValidate onSubmit={handleSubmit} className="space-y-5">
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
            onChange={(event) => updateField("name", event.target.value)}
          />
          <TrainFormField
            id="number"
            label="Train Number"
            placeholder="Enter train number"
            autoComplete="off"
            required
            value={values.number}
            error={errors.number}
            onChange={(event) => updateField("number", event.target.value)}
          />
          <TrainFormField
            id="origin"
            label="Origin Station"
            placeholder="Enter origin station"
            autoComplete="off"
            required
            value={values.origin}
            error={errors.origin}
            onChange={(event) => updateField("origin", event.target.value)}
          />
          <TrainFormField
            id="destination"
            label="Destination Station"
            placeholder="Enter destination station"
            autoComplete="off"
            required
            value={values.destination}
            error={errors.destination}
            onChange={(event) => updateField("destination", event.target.value)}
          />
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
            onChange={(event) => updateField("arrivalTime", event.target.value)}
          />
        </FormSection>

        <FormSection
          title="Fare & Capacity"
          description="Set the ticket price and passenger limit. Capacity cannot be changed after creation."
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
            onChange={(event) => updateField("fare", event.target.value)}
          />
          <TrainFormField
            id="capacity"
            label="Seat Capacity"
            type="number"
            min="1"
            step="1"
            required
            value={values.capacity}
            error={errors.capacity}
            onChange={(event) => updateField("capacity", event.target.value)}
          />
        </FormSection>

        {submitMessage && (
          <p
            role={isSubmitError ? "alert" : "status"}
            className={`rounded-lg border px-4 py-3 text-sm leading-5 ${
              isSubmitError
                ? "border-rose-300 bg-rose-50 text-rose-800"
                : "border-[#35C77A]/30 bg-[#35C77A]/10 text-[#142B45]"
            }`}
          >
            {submitMessage}
          </p>
        )}

        <div className="flex flex-col-reverse gap-3 border-t border-[#142B45]/10 pt-5 sm:flex-row sm:justify-end">
          <Link
            href="/dashboard/operator"
            className="inline-flex h-10 items-center justify-center rounded-lg border border-[#142B45]/15 bg-white px-4 text-sm font-medium text-[#142B45] transition-colors hover:bg-[#F4F7FA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A]"
          >
            Cancel
          </Link>
          <Button
            type="submit"
            disabled={isSubmitting}
            className="h-10 rounded-lg bg-[#142B45] px-4 text-white hover:bg-[#1b3859]"
          >
            {isSubmitting ? "Creating…" : "Create Train"}
          </Button>
        </div>
      </form>
    </main>
  )
}
