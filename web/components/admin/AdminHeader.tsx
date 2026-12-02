"use client"

import { Menu, LogOut } from "lucide-react"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"

export interface AdminProfile {
  name: string
  email: string
  role: string
}

interface AdminHeaderProps {
  user: AdminProfile
  onLogout: () => void
  onOpenSidebar: () => void
}

export default function AdminHeader({
  user,
  onLogout,
  onOpenSidebar,
}: AdminHeaderProps) {
  const pathname = usePathname()
  const title =
    pathname === "/dashboard/admin/users" ? "Manage Users" : "Dashboard"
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
          className="shrink-0 text-[#142B45] lg:hidden"
          aria-label="Open admin navigation"
          onClick={onOpenSidebar}
        >
          <Menu aria-hidden="true" />
        </Button>
        <h2 className="truncate text-lg font-semibold text-[#142B45] sm:text-xl">
          {title}
        </h2>
      </div>

      <div className="flex shrink-0 items-center gap-3 sm:gap-4">
        <div className="hidden items-center gap-3 sm:flex">
          <span className="grid size-10 place-items-center rounded-full bg-[#142B45] text-sm font-semibold text-white">
            {initials}
          </span>
          <div className="hidden min-w-0 xl:block">
            <p className="max-w-40 truncate text-sm font-semibold text-[#142B45]">
              {user.name}
            </p>
            <p className="max-w-40 truncate text-xs text-slate-500">
              {user.email}
            </p>
          </div>
          <span className="rounded-full bg-[#eef7f2] px-2.5 py-1 text-xs font-semibold text-[#236342]">
            {user.role}
          </span>
        </div>

        <Button
          type="button"
          variant="outline"
          className="border-[#142B45]/15 text-[#142B45]"
          onClick={onLogout}
        >
          <LogOut aria-hidden="true" />
          <span className="hidden sm:inline">Log out</span>
        </Button>
      </div>
    </header>
  )
}
