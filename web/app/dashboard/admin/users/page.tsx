"use client"

import { useEffect, useState } from "react"
import { CircleAlert, LoaderCircle, UsersRound } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import UsersTable from "@/components/admin/users/UsersTable"
import { authClient } from "@/lib/auth-client"
import { getUsers } from "@/lib/api/users"
import type { User, UserRole } from "@/types/user"

type UsersPageState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; users: User[] }

export default function AdminUsersPage() {
  const { data: session, isPending: isSessionPending } = authClient.useSession()
  const [pageState, setPageState] = useState<UsersPageState>({
    status: "loading",
  })
  const [selectedRole, setSelectedRole] = useState<UserRole | "ALL">("ALL")
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    getUsers(
      controller.signal,
      selectedRole === "ALL" ? undefined : selectedRole,
    )
      .then((users) => {
        setPageState({ status: "success", users })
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
  }, [retryCount, selectedRole])

  function handleRoleUpdated(userId: string, role: UserRole) {
    setPageState((currentState) => {
      if (currentState.status !== "success") return currentState

      return {
        ...currentState,
        users: currentState.users.flatMap((user) => {
          if (user._id !== userId) return [user]
          if (selectedRole !== "ALL" && role !== selectedRole) return []

          return [{ ...user, role }]
        }),
      }
    })
  }

  return (
    <main className="min-h-[calc(100vh-85px)]">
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
          <div className="flex flex-col gap-3 border-b border-[#142B45]/10 bg-[#F4F7FA] px-5 py-4 sm:min-h-16 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <h2
              id="users-list-heading"
              className="font-semibold text-[#142B45]"
            >
              User directory
            </h2>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="flex flex-col gap-1.5 text-sm font-medium text-[#64748B] sm:flex-row sm:items-center sm:gap-2">
                <span>Filter by role</span>
                <Select
                  value={selectedRole}
                  onValueChange={(value) => {
                    if (
                      value === "ALL" ||
                      value === "ADMIN" ||
                      value === "OPERATOR" ||
                      value === "PASSENGER"
                    ) {
                      setPageState({ status: "loading" })
                      setSelectedRole(value)
                    }
                  }}
                >
                  <SelectTrigger
                    aria-label="Filter users by role"
                    className="w-full border-[#142B45]/15 text-[#142B45] sm:w-[170px]"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent align="end">
                    <SelectItem value="ALL">All Users</SelectItem>
                    <SelectItem value="ADMIN">Admin</SelectItem>
                    <SelectItem value="OPERATOR">Operator</SelectItem>
                    <SelectItem value="PASSENGER">Passenger</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {pageState.status === "success" && (
                <span className="w-fit rounded-full bg-[#35C77A]/15 px-3 py-1 text-sm font-medium text-[#142B45]">
                  {pageState.users.length}{" "}
                  {pageState.users.length === 1 ? "user" : "users"}
                </span>
              )}
            </div>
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
            <UsersTable
              users={pageState.users}
              selectedRole={selectedRole}
              currentUserId={
                isSessionPending ? null : (session?.user.id ?? null)
              }
              onRoleUpdated={handleRoleUpdated}
            />
          )}
        </section>
      </div>
    </main>
  )
}