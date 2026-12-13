
"use client"

import { useEffect, useState } from "react"
import { CircleAlert, LoaderCircle, MapPin } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Pagination } from "@/components/ui/pagination"
import { authClient } from "@/lib/auth-client"
import { getStations } from "@/lib/api/stations"
import AddStationDialog from "@/components/admin/AddStationDialog"
import type { Station } from "@/types/station"
import type { PaginationMeta } from "@/types/pagination"

type StationsPageState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; stations: Station[]; pagination: PaginationMeta }

export default function AdminStationsPage() {
  const { isPending: isSessionPending } = authClient.useSession()

  const [pageState, setPageState] = useState<StationsPageState>({
    status: "loading",
  })

  const [page, setPage] = useState(1)
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    getStations({ page }, controller.signal)
      .then(({ items, pagination }) => {
        // The requested page no longer exists (for example after a deletion);
        // step back instead of showing an empty list.
        if (items.length === 0 && page > 1) {
          setPage(page - 1)
          return
        }

        setPageState({ status: "success", stations: items, pagination })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return

        const message =
          error instanceof TypeError
            ? "Could not connect to the stations service. Check that the API is available and try again."
            : error instanceof Error
              ? error.message
              : "An unexpected error occurred while loading stations."

        setPageState({ status: "error", message })
      })

    return () => controller.abort()
  }, [page, retryCount])

  function handlePageChange(nextPage: number) {
    if (nextPage === page) return

    setPageState({ status: "loading" })
    setPage(nextPage)
  }

  return (
    <main className="min-h-[calc(100vh-85px)] bg-[#F4F7FA]">
      <div className="mx-auto w-full max-w-7xl px-4 py-9 sm:px-6 sm:py-12 lg:px-8">

        <header className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div className="grid size-12 shrink-0 place-items-center rounded-xl border border-[#35C77A]/20 bg-[#35C77A]/10 text-[#142B45]">
              <MapPin aria-hidden="true" size={23} strokeWidth={1.8} />
            </div>

            <div>
              <p className="text-sm font-medium text-[#64748B]">
                Administration
              </p>
              <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-[#142B45] sm:text-3xl">
                Manage stations
              </h1>
            </div>
          </div>
          <AddStationDialog
            onStationAdded={() => {
              window.location.reload()
            }}
          />
        </header>


        <section
          aria-labelledby="stations-list-heading"
          className="overflow-hidden rounded-xl border border-[#142B45]/10 bg-white shadow-[0_1px_3px_rgba(20,43,69,0.06)]"
        >
          <div className="flex min-h-16 items-center justify-between gap-4 border-b border-[#142B45]/10 px-5 py-4 sm:px-6">
            <h2
              id="stations-list-heading"
              className="font-semibold text-[#142B45]"
            >
              Station directory
            </h2>

            {pageState.status === "success" && (
              <span className="rounded-full bg-[#35C77A]/15 px-3 py-1 text-sm font-medium text-[#142B45]">
                {pageState.pagination.total}{" "}
                {pageState.pagination.total === 1 ? "station" : "stations"}
              </span>
            )}
          </div>

          {pageState.status === "loading" && (
            <div
              role="status"
              className="flex min-h-52 items-center justify-center gap-3 px-5 text-sm text-[#142B45]/65"
            >
              <LoaderCircle
                aria-hidden="true"
                className="size-5 animate-spin motion-reduce:animate-none"
              />
              <span>Loading stations…</span>
            </div>
          )}

          {pageState.status === "error" && (
            <div
              role="alert"
              className="flex min-h-64 flex-col items-center justify-center px-5 py-10 text-center"
            >
              <CircleAlert
                aria-hidden="true"
                className="size-9 text-[#a33c36]"
                strokeWidth={1.7}
              />

              <h3 className="mt-4 font-semibold text-[#142B45]">
                Stations could not be loaded
              </h3>

              <p className="mt-1 max-w-md text-sm leading-6 text-[#64748B]">
                {pageState.message}
              </p>

              <Button
                type="button"
                variant="outline"
                className="mt-5 border-[#142B45]/20 text-[#142B45]"
                onClick={() => {
                  setPageState({ status: "loading" })
                  setRetryCount((count) => count + 1)
                }}
              >
                Try again
              </Button>
            </div>
          )}

          {pageState.status === "success" && (
            <div className="p-5 sm:p-6">
              {isSessionPending ? (
                <p className="text-sm text-[#64748B]">
                  Verifying admin session…
                </p>
              ) : pageState.stations.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#64748B]">
                  No stations found. Add your first station to get started.
                </p>
              ) : (
                <div className="space-y-3">
                  {pageState.stations.map((station) => (
                    <div
                      key={station._id}
                      className="flex flex-col justify-between gap-3 rounded-lg border border-[#142B45]/10 p-4 sm:flex-row sm:items-center"
                    >
                      <div>
                        <h3 className="font-semibold text-[#142B45]">
                          {station.name}
                        </h3>
                        <p className="mt-1 text-sm text-[#64748B]">
                          {station.code} · {station.division}
                        </p>
                      </div>

                      <span
                        className={`w-fit rounded-full px-3 py-1 text-xs font-medium ${station.isActive
                          ? "bg-[#35C77A]/15 text-[#166534]"
                          : "bg-gray-100 text-gray-600"
                          }`}
                      >
                        {station.isActive ? "Active" : "Inactive"}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {pageState.pagination.totalPages > 1 && (
                <div className="mt-5 border-t border-[#142B45]/10 pt-4">
                  <Pagination
                    page={page}
                    totalPages={pageState.pagination.totalPages}
                    onPageChange={handlePageChange}
                  />
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
