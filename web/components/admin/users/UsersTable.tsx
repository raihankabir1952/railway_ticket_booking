import { UsersRound } from "lucide-react"
import type { User, UserRole } from "@/types/user"

interface UsersTableProps {
  users: User[]
}

const roleStyles: Record<UserRole, string> = {
  PASSENGER: "bg-[#eef7f2] text-[#236342]",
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

export default function UsersTable({ users }: UsersTableProps) {
  if (users.length === 0) {
    return (
      <div className="flex min-h-64 flex-col items-center justify-center px-5 py-10 text-center">
        <UsersRound
          aria-hidden="true"
          className="size-9 text-[#142B45]/35"
          strokeWidth={1.6}
        />
        <h3 className="mt-4 font-semibold text-[#142B45]">
          No user accounts found
        </h3>
        <p className="mt-1 text-sm text-slate-600">
          There are no users to display.
        </p>
      </div>
    )
  }

  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left">
          <thead className="bg-[#f7f9fa] text-xs font-semibold text-[#142B45]/65">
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
                className="transition-colors hover:bg-[#f8fafb]"
              >
                <td className="px-6 py-4 font-medium text-[#142B45]">
                  {user.name}
                </td>
                <td className="px-6 py-4 text-slate-600">{user.email}</td>
                <td className="px-6 py-4 text-slate-600">
                  {user.phoneNumber}
                </td>
                <td className="px-6 py-4">
                  <RoleBadge role={user.role} />
                </td>
                <td className="px-6 py-4 text-slate-600">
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
                <p className="mt-1 break-all text-sm text-slate-600">
                  {user.email}
                </p>
              </div>
              <RoleBadge role={user.role} />
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-[#142B45]/[0.08] pt-3">
              <div className="min-w-0">
                <dt className="text-xs font-medium text-slate-500">
                  Phone Number
                </dt>
                <dd className="mt-1 break-words text-sm text-slate-700">
                  {user.phoneNumber}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">
                  Joined Date
                </dt>
                <dd className="mt-1 text-sm text-slate-700">
                  {formatJoinedDate(user.createdAt)}
                </dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
    </>
  )
}