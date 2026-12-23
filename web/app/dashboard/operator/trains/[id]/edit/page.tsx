
"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { LoaderCircle } from "lucide-react"

import TrainForm, {
  type TrainFormValues,
} from "@/components/operator/trains/TrainForm"

import { Button } from "@/components/ui/button"
import { getMyTrainDetails, updateTrain } from "@/lib/api/trains"
import type { TrainDetails } from "@/types/train"

function toFormValues(train: TrainDetails): TrainFormValues {
  const coaches = train.coaches?.length
    ? train.coaches.map((coach) => ({
        label: coach.label,
        seatCapacity: String(coach.seatCapacity),
      }))
    : [{ label: "A", seatCapacity: String(train.capacity) }]

  return {
    name: train.name,
    number: train.number,
    origin: train.origin,
    destination: train.destination,
    departureTime: train.departureTime,
    arrivalTime: train.arrivalTime,
    fare: (train.fare.amountMinor / 100).toFixed(2),
    coaches,
    offDays: train.offDays ?? [],
  }
}

export default function EditTrainPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()

  const [loadResult, setLoadResult] = useState<{
    trainId: string
    train?: TrainDetails
    error?: string
  }>()

  const isLoading = loadResult?.trainId !== id
  const train = loadResult?.trainId === id ? loadResult.train : undefined

  const errorMessage =
    loadResult?.trainId === id ? (loadResult.error ?? "") : ""

  useEffect(() => {
    const controller = new AbortController()

    getMyTrainDetails(id, controller.signal)
      .then((selectedTrain) => {
        setLoadResult({
          trainId: id,
          train: selectedTrain,
        })
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return

        setLoadResult({
          trainId: id,
          error:
            error instanceof Error
              ? error.message
              : "Could not load this train.",
        })
      })

    return () => controller.abort()
  }, [id])

  if (isLoading) {
    return (
      <main className="min-h-[calc(100vh-76px)] w-full bg-[#0B1730] px-4 py-8 text-[#EEF3FC] sm:px-6 sm:py-7 lg:px-8">
        <div
          role="status"
          className="mx-auto flex min-h-56 w-full max-w-5xl items-center justify-center gap-3 rounded-xl border border-[#2A3A58] bg-[#14213B] text-sm text-[#B9C7DD]"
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

  if (errorMessage || !train) {
    return (
      <main className="min-h-[calc(100vh-76px)] w-full bg-[#0B1730] px-4 py-8 text-[#EEF3FC] sm:px-6 sm:py-7 lg:px-8">
        <section
          role="alert"
          className="mx-auto w-full max-w-5xl rounded-xl border border-rose-400/30 bg-[#14213B] p-6"
        >
          <h1 className="text-xl font-semibold text-[#EEF3FC]">
            Train could not be loaded
          </h1>

          <p className="mt-2 text-sm leading-6 text-[#B9C7DD]">
            {errorMessage || "The requested train is unavailable."}
          </p>

          <Button
            nativeButton={false}
            render={
              <Link
                href="/dashboard/operator/trains"
                className="inline-flex items-center"
              />
            }
            className="mt-5 h-10 rounded-lg bg-[#35C77A] px-4 font-semibold text-[#0B1730] hover:bg-[#58D88F]"
          >
            Back to My Trains
          </Button>
        </section>
      </main>
    )
  }

  return (
    <TrainForm
      key={train.id}
      mode="edit"
      initialValues={toFormValues(train)}
      legacyCapacityNotice={!(train.coaches?.length)}
      cancelHref="/dashboard/operator/trains"
      onSubmit={(input) => updateTrain(train.id, input)}
      onSuccess={() => {
        router.push("/dashboard/operator/trains")
        router.refresh()
      }}
    />
  )
}
