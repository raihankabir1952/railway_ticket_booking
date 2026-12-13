"use client"

import { useEffect, useState } from "react"
import { CircleAlert, LoaderCircle, UsersRound } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Pagination } from "@/components/ui/pagination"
import UsersTable from "@/components/admin/users/UsersTable"
import { authClient } from "@/lib/auth-client"
import { getUsers } from "@/lib/api/users"
import type { User, UserRole } from "@/types/user"
import type { PaginationMeta } from "@/types/pagination"

type UsersPageState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; users: User[]; pagination: PaginationMeta }

export default function AdminUsersPage() {
  const { data: session, isPending: isSessionPending } = authClient.useSession()
  const [pageState, setPageState] = useState<UsersPageState>({
    status: "loading",
  })
  const [page, setPage] = useState(1)
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    getUsers({ page }, controller.signal)
      .then(({ items, pagination }) => {
        // The requested page no longer exists (for example after a deletion);
        // step back instead of showing an empty list.
        if (items.length === 0 && page > 1) {
          setPage(page - 1)
          return
        }

        setPageState({ status: "success", users: items, pagination })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return

        const message =
          error instanceof TypeError
            ? "Could not connect to the users service. Check that the API is available and try again."
            : error instanceof Error
              ? error.message
              : "An unexpected error occurred while loading users."

        setPageState({ status: "error", message })
      })

    return () => controller.abort()
  }, [page, retryCount])

  function handlePageChange(nextPage: number) {
    if (nextPage === page) return

    setPageState({ status: "loading" })
    setPage(nextPage)
  }

  function handleRoleUpdated(userId: string, role: UserRole) {
    setPageState((currentState) => {
      if (currentState.status !== "success") return currentState

      return {
        ...currentState,
        users: currentState.users.map((user) =>
          user._id === userId ? { ...user, role } : user,
        ),
      }
    })
  }

  return (
    <main className="min-h-[calc(100vh-85px)] bg-[#F4F7FA]">
      <div className="mx-auto w-full max-w-7xl px-4 py-9 sm:px-6 sm:py-12 lg:px-8">
        <header className="mb-8 flex items-center gap-4">
          <div className="grid size-12 shrink-0 place-items-center rounded-xl border border-[#35C77A]/20 bg-[#35C77A]/10 text-[#142B45]">
            <UsersRound aria-hidden="true" size={23} strokeWidth={1.8} />
          </div>
          <div>
            <p className="text-sm font-medium text-[#64748B]">
              Administration
            </p>
            <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-[#142B45] sm:text-3xl">
              Manage users
            </h1>
          </div>
        </header>

        <section
          aria-labelledby="users-list-heading"
          className="overflow-hidden rounded-xl border border-[#142B45]/10 bg-white shadow-[0_1px_3px_rgba(20,43,69,0.06)]"
        >
          <div className="flex min-h-16 items-center justify-between gap-4 border-b border-[#142B45]/10 px-5 py-4 sm:px-6">
            <h2
              id="users-list-heading"
              className="font-semibold text-[#142B45]"
            >
              User directory
            </h2>
            {pageState.status === "success" && (
              <span className="rounded-full bg-[#35C77A]/15 px-3 py-1 text-sm font-medium text-[#142B45]">
                {pageState.pagination.total}{" "}
                {pageState.pagination.total === 1 ? "user" : "users"}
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
              <span>Loading users…</span>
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
                Users could not be loaded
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
            <>
              <UsersTable
                users={pageState.users}
                currentUserId={
                  isSessionPending ? null : (session?.user.id ?? null)
                }
                onRoleUpdated={handleRoleUpdated}
              />

              {pageState.pagination.totalPages > 1 && (
                <div className="border-t border-[#142B45]/10 px-5 py-4 sm:px-6">
                  <Pagination
                    page={page}
                    totalPages={pageState.pagination.totalPages}
                    onPageChange={handlePageChange}
                  />
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  )
}