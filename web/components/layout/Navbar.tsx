
"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { ArrowUpRight, Menu, TrainFront, X } from "lucide-react"
import { authClient } from "@/lib/auth-client"
import { clearAuthToken } from "@/lib/api/auth-fetch"
import { toast } from "sonner"

const navigationLinks = [
  { label: "Home", href: "/" },
  { label: "Trains", href: "/trains" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
]

export default function Navbar() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  const router = useRouter()
  const pathname = usePathname()

  // Get logged-in user session
  const { data: session, isPending } = authClient.useSession()

  // Get dashboard link according to user role
  function getDashboardLink() {
    switch (session?.user.role) {
      case "ADMIN":
        return "/dashboard/admin"
      case "OPERATOR":
        return "/dashboard/operator"
      case "PASSENGER":
        return "/dashboard/passenger"
      default:
        return null
    }
  }

  const dashboardLink = getDashboardLink()

  function closeMenu() {
    setIsMenuOpen(false)
  }

  // Logout user
  async function handleLogout() {
    const { error } = await authClient.signOut()

    if (error) {
      toast.error("Logout failed!")
      return
    }

    clearAuthToken()
    toast.success("Logged out successfully!")
    closeMenu()
    router.push("/")
  }

  if (
    pathname.startsWith("/dashboard/admin") ||
    pathname.startsWith("/dashboard/operator") ||
    pathname.startsWith("/dashboard/passenger")
  ) {
    return null
  }

  return (
    <header className="sticky top-0 z-50 border-b border-[#142B45]/10 bg-[#E8F5EE]/95 shadow-[0_8px_24px_rgba(20,43,69,0.06)] backdrop-blur">
      <div aria-hidden="true" className="h-[3px] bg-[#35C77A]" />

      <div className="mx-auto flex h-[82px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">

        {/* Logo */}
        <Link
          href="/"
          aria-label="RailWay home"
          className="inline-flex items-center gap-3 rounded-sm text-[#142B45] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#35C77A]"
          onClick={closeMenu}
        >
          <span className="relative grid size-11 place-items-center rounded-[15px] bg-[#142B45] text-white shadow-[0_5px_12px_rgba(20,43,69,0.2)]">
            <TrainFront aria-hidden="true" size={23} strokeWidth={1.9} />
            <span className="absolute -right-1 -bottom-1 size-3.5 rounded-full border-[3px] border-white bg-[#35C77A]" />
          </span>

          <span className="text-[1.45rem] font-extrabold tracking-[-0.06em]">
            Rail<span className="text-[#35C77A]">Way</span>
          </span>
        </Link>

        {/* Desktop Navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 rounded-full border border-slate-200/80 bg-slate-50/80 p-1.5 shadow-inner lg:flex"
        >
          {navigationLinks.map(({ label, href }) => (
            <Link
              key={label}
              href={href}
              className="rounded-full px-4 py-2.5 text-sm font-semibold text-[#142B45]/70 transition-colors hover:bg-white hover:text-[#142B45] hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A]"
            >
              {label}
            </Link>
          ))}
        </nav>

        {/* Desktop Auth */}
        <div className="hidden items-center gap-2 lg:flex">
          {!isPending && (
            session ? (
              <>
                {dashboardLink && (
                  <Link
                    href={dashboardLink}
                    className="rounded-full border-2 border-[#35C77A] bg-[#142B45] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#1b3859] hover:shadow-md"
                  >
                    Dashboard
                  </Link>
                )}

                <span className="text-sm font-semibold text-[#142B45]">
                  Hi, {session.user.name}
                </span>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-full bg-[#142B45] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1b3859]"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-full px-4 py-2.5 text-sm font-semibold text-[#142B45] transition-colors hover:bg-slate-100"
                >
                  Login
                </Link>

                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 rounded-full bg-[#142B45] py-1.5 pr-2 pl-4 text-sm font-semibold text-white shadow-[0_5px_12px_rgba(20,43,69,0.15)] transition-transform hover:-translate-y-0.5 hover:bg-[#1b3859]"
                >
                  Register

                  <span className="grid size-8 place-items-center rounded-full bg-[#35C77A] text-[#142B45]">
                    <ArrowUpRight aria-hidden="true" size={17} />
                  </span>
                </Link>
              </>
            )
          )}
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          className="grid size-11 place-items-center rounded-xl bg-[#142B45] text-white shadow-[0_4px_10px_rgba(20,43,69,0.15)] transition-colors hover:bg-[#1b3859] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35C77A] lg:hidden"
          aria-label={isMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={isMenuOpen}
          aria-controls="mobile-navigation"
          onClick={() => setIsMenuOpen((open) => !open)}
        >
          {isMenuOpen ? (
            <X aria-hidden="true" size={22} />
          ) : (
            <Menu aria-hidden="true" size={22} />
          )}
        </button>
      </div>

      {/* Mobile Navigation */}
      <div
        id="mobile-navigation"
        className={`${isMenuOpen ? "block" : "hidden"} border-t border-slate-200/80 bg-white px-4 pt-4 pb-5 shadow-[0_14px_20px_rgba(20,43,69,0.07)] sm:px-6 lg:hidden`}
      >
        <nav
          aria-label="Mobile navigation"
          className="mx-auto max-w-7xl rounded-2xl border border-slate-200/80 bg-slate-50/70 p-2"
        >
          <ul className="space-y-1">
            {navigationLinks.map(({ label, href }) => (
              <li key={label}>
                <Link
                  href={href}
                  onClick={closeMenu}
                  className="group flex items-center justify-between rounded-xl px-4 py-3.5 text-sm font-semibold text-[#142B45]/80 transition-colors hover:bg-white hover:text-[#142B45] hover:shadow-sm"
                >
                  {label}

                  <span
                    aria-hidden="true"
                    className="size-2 rounded-full bg-[#35C77A] opacity-0 transition-opacity group-hover:opacity-100"
                  />
                </Link>
              </li>
            ))}
          </ul>

          {/* Mobile Auth */}
          <div className="mt-2 border-t border-slate-200/80 pt-3">
            {!isPending && (
              session ? (
                <div className="space-y-2">
                  {dashboardLink && (
                    <Link
                      href={dashboardLink}
                      onClick={closeMenu}
                      className="block rounded-xl border-2 border-[#35C77A] bg-[#142B45] px-4 py-3 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:bg-[#1b3859]"
                    >
                      Dashboard
                    </Link>
                  )}

                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#142B45]">
                      Hi, {session.user.name}
                    </span>

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="rounded-xl bg-[#142B45] px-5 py-3 text-sm font-semibold text-white"
                    >
                      Logout
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/login"
                    onClick={closeMenu}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-center text-sm font-semibold text-[#142B45]"
                  >
                    Login
                  </Link>

                  <Link
                    href="/register"
                    onClick={closeMenu}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#142B45] px-4 py-3 text-sm font-semibold text-white"
                  >
                    Register
                    <ArrowUpRight aria-hidden="true" size={16} />
                  </Link>
                </div>
              )
            )}
          </div>
        </nav>
      </div>
    </header>
  )
}
