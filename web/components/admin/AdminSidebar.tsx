"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { LayoutDashboard, LogOut, TrainFront, UsersRound } from "lucide-react"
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

const navigationItems = [
  {
    label: "Dashboard",
    href: "/dashboard/admin",
    icon: LayoutDashboard,
  },
  {
    label: "Manage Users",
    href: "/dashboard/admin/users",
    icon: UsersRound,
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
    <div className="flex h-full flex-col bg-white text-[#142B45]">
      <div className="flex h-[76px] items-center gap-3 border-b border-[#142B45]/10 px-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#142B45] text-[#35C77A]">
          <TrainFront aria-hidden="true" size={21} />
        </span>
        <div className="min-w-0">
          <p className="truncate text-lg font-bold tracking-tight">
            Rail<span className="text-[#20A965]">Way</span>
          </p>
          <p className="text-xs text-slate-500">Administration</p>
        </div>
      </div>

      <nav aria-label="Admin navigation" className="flex-1 px-3 py-6">
        <ul className="space-y-1">
          {navigationItems.map(({ label, href, icon: Icon }) => {
            const isActive =
              pathname === href ||
              (href !== "/dashboard/admin" && pathname.startsWith(`${href}/`))

            return (
              <li key={href}>
                <Link
                  href={href}
                  onClick={onNavigate}
                  aria-current={isActive ? "page" : undefined}
                  className={`group flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A] ${
                    isActive
                      ? "bg-[#35C77A]/12 text-[#142B45]"
                      : "text-[#142B45]/70 hover:bg-slate-100 hover:text-[#142B45]"
                  }`}
                >
                  <Icon
                    aria-hidden="true"
                    size={18}
                    className={
                      isActive
                        ? "text-[#16864d]"
                        : "text-[#142B45]/55 group-hover:text-[#142B45]"
                    }
                  />
                  {label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="border-t border-[#142B45]/10 p-3">
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium text-[#142B45]/70 transition-colors hover:bg-slate-100 hover:text-[#142B45] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A]"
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
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-[#142B45]/10 bg-white lg:block">
        <SidebarContents onLogout={onLogout} />
      </aside>

      <div className="lg:hidden">
        <Sheet open={isMobileOpen} onOpenChange={onMobileOpenChange}>
          <SheetContent
            side="left"
            className="w-[280px] max-w-[85vw] border-r border-[#142B45]/10 bg-white p-0"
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
