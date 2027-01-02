
"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  LayoutDashboard,
  History,
  LogOut,
  MapPin,
  MapPinPlus,
  TrainFront,
  UserRound,
  UsersRound,
} from "lucide-react"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

interface AdminSidebarProps {
  isMobileOpen: boolean
  onMobileOpenChange: (open: boolean) => void
  onLogout: () => void
}

const navigationSections = [
  {
    label: "Overview",
    items: [
      {
        label: "Dashboard",
        href: "/dashboard/admin",
        icon: LayoutDashboard,
      },
    ],
  },
  {
    label: "Administration",
    items: [
      {
        label: "Manage Users",
        href: "/dashboard/admin/users",
        icon: UsersRound,
      },
      {
        label: "Manage Stations",
        href: "/dashboard/admin/stations",
        icon: MapPin,
      },
      {
        label: "Station Requests",
        href: "/dashboard/admin/station-requests",
        icon: MapPinPlus,
      },
      {
        label: "Booking History",
        href: "/dashboard/admin/bookings",
        icon: History,
      },
    ],
  },
  {
    label: "Account",
    items: [
      {
        label: "Profile",
        href: "/dashboard/admin/profile",
        icon: UserRound,
      },
    ],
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
          <p className="text-xs text-[#DCE6F0]/65">Administration</p>
        </div>
      </div>

      <nav
        aria-label="Admin navigation"
        className="flex-1 overflow-y-auto px-3 py-6"
      >
        {navigationSections.map(({ label, items }, index) => (
          <section
            key={label}
            aria-label={label}
            className={index > 0 ? "mt-5 border-t border-white/10 pt-5" : ""}
          >
            <h2 className="mb-2 px-3 text-xs font-semibold text-[#DCE6F0]/55">
              {label}
            </h2>

            <ul className="space-y-1">
              {items.map(({ label: itemLabel, href, icon: Icon }) => {
                const isActive =
                  pathname === href ||
                  (href !== "/dashboard/admin" &&
                    pathname.startsWith(`${href}/`))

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

                      {itemLabel}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </nav>

      <div className="shrink-0 border-t border-white/10 p-4">
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium text-[#DCE6F0]/85 transition-colors duration-150 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A]"
        >
          <LogOut aria-hidden="true" size={18} />
          Log out
        </button>
      </div>
    </div>
  )
}

export default function AdminSidebar({
  isMobileOpen,
  onMobileOpenChange,
  onLogout,
}: AdminSidebarProps) {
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
              <SheetTitle>Admin navigation</SheetTitle>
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
