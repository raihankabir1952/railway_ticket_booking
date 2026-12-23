"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  ArrowRight,
  CalendarDays,
  Eye,
  LoaderCircle,
  MapPin,
  PencilLine,
  Plus,
  Trash2,
  TrainFront,
} from "lucide-react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Pagination } from "@/components/ui/pagination"
import { deleteTrain, getMyTrains } from "@/lib/api/trains"
import type { Train } from "@/types/train"
import type { PaginationMeta } from "@/types/pagination"
import { toast } from "sonner"

function formatFare(amountMinor: number): string {
  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    minimumFractionDigits: 2,
  }).format(amountMinor / 100)
}

function EditTrainLink({ train }: { train: Train }) {
  return (
    <Link
      href={`/dashboard/operator/trains/${encodeURIComponent(train.id)}/edit`}
      className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#DCE6F0] px-3 text-sm font-semibold text-[#0B1730] transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A]"
    >
      <PencilLine aria-hidden="true" size={15} />
      Edit Train
    </Link>
  )
}

function DetailsTrainLink({ train }: { train: Train }) {
  return (
    <Link
      href={`/dashboard/operator/trains/${encodeURIComponent(train.id)}`}
      className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-[#329DFF] bg-[#329DFF]/10 px-3 text-sm font-semibold text-[#55ADFF] transition-colors hover:bg-[#329DFF]/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A]"
    >
      <Eye aria-hidden="true" size={15} />
      View Details
    </Link>
  )
}

function InventoryTrainLink({ train }: { train: Train }) {
  return (
    <Link
      href={`/dashboard/operator/trains/${encodeURIComponent(train.id)}/inventory`}
      className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-[#35C77A]/50 bg-[#35C77A]/10 px-3 text-sm font-semibold text-[#8AE5B1] transition-colors hover:bg-[#35C77A]/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A]"
    >
      <CalendarDays aria-hidden="true" size={15} />
      Inventory
    </Link>
  )
}

function DeleteTrainButton({
  train,
  disabled,
  onDelete,
}: {
  train: Train
  disabled: boolean
  onDelete: (train: Train) => void
}) {
  return (
    <Button
      type="button"
      variant="outline"
      disabled={disabled}
      onClick={() => onDelete(train)}
      className="h-9 gap-2 rounded-lg border-[#F0444C] bg-[#F0444C]/10 px-3 text-sm font-semibold text-[#FF666D] hover:bg-[#F0444C]/20 hover:text-[#FF858A]"
      aria-label={`Delete train ${train.name}`}
    >
      <Trash2 aria-hidden="true" size={15} />
      Delete Train
    </Button>
  )
}

function TrainCard({
  train,
  isDeleting,
  onDelete,
}: {
  train: Train
  isDeleting: boolean
  onDelete: (train: Train) => void
}) {
  const routeStations = [
    {
      name: train.origin,
      details: `Departure: ${train.departureTime}`,
    },
    {
      name: train.destination,
      details: `Arrival: ${train.arrivalTime} · Fare: ${formatFare(train.fare.amountMinor)}`,
    },
  ].filter((station) => station.name.trim())

  return (
    <li className="rounded-2xl border border-[#2A3A58] bg-[#14213B] p-4 shadow-[0_8px_24px_rgba(2,8,23,0.18)] sm:p-5">
      <article>
        <header className="grid gap-4 sm:grid-cols-[5.5rem_minmax(0,1fr)]">
          <span
            aria-hidden="true"
            className="grid size-20 place-items-center rounded-xl border border-[#6C8EB9]/20 bg-[#203250] text-[#35C77A] sm:size-[5.5rem]"
          >
            <TrainFront size={34} strokeWidth={1.8} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <h2 className="text-xl font-semibold tracking-tight text-[#EEF3FC] sm:text-2xl">
                {train.name}
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <DetailsTrainLink train={train} />
                <DeleteTrainButton
                  train={train}
                  disabled={isDeleting}
                  onDelete={onDelete}
                />
              </div>
            </div>
            <p className="mt-1 text-sm text-[#A9B7CF]">
              Train No: {train.number}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-[#DCE6F0]">
              <span className="inline-flex items-center gap-2">
                <MapPin aria-hidden="true" size={18} className="text-[#71D9B3]" />
                <span>{train.origin}</span>
                <ArrowRight
                  aria-hidden="true"
                  size={15}
                  className="text-[#A9B7CF]"
                />
                <span>{train.destination}</span>
              </span>
              <span className="text-[#7183A3]" aria-hidden="true">
                •
              </span>
              <span className="text-[#B9C7DD]">
                {routeStations.length}{" "}
                {routeStations.length === 1 ? "Station" : "Stations"}
              </span>
            </div>
          </div>
        </header>

        <div className="mt-4 grid gap-5 border-t border-[#344563] pt-4 lg:grid-cols-[minmax(0,1fr)_14rem]">
          <section
            aria-label={`${train.name} route details`}
            className="min-w-0"
          >
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[#E8EEF8]">
              <MapPin aria-hidden="true" size={17} className="text-[#A9B7CF]" />
              Route Details
            </h3>
            <ol className="mt-3 space-y-0">
              {routeStations.map((station, index) => (
                <li
                  key={`${index}-${station.name}`}
                  className={`relative flex gap-4 ${
                    index < routeStations.length - 1 ? "pb-2.5" : ""
                  }`}
                >
                  <span className="relative flex w-4 shrink-0 justify-center">
                    {index < routeStations.length - 1 && (
                      <span className="absolute top-3 bottom-0 w-px bg-[#52708F]" />
                    )}
                    <span className="z-10 mt-1 size-3 rounded-full border border-[#6FE09B] bg-[#43C97A]" />
                  </span>
                  <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
                    <p className="font-medium text-[#EEF3FC]">{station.name}</p>
                    <p className="text-sm text-[#B9C7DD]">{station.details}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-3 text-xs text-[#93A4C0]">
              Available seats: {train.remainingSeats} of {train.capacity}
            </p>
          </section>

          <aside className="flex flex-col border-t border-[#344563] pt-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
            <h3 className="text-sm font-semibold text-[#B9C7DD]">
              Manage Train
            </h3>
            <div className="mt-3 flex flex-wrap gap-2">
              <EditTrainLink train={train} />
              <InventoryTrainLink train={train} />
            </div>
          </aside>
        </div>
      </article>
    </li>
  )
}

export default function MyTrainsPage() {
  const [trains, setTrains] = useState<Train[]>([])
  const [pagination, setPagination] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState("")
  const [reloadKey, setReloadKey] = useState(0)
  const [pendingDeletion, setPendingDeletion] = useState<Train | null>(null)
  const [deletingTrainId, setDeletingTrainId] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    getMyTrains({ page }, controller.signal)
      .then(({ items, pagination: meta }) => {
        // The requested page no longer exists (for example after deleting the
        // last train on the final page); step back instead of showing an
        // empty list.
        if (items.length === 0 && page > 1) {
          setPage(page - 1)
          return
        }

        setTrains(items)
        setPagination(meta)
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return
        setErrorMessage(
          error instanceof Error ? error.message : "Could not load your trains.",
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false)
      })

    return () => controller.abort()
  }, [page, reloadKey])

  function handlePageChange(nextPage: number) {
    if (nextPage === page) return

    setPage(nextPage)
  }

  async function confirmTrainDeletion() {
    if (!pendingDeletion || deletingTrainId) return

    const trainToDelete = pendingDeletion
    setDeletingTrainId(trainToDelete.id)

    try {
      await deleteTrain(trainToDelete.id)
      setPendingDeletion(null)
      // Refetch the current page so counts and totals stay accurate.
      setReloadKey((key) => key + 1)
      toast.success("Train deleted successfully.")
    } catch (error: unknown) {
      toast.error(
        error instanceof Error ? error.message : "Could not delete the train.",
      )
    } finally {
      setDeletingTrainId(null)
    }
  }

  return (
    <main className="min-h-[calc(100vh-76px)] w-full bg-[#0B1730] px-4 py-8 text-[#EEF3FC] sm:px-6 sm:py-7 lg:px-6 xl:px-8">
      <header className="mx-auto mb-6 flex w-full max-w-[1280px] flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#EEF3FC] sm:text-3xl">
            My Trains
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-[#A9B7CF]">
            Manage your trains, routes and availability
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {!isLoading && !errorMessage && (
            <span className="rounded-full bg-[#12643F] px-4 py-2 text-sm font-semibold text-[#8AE5B1]">
              {pagination?.total ?? trains.length}{" "}
              {(pagination?.total ?? trains.length) === 1
                ? "Train"
                : "Trains"}
            </span>
          )}
          <Button
            nativeButton={false}
            render={
              <Link
                href="/dashboard/operator/trains/add"
                className="inline-flex items-center gap-2"
              />
            }
            className="h-10 gap-2 rounded-lg bg-[#35C77A] px-4 font-semibold text-[#0B1730] hover:bg-[#58D88F]"
          >
            <Plus aria-hidden="true" size={17} />
            Add Train
          </Button>
        </div>
      </header>

      {isLoading ? (
        <div
          role="status"
          className="mx-auto flex min-h-52 w-full max-w-[1280px] items-center justify-center gap-3 rounded-2xl border border-[#2A3A58] bg-[#14213B] text-sm text-[#B9C7DD]"
        >
          <LoaderCircle
            aria-hidden="true"
            className="size-5 animate-spin text-[#35C77A] motion-reduce:animate-none"
          />
          Loading your trains…
        </div>
      ) : errorMessage ? (
        <section
          role="alert"
          className="mx-auto w-full max-w-[1280px] rounded-2xl border border-rose-400/30 bg-[#14213B] p-6"
        >
          <h2 className="font-semibold text-[#EEF3FC]">
            Your trains could not be loaded
          </h2>
          <p className="mt-2 text-sm leading-6 text-[#B9C7DD]">
            {errorMessage}
          </p>
          <Button
            type="button"
            onClick={() => {
              setIsLoading(true)
              setErrorMessage("")
              setReloadKey((key) => key + 1)
            }}
            className="mt-4 h-9 rounded-lg bg-[#35C77A] px-4 font-semibold text-[#0B1730] hover:bg-[#58D88F]"
          >
            Try again
          </Button>
        </section>
      ) : trains.length === 0 ? (
        <section className="mx-auto w-full max-w-[1280px] rounded-2xl border border-[#2A3A58] bg-[#14213B] px-6 py-12 text-center sm:py-16">
          <span className="mx-auto grid size-12 place-items-center rounded-xl border border-[#35C77A]/20 bg-[#35C77A]/10 text-[#35C77A]">
            <TrainFront aria-hidden="true" size={22} />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-[#EEF3FC]">
            No trains yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#B9C7DD]">
            Add a train to start managing its route, schedule, fare, and
            capacity.
          </p>
          <Button
            nativeButton={false}
            render={
              <Link
                href="/dashboard/operator/trains/add"
                className="inline-flex items-center gap-2"
              />
            }
            className="mt-5 h-10 gap-2 rounded-lg bg-[#35C77A] px-4 font-semibold text-[#0B1730] hover:bg-[#58D88F]"
          >
            <Plus aria-hidden="true" size={17} />
            Add Train
          </Button>
        </section>
      ) : (
        <>
          <ul className="mx-auto w-full max-w-[1280px] space-y-4">
            {trains.map((train) => (
              <TrainCard
                key={train.id}
                train={train}
                isDeleting={deletingTrainId !== null}
                onDelete={setPendingDeletion}
              />
            ))}
          </ul>

          {pagination && pagination.totalPages > 1 && (
            <div className="mx-auto mt-6 w-full max-w-[1280px]">
              <Pagination
                tone="dark"
                page={page}
                totalPages={pagination.totalPages}
                onPageChange={handlePageChange}
              />
            </div>
          )}
        </>
      )}

      <AlertDialog
        open={pendingDeletion !== null}
        onOpenChange={(open) => {
          if (!open && deletingTrainId === null) setPendingDeletion(null)
        }}
      >
        <AlertDialogContent className="w-[calc(100%-2rem)] max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Train?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this train? This action cannot be
              undone. The entire train, including its route information, will
              be deleted.
            </AlertDialogDescription>
            <p className="text-sm leading-5 text-[#64748B]">
              Trains with booking history cannot be deleted. Individual
              stations and booking history will not be deleted. Deactivation
              is not currently supported.
            </p>
            {pendingDeletion && (
              <p className="text-sm font-medium text-[#142B45]">
                {pendingDeletion.name} · Train {pendingDeletion.number}
              </p>
            )}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingTrainId !== null}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              type="button"
              disabled={deletingTrainId !== null}
              onClick={confirmTrainDeletion}
              className="bg-rose-700 text-white hover:bg-rose-800"
            >
              {deletingTrainId === pendingDeletion?.id ? (
                <>
                  <LoaderCircle
                    aria-hidden="true"
                    className="size-4 animate-spin motion-reduce:animate-none"
                  />
                  Deleting…
                </>
              ) : (
                "Delete Train"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  )
}
