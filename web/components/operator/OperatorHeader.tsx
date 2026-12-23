"use client"

import { Menu } from "lucide-react"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"

interface OperatorHeaderProps {
  user: {
    name: string
    role: string
  }
  onOpenSidebar: () => void
}

const pageTitles = [
  { href: "/dashboard/operator/trains/add", title: "Add Train" },
  { href: "/dashboard/operator/trains", title: "My Trains" },
  { href: "/dashboard/operator/schedules", title: "Schedules" },
  { href: "/dashboard/operator/bookings", title: "Bookings" },
  { href: "/dashboard/operator/profile", title: "Profile" },
]

export default function OperatorHeader({
  user,
  onOpenSidebar,
}: OperatorHeaderProps) {
  const pathname = usePathname()
  const title =
    pathname.startsWith("/dashboard/operator/trains/") &&
    pathname.endsWith("/inventory")
      ? "Coach Inventory"
      : (pageTitles.find(
          ({ href }) => pathname === href || pathname.startsWith(`${href}/`)
        )?.title ?? "Dashboard")
  const isTrainManagementPage = pathname.startsWith(
    "/dashboard/operator/trains"
  )
  const isMyTrainsPage = pathname === "/dashboard/operator/trains"

  return (
    <header
      className={`flex min-h-[76px] items-center justify-between gap-3 border-b px-3 sm:gap-4 sm:px-6 lg:px-8 ${
        isTrainManagementPage
          ? "border-white/10 bg-[#0B1730]"
          : "border-[#142B45]/10 bg-white"
      }`}
    >
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={`shrink-0 transition-colors lg:hidden ${
            isTrainManagementPage
              ? "text-[#DCE6F0] hover:bg-white/10 hover:text-white"
              : "text-[#142B45] hover:bg-[#F4F7FA]"
          }`}
          aria-label="Open operator navigation"
          onClick={onOpenSidebar}
        >
          <Menu aria-hidden="true" />
        </Button>
        <h2
          className={`truncate text-base font-semibold sm:text-xl ${
            isMyTrainsPage
              ? "sr-only"
              : isTrainManagementPage
                ? "text-[#EEF3FC]"
                : "text-[#142B45]"
          }`}
        >
          {title}
        </h2>
      </div>

      <div
        role="group"
        aria-label="Operator profile"
        className={`flex min-w-0 items-center gap-2 rounded-xl border py-1.5 pr-2.5 pl-1.5 sm:gap-3 sm:py-2 sm:pr-3 sm:pl-2 ${
          isTrainManagementPage
            ? "border-white/10 bg-white/5"
            : "border-[#142B45]/10 bg-[#F4F7FA]"
        }`}
      >
        <span
          aria-hidden="true"
          className={`grid size-8 shrink-0 place-items-center rounded-lg text-sm font-semibold sm:size-9 ${
            isTrainManagementPage
              ? "bg-[#35C77A] text-[#0B1730]"
              : "bg-[#142B45] text-white"
          }`}
        >
          {user.name.trim().charAt(0).toUpperCase() || "O"}
        </span>
        <div className="hidden min-w-0 sm:block">
          <p
            className={`max-w-36 truncate text-sm leading-5 font-semibold ${
              isTrainManagementPage ? "text-[#EEF3FC]" : "text-[#142B45]"
            }`}
          >
            {user.name}
          </p>
          <p
            className={`text-xs leading-4 ${
              isTrainManagementPage ? "text-[#A9B7CF]" : "text-[#64748B]"
            }`}
          >
            Operator account
          </p>
        </div>
        <span
          className={`rounded-full px-2 py-1 text-[10px] font-semibold sm:px-2.5 sm:text-xs ${
            isTrainManagementPage
              ? "bg-[#35C77A]/20 text-[#8AE5B1]"
              : "bg-[#35C77A]/20 text-[#142B45]"
          }`}
        >
          {user.role}
        </span>
      </div>
    </header>
  )
}
