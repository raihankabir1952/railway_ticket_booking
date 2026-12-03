"use client"

import { useState } from "react"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { updateUserRole } from "@/lib/api/users"
import { LoaderCircle, UsersRound } from "lucide-react"
import { toast } from "sonner"
import type { User, UserRole } from "@/types/user"

interface UsersTableProps {
  users: User[]
  selectedRole: UserRole | "ALL"
  currentUserId: string | null
  onRoleUpdated: (userId: string, role: UserRole) => void
}

const roleStyles: Record<UserRole, string> = {
  PASSENGER: "bg-[#35C77A]/15 text-[#142B45]",
  OPERATOR: "bg-[#edf3fa] text-[#285680]",
  ADMIN: "bg-[#eef0f5] text-[#142B45]",
}

function formatRole(role: UserRole) {
  return role.charAt(0) + role.slice(1).toLowerCase()
}

function formatJoinedDate(value: string) {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return "Date unavailable"

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  }).format(date)
}

function RoleBadge({ role }: { role: UserRole }) {
  return (
    <span
      className={`inline-flex w-fit items-center rounded-full px-2.5 py-1 text-xs font-semibold ${roleStyles[role]}`}
    >
      {formatRole(role)}
    </span>
  )
}

export default function UsersTable({
  users,
  selectedRole,
  currentUserId,
  onRoleUpdated,
}: UsersTableProps) {
  const [pendingChange, setPendingChange] = useState<{
    userId: string
    userName: string
    currentRole: UserRole
    nextRole: UserRole
  } | null>(null)
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null)
  const isUpdating = updatingUserId !== null

  function requestRoleChange(user: User, nextRole: UserRole) {
    if (
      user._id === currentUserId ||
      nextRole === user.role ||
      isUpdating ||
      currentUserId === null
    ) {
      return
    }

    setPendingChange({
      userId: user._id,
      userName: user.name,
      currentRole: user.role,
      nextRole,
    })
  }

  async function confirmRoleChange() {
    if (!pendingChange || isUpdating) return

    setUpdatingUserId(pendingChange.userId)

    try {
      await updateUserRole(pendingChange.userId, pendingChange.nextRole)
      onRoleUpdated(pendingChange.userId, pendingChange.nextRole)
      toast.success(
        `${pendingChange.userName}'s role is now ${formatRole(pendingChange.nextRole)}.`,
      )
      setPendingChange(null)
    } catch (error: unknown) {
      toast.error(
        error instanceof Error ? error.message : "Could not update user role.",
      )
    } finally {
      setUpdatingUserId(null)
    }
  }

  function renderRoleControl(user: User) {
    const isCurrentUser = user._id === currentUserId

    if (isCurrentUser || currentUserId === null) {
      return (
        <div className="flex items-center gap-2">
          <RoleBadge role={user.role} />
          {isCurrentUser ? (
            <span className="text-xs text-[#64748B]">You</span>
          ) : (
            <span className="sr-only">Admin session is loading</span>
          )}
        </div>
      )
    }

    return (
      <Select
        value={user.role}
        disabled={isUpdating}
        onValueChange={(value) => {
          if (
            value === "PASSENGER" ||
            value === "OPERATOR" ||
            value === "ADMIN"
          ) {
            requestRoleChange(user, value)
          }
        }}
      >
        <SelectTrigger
          aria-label={`Change role for ${user.name}`}
          className="w-[150px] border-[#142B45]/15 text-[#142B45]"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="start">
          <SelectItem value="PASSENGER">Passenger</SelectItem>
          <SelectItem value="OPERATOR">Operator</SelectItem>
          <SelectItem value="ADMIN">Admin</SelectItem>
        </SelectContent>
      </Select>
    )
  }

  if (users.length === 0) {
    const roleLabel =
      selectedRole === "ALL"
        ? null
        : selectedRole.charAt(0) + selectedRole.slice(1).toLowerCase()

    return (
      <div className="flex min-h-64 flex-col items-center justify-center px-5 py-10 text-center">
        <UsersRound
          aria-hidden="true"
          className="size-9 text-[#142B45]/35"
          strokeWidth={1.6}
        />
        <h3 className="mt-4 font-semibold text-[#142B45]">
          {roleLabel ? `No ${roleLabel} users found` : "No user accounts found"}
        </h3>
        <p className="mt-1 text-sm text-[#64748B]">
          {roleLabel
            ? "Try another role filter to see more accounts."
            : "There are no users to display."}
        </p>
      </div>
    )
  }

  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left">
          <thead className="bg-[#F4F7FA] text-xs font-semibold text-[#64748B]">
            <tr>
              <th scope="col" className="px-6 py-3.5">
                Name
              </th>
              <th scope="col" className="px-6 py-3.5">
                Email
              </th>
              <th scope="col" className="px-6 py-3.5">
                Phone Number
              </th>
              <th scope="col" className="px-6 py-3.5">
                Role
              </th>
              <th scope="col" className="px-6 py-3.5">
                Joined Date
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#142B45]/[0.07] text-sm">
            {users.map((user) => (
              <tr
                key={user._id}
                className="transition-colors hover:bg-[#F4F7FA]/70"
              >
                <td className="px-6 py-4 font-medium text-[#142B45]">
                  {user.name}
                </td>
                <td className="px-6 py-4 text-[#64748B]">{user.email}</td>
                <td className="px-6 py-4 text-[#64748B]">
                  {user.phoneNumber}
                </td>
                <td className="px-6 py-4">
                  {renderRoleControl(user)}
                </td>
                <td className="px-6 py-4 text-[#64748B]">
                  {formatJoinedDate(user.createdAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-[#142B45]/[0.08] md:hidden">
        {users.map((user) => (
          <li key={user._id} className="px-5 py-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="truncate font-semibold text-[#142B45]">
                  {user.name}
                </h3>
                <p className="mt-1 break-all text-sm text-[#64748B]">
                  {user.email}
                </p>
              </div>
              {renderRoleControl(user)}
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-[#142B45]/[0.08] pt-3">
              <div className="min-w-0">
                <dt className="text-xs font-medium text-[#64748B]">
                  Phone Number
                </dt>
                <dd className="mt-1 break-words text-sm text-[#64748B]">
                  {user.phoneNumber}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[#64748B]">
                  Joined Date
                </dt>
                <dd className="mt-1 text-sm text-[#64748B]">
                  {formatJoinedDate(user.createdAt)}
                </dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>

      <AlertDialog
        open={pendingChange !== null}
        onOpenChange={(open) => {
          if (!open && !isUpdating) setPendingChange(null)
        }}
      >
        <AlertDialogContent className="w-[calc(100%-2rem)] max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Change user role?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingChange && (
                <>
                  Change {pendingChange.userName}&apos;s role from{" "}
                  {formatRole(pendingChange.currentRole)} to{" "}
                  {formatRole(pendingChange.nextRole)}?
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isUpdating}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              type="button"
              disabled={isUpdating}
              onClick={confirmRoleChange}
            >
              {isUpdating ? (
                <>
                  <LoaderCircle
                    aria-hidden="true"
                    className="size-4 animate-spin motion-reduce:animate-none"
                  />
                  Updating…
                </>
              ) : (
                "Confirm change"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}