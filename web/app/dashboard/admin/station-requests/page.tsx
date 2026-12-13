
"use client"

import { useEffect, useState } from "react"
import {
  CircleAlert,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  MapPinPlus,
  XCircle,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Pagination } from "@/components/ui/pagination"
import {
  approveStationRequest,
  getStationRequests,
  rejectStationRequest,
} from "@/lib/api/station-requests"
import type {
  StationRequest,
  StationRequestStatus,
} from "@/types/station-request"
import type { PaginationMeta } from "@/types/pagination"
import { toast } from "sonner"

type PageState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | {
      status: "success"
      requests: StationRequest[]
      pagination: PaginationMeta
    }

export default function AdminStationRequestsPage() {
  const [pageState, setPageState] = useState<PageState>({
    status: "loading",
  })

  const [page, setPage] = useState(1)
  const [retryCount, setRetryCount] = useState(0)

  const [processingRequest, setProcessingRequest] = useState<{
    id: string
    action: "approve" | "reject"
  } | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    getStationRequests({ page }, controller.signal)
      .then(({ items, pagination }) => {
        // The requested page no longer exists; step back instead of showing
        // an empty list.
        if (items.length === 0 && page > 1) {
          setPage(page - 1)
          return
        }

        setPageState({
          status: "success",
          requests: items,
          pagination,
        })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return

        const message =
          error instanceof TypeError
            ? "Could not connect to the station requests service. Please try again."
            : error instanceof Error
              ? error.message
              : "An unexpected error occurred."

        setPageState({
          status: "error",
          message,
        })
      })

    return () => controller.abort()
  }, [page, retryCount])

  function handlePageChange(nextPage: number) {
    if (nextPage === page) return

    setPageState({ status: "loading" })
    setPage(nextPage)
  }

  async function handleRequestAction(
    requestId: string,
    action: "approve" | "reject",
  ) {
    if (processingRequest || pageState.status !== "success") return

    setProcessingRequest({
      id: requestId,
      action,
    })

    try {
      const updatedRequest =
        action === "approve"
          ? await approveStationRequest(requestId)
          : await rejectStationRequest(requestId)

      setPageState((current) => {
        if (current.status !== "success") return current

        return {
          ...current,
          requests: current.requests.map((request) =>
            request._id === requestId ? updatedRequest : request,
          ),
        }
      })

      toast.success(
        action === "approve"
          ? "Station request approved successfully."
          : "Station request rejected successfully.",
      )
    } catch (error: unknown) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not process station request.",
      )
    } finally {
      setProcessingRequest(null)
    }
  }

  function getStatusStyle(status: StationRequestStatus) {
    switch (status) {
      case "PENDING":
        return "bg-amber-100 text-amber-700"
      case "APPROVED":
        return "bg-[#35C77A]/15 text-[#166534]"
      case "REJECTED":
        return "bg-red-100 text-red-700"
      default:
        return "bg-gray-100 text-gray-600"
    }
  }

  return (
    <main className="min-h-[calc(100vh-85px)] bg-[#F4F7FA]">
      <div className="mx-auto w-full max-w-7xl px-4 py-9 sm:px-6 sm:py-12 lg:px-8">
        <header className="mb-8">
          <div className="flex items-center gap-4">
            <div className="grid size-12 shrink-0 place-items-center rounded-xl border border-[#35C77A]/20 bg-[#35C77A]/10 text-[#142B45]">
              <MapPinPlus
                aria-hidden="true"
                size={23}
                strokeWidth={1.8}
              />
            </div>

            <div>
              <p className="text-sm font-medium text-[#64748B]">
                Administration
              </p>
              <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-[#142B45] sm:text-3xl">
                Station Requests
              </h1>
              <p className="mt-1 text-sm text-[#64748B]">
                Review station requests submitted by operators.
              </p>
            </div>
          </div>
        </header>

        <section
          aria-labelledby="requests-heading"
          className="overflow-hidden rounded-xl border border-[#142B45]/10 bg-white shadow-[0_1px_3px_rgba(20,43,69,0.06)]"
        >
          <div className="flex min-h-16 items-center justify-between gap-4 border-b border-[#142B45]/10 px-5 py-4 sm:px-6">
            <h2
              id="requests-heading"
              className="font-semibold text-[#142B45]"
            >
              All station requests
            </h2>

            {pageState.status === "success" && (
              <span className="rounded-full bg-[#35C77A]/15 px-3 py-1 text-sm font-medium text-[#142B45]">
                {pageState.pagination.total}{" "}
                {pageState.pagination.total === 1
                  ? "request"
                  : "requests"}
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
                className="size-5 animate-spin"
              />
              <span>Loading station requests...</span>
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
                Requests could not be loaded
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
              {pageState.requests.length === 0 ? (
                <div className="py-12 text-center">
                  <MapPinPlus
                    aria-hidden="true"
                    className="mx-auto size-10 text-[#94A3B8]"
                    strokeWidth={1.5}
                  />
                  <h3 className="mt-3 font-semibold text-[#142B45]">
                    No station requests yet
                  </h3>
                  <p className="mt-1 text-sm text-[#64748B]">
                    Operator station requests will appear here.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {pageState.requests.map((request) => {
                    const isProcessing =
                      processingRequest?.id === request._id

                    return (
                      <article
                        key={request._id}
                        className="rounded-xl border border-[#142B45]/10 p-4 sm:p-5"
                      >
                        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-3">
                              <h3 className="text-base font-semibold text-[#142B45]">
                                {request.name}
                              </h3>

                              <span
                                className={`rounded-full px-3 py-1 text-xs font-medium ${getStatusStyle(request.status)}`}
                              >
                                {request.status}
                              </span>
                            </div>

                            <p className="mt-2 text-sm text-[#64748B]">
                              Code:{" "}
                              <span className="font-medium text-[#142B45]">
                                {request.code}
                              </span>
                              <span className="mx-2">·</span>
                              Division:{" "}
                              <span className="font-medium text-[#142B45]">
                                {request.division}
                              </span>
                            </p>

                            <p className="mt-2 flex items-center gap-1.5 text-xs text-[#94A3B8]">
                              <Clock3 size={14} />
                              Requested on{" "}
                              {new Date(request.createdAt).toLocaleString()}
                            </p>
                          </div>

                          {request.status === "PENDING" && (
                            <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
                              <Button
                                type="button"
                                disabled={!!processingRequest}
                                onClick={() =>
                                  handleRequestAction(
                                    request._id,
                                    "approve",
                                  )
                                }
                                className="gap-2 bg-[#35C77A] text-[#142B45] hover:bg-[#2DB56D]"
                              >
                                {isProcessing &&
                                processingRequest.action === "approve" ? (
                                  <LoaderCircle
                                    size={16}
                                    className="animate-spin"
                                  />
                                ) : (
                                  <CheckCircle2 size={16} />
                                )}
                                Approve
                              </Button>

                              <Button
                                type="button"
                                variant="outline"
                                disabled={!!processingRequest}
                                onClick={() =>
                                  handleRequestAction(
                                    request._id,
                                    "reject",
                                  )
                                }
                                className="gap-2 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                              >
                                {isProcessing &&
                                processingRequest.action === "reject" ? (
                                  <LoaderCircle
                                    size={16}
                                    className="animate-spin"
                                  />
                                ) : (
                                  <XCircle size={16} />
                                )}
                                Reject
                              </Button>
                            </div>
                          )}
                        </div>

                        {request.status === "APPROVED" && (
                          <p className="mt-4 flex items-center gap-2 border-t border-[#142B45]/10 pt-3 text-sm text-[#166534]">
                            <CheckCircle2 size={16} />
                            This station has been added to the station directory.
                          </p>
                        )}

                        {request.status === "REJECTED" && (
                          <p className="mt-4 flex items-center gap-2 border-t border-[#142B45]/10 pt-3 text-sm text-red-600">
                            <XCircle size={16} />
                            This station request was rejected.
                          </p>
                        )}
                      </article>
                    )
                  })}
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
