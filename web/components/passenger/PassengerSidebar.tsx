
"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Bell,
  LayoutDashboard,
  LogOut,
  Search,
  Ticket,
  Tickets,
  UserRound,
  Wallet,
  TrainFront,
} from "lucide-react"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

interface PassengerSidebarProps {
  isMobileOpen: boolean
  onMobileOpenChange: (open: boolean) => void
  onLogout: () => void
}

const navigationItems = [
  {
    label: "Dashboard",
    href: "/dashboard/passenger",
    icon: LayoutDashboard,
  },
  {
    label: "Search Trains",
    href: "/dashboard/passenger/search-trains",
    icon: Search,
  },
  {
    label: "My Bookings",
    href: "/dashboard/passenger/bookings",
    icon: Ticket,
  },
  {
    label: "My Tickets",
    href: "/dashboard/passenger/tickets",
    icon: Tickets,
  },
  {
    label: "Payments",
    href: "/dashboard/passenger/payments",
    icon: Wallet,
  },
  {
    label: "My Profile",
    href: "/dashboard/passenger/profile",
    icon: UserRound,
  },
  {
    label: "Notifications",
    href: "/dashboard/passenger/notifications",
    icon: Bell,
  },
]

function SidebarContents({
  onNavigate,
  onLogout,
}: {
  onNavigate?: () => void
  onLogout: () => void
}) {
  const pathname = usePathname()

  return (
    <div className="flex h-full flex-col bg-[#142B45] text-[#DCE6F0]">
      <div className="flex h-[76px] shrink-0 items-center gap-3 border-b border-white/10 px-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#35C77A] text-[#142B45]">
          <TrainFront aria-hidden="true" size={21} strokeWidth={2.2} />
        </span>

        <div className="min-w-0">
          <p className="truncate text-lg font-bold tracking-tight">
            Rail<span className="text-[#35C77A]">Way</span>
          </p>
          <p className="text-xs text-[#DCE6F0]/65">
            Passenger workspace
          </p>
        </div>
      </div>

      <nav
        aria-label="Passenger navigation"
        className="flex-1 overflow-y-auto px-3 py-6"
      >
        <h2 className="mb-3 px-3 text-xs font-semibold text-[#DCE6F0]/55">
          MENU
        </h2>

        <ul className="space-y-1">
          {navigationItems.map(({ label, href, icon: Icon }) => {
            const isActive =
              href === "/dashboard/passenger"
                ? pathname === href
                : pathname === href || pathname.startsWith(`${href}/`)

            return (
              <li key={href}>
                <Link
                  href={href}
                  onClick={onNavigate}
                  aria-current={isActive ? "page" : undefined}
                  className={`group flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A] ${
                    isActive
                      ? "bg-[#35C77A] text-[#142B45]"
                      : "text-[#DCE6F0]/85 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon
                    aria-hidden="true"
                    size={18}
                    className={
                      isActive
                        ? "text-[#142B45]"
                        : "text-[#DCE6F0]/70 group-hover:text-white"
                    }
                  />
                  {label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="shrink-0 border-t border-white/10 p-4">
        <button
          type="button"
          onClick={() => {
            onNavigate?.()
            onLogout()
          }}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium text-[#DCE6F0]/85 transition-colors duration-150 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A]"
        >
          <LogOut aria-hidden="true" size={18} />
          Log out
        </button>
      </div>
    </div>
  )
}

export default function PassengerSidebar({
  isMobileOpen,
  onMobileOpenChange,
  onLogout,
}: PassengerSidebarProps) {
  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 bg-[#142B45] lg:block">
        <SidebarContents onLogout={onLogout} />
      </aside>

      <div className="lg:hidden">
        <Sheet open={isMobileOpen} onOpenChange={onMobileOpenChange}>
          <SheetContent
            side="left"
            className="w-[280px] max-w-[85vw] border-r border-white/10 bg-[#142B45] p-0 text-[#DCE6F0] [&_[data-slot=sheet-close]]:text-[#DCE6F0] [&_[data-slot=sheet-close]:hover]:bg-white/10 [&_[data-slot=sheet-close]:hover]:text-white"
          >
            <SheetHeader className="sr-only">
              <SheetTitle>Passenger navigation</SheetTitle>
            </SheetHeader>

            <SidebarContents
              onNavigate={() => onMobileOpenChange(false)}
              onLogout={onLogout}
            />
          </SheetContent>
        </Sheet>
      </div>
    </>
  )
}
