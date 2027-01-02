"use client"

import { Menu } from "lucide-react"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"

export interface AdminProfile {
  name: string
  email: string
  role: string
}

interface AdminHeaderProps {
  user: AdminProfile
  onOpenSidebar: () => void
}

export default function AdminHeader({
  user,
  onOpenSidebar,
}: AdminHeaderProps) {
  const pathname = usePathname()
  const title =
    pathname === "/dashboard/admin/users"
      ? "Manage Users"
      : pathname === "/dashboard/admin/bookings"
        ? "Booking History"
      : pathname === "/dashboard/admin/profile"
        ? "Profile"
        : "Dashboard"
  const initials =
    user.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join("")
      .toUpperCase() || "U"

  return (
    <header className="flex min-h-[76px] items-center justify-between gap-4 border-b border-[#142B45]/10 bg-white px-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="shrink-0 text-[#142B45] transition-colors hover:bg-[#F4F7FA] lg:hidden"
          aria-label="Open admin navigation"
          onClick={onOpenSidebar}
        >
          <Menu aria-hidden="true" />
        </Button>
        <h2 className="truncate text-lg font-semibold text-[#142B45] sm:text-xl">
          {title}
        </h2>
      </div>

      <div
        role="group"
        aria-label="Admin profile"
        className="flex min-w-0 items-center gap-2 rounded-xl border border-[#142B45]/10 bg-[#F4F7FA] py-1.5 pr-2.5 pl-1.5 sm:gap-3 sm:py-2 sm:pr-3 sm:pl-2"
      >
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#142B45] text-xs font-semibold text-white sm:size-9 sm:text-sm"
        >
          {initials}
        </span>
        <div className="hidden min-w-0 sm:block">
          <p className="max-w-36 truncate text-sm font-semibold leading-5 text-[#142B45]">
            {user.name}
          </p>
          <p className="max-w-36 truncate text-xs leading-4 text-[#64748B]">
            {user.email}
          </p>
        </div>
        <span className="rounded-full bg-[#35C77A]/20 px-2 py-1 text-[10px] font-semibold text-[#142B45] sm:px-2.5 sm:text-xs">
          {user.role}
        </span>
      </div>
    </header>
  )
}
