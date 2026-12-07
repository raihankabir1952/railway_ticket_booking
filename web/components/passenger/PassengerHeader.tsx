
"use client"

import { Menu } from "lucide-react"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"

interface PassengerHeaderProps {
  user: {
    name: string
    role: string
  }
  onOpenSidebar: () => void
}

const pageTitles = [
  { href: "/dashboard/passenger/search", title: "Search Trains" },
  { href: "/dashboard/passenger/bookings", title: "My Bookings" },
  { href: "/dashboard/passenger/tickets", title: "My Tickets" },
  { href: "/dashboard/passenger/payments", title: "Payments" },
  { href: "/dashboard/passenger/profile", title: "My Profile" },
  { href: "/dashboard/passenger/notifications", title: "Notifications" },
]

export default function PassengerHeader({
  user,
  onOpenSidebar,
}: PassengerHeaderProps) {
  const pathname = usePathname()

  const title =
    pageTitles.find(
      ({ href }) => pathname === href || pathname.startsWith(`${href}/`)
    )?.title ?? "Dashboard"

  return (
    <header className="flex min-h-[76px] items-center justify-between gap-3 border-b border-[#142B45]/10 bg-white px-3 sm:gap-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="shrink-0 text-[#142B45] transition-colors hover:bg-[#F4F7FA] lg:hidden"
          aria-label="Open passenger navigation"
          onClick={onOpenSidebar}
        >
          <Menu aria-hidden="true" />
        </Button>

        <h2 className="truncate text-base font-semibold text-[#142B45] sm:text-xl">
          {title}
        </h2>
      </div>

      <div
        role="group"
        aria-label="Passenger profile"
        className="flex min-w-0 items-center gap-2 rounded-xl border border-[#142B45]/10 bg-[#F4F7FA] py-1.5 pr-2.5 pl-1.5 sm:gap-3 sm:py-2 sm:pr-3 sm:pl-2"
      >
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#142B45] text-sm font-semibold text-white sm:size-9"
        >
          {user.name.trim().charAt(0).toUpperCase() || "P"}
        </span>

        <div className="hidden min-w-0 sm:block">
          <p className="max-w-36 truncate text-sm leading-5 font-semibold text-[#142B45]">
            {user.name}
          </p>
          <p className="text-xs leading-4 text-[#64748B]">
            Passenger account
          </p>
        </div>

        <span className="rounded-full bg-[#35C77A]/20 px-2 py-1 text-[10px] font-semibold text-[#142B45] sm:px-2.5 sm:text-xs">
          {user.role}
        </span>
      </div>
    </header>
  )
}
